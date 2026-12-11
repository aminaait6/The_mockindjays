"""Environmental impact calculation (IA-7, SRS v2.0 section 14).

Explicit formulas with configurable factors, as pure functions:

    waste valorised (kg)  = quantity collected and used in a batch
    waste diverted (kg)   = that quantity when the declared disposal method
                            was 'burned' or 'dumped' (other cases count 0)
    transport (kg CO2e)   = distance (km) x mass (tonnes) x emission factor
    substitution          = nutrients contained in the product attributed to
                            this lot, only when the composition is verified

Safeguards (IA-7, business rules 13.13 and 13.14):
    - every factor arrives with its source, or the result is marked indicative
    - the declared disposal method is never verified, and the report says so
    - no substitution claim without a verified composition
    - assumptions are returned with the numbers, never left implicit
"""

from __future__ import annotations

from dataclasses import dataclass, field

from app.core.enums import DIVERTED_DISPOSAL_METHODS, DisposalMethod

#: Bump this when a factor value changes, so a stored report stays readable.
FACTORS_VERSION = "2026-12-a"

#: Code of the road transport factor in `emission_factors`.
TRANSPORT_FACTOR_CODE = "road_transport"
TRANSPORT_FACTOR_UNIT = "kg CO2e per t.km"

NO_SOURCE = "à fournir"

NOTE_INDICATIVE = "Estimations indicatives. Facteurs d'émission à sourcer."
NOTE_DISPOSAL_DECLARATIVE = (
    "Le mode d'élimination est déclaré par l'agriculteur : l'indicateur "
    "« déchets détournés » ne le vérifie pas."
)
NOTE_NO_SUBSTITUTION = "Substitution d'engrais non calculée : composition non vérifiée"
NOTE_NO_PRODUCT_MASS = (
    "Substitution d'engrais non calculée : aucune masse de produit publiée attribuée à ce lot"
)
NOTE_NO_FACTOR = (
    f"Émissions de transport non calculées : le facteur d'émission '{TRANSPORT_FACTOR_CODE}' "
    "n'est pas configuré"
)
NOTE_NO_DISTANCE = "Émissions de transport non calculées : distance inconnue"


@dataclass(frozen=True)
class Factor:
    """One configurable factor, with its provenance (SRS 11)."""

    code: str
    value: float
    unit: str
    source: str | None = None
    verified: bool = False

    @property
    def source_text(self) -> str:
        return self.source or NO_SOURCE


@dataclass(frozen=True)
class TransactionFacts:
    """Everything the calculation needs about one completed transaction.

    Assembled by the router from the offer, the listing, the batch and the
    product; kept as plain data so the formulas stay testable.
    """

    offer_id: int
    quantity_kg: float
    disposal_method: DisposalMethod | str | None = None
    distance_km: float | None = None
    batch_code: str | None = None
    #: Mass of published product attributed to this lot, for the substitution.
    product_mass_kg: float | None = None
    composition_verified: bool = False
    n_pct: float | None = None
    p_pct: float | None = None
    k_pct: float | None = None


@dataclass
class ImpactResult:
    """What GET /impact/offers/{offer_id} returns and what is stored."""

    offer_id: int
    waste_valorised_kg: float
    waste_diverted_kg: float
    disposal_method_declared: str | None
    transport_km: float | None
    transport_co2e_kg: float | None
    factor_source: str
    substitution: dict[str, float | str | None] | None = None
    assumptions: list[str] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)
    factors_version: str = FACTORS_VERSION
    batch_code: str | None = None


def waste_diverted_kg(quantity_kg: float, disposal_method: DisposalMethod | str | None) -> float:
    """Quantity that would have been burned or dumped (SRS 14).

    'spread', 'other' and 'unknown' are not counted: the platform cannot claim
    to have diverted waste that was already being used or whose fate is
    unknown.
    """
    if quantity_kg <= 0 or disposal_method is None:
        return 0.0
    value = (
        disposal_method.value if isinstance(disposal_method, DisposalMethod) else str(disposal_method)
    )
    try:
        method = DisposalMethod(value)
    except ValueError:
        return 0.0
    return round(quantity_kg, 3) if method in DIVERTED_DISPOSAL_METHODS else 0.0


def transport_co2e_kg(distance_km: float, mass_kg: float, factor: Factor) -> float:
    """`distance (km) x mass (tonnes) x factor (kg CO2e per t.km)`."""
    tonnes = mass_kg / 1000.0
    return round(distance_km * tonnes * factor.value, 2)


def fertilizer_substitution(
    product_mass_kg: float,
    n_pct: float | None,
    p_pct: float | None,
    k_pct: float | None,
) -> dict[str, float | str | None]:
    """Nutrients contained in `product_mass_kg` of the product.

    Only called when the composition is verified. This is the nutrient content
    of what was produced, not a yield claim and not an application dose.
    """

    def nutrient(percentage: float | None) -> float | None:
        if percentage is None:
            return None
        return round(product_mass_kg * percentage / 100.0, 2)

    return {
        "n_kg": nutrient(n_pct),
        "p_kg": nutrient(p_pct),
        "k_kg": nutrient(k_pct),
        "basis": (
            f"Nutriments contenus dans {round(product_mass_kg, 2)} kg de produit attribués "
            "à ce lot, d'après l'analyse de laboratoire vérifiée. Ce n'est pas une dose "
            "d'application."
        ),
    }


def compute_impact(facts: TransactionFacts, factor: Factor | None) -> ImpactResult:
    """Build the impact report of one completed transaction.

    Args:
        facts: The transaction, already checked against business rule 13.11 by
            the caller (collection collected, waste used in a batch).
        factor: The road transport emission factor, or None when none is
            configured — transport emissions are then left out, not guessed.
    """
    valorised = round(max(0.0, facts.quantity_kg), 3)
    diverted = waste_diverted_kg(valorised, facts.disposal_method)
    declared = (
        facts.disposal_method.value
        if isinstance(facts.disposal_method, DisposalMethod)
        else (str(facts.disposal_method) if facts.disposal_method is not None else None)
    )

    notes: list[str] = []
    assumptions: list[str] = [
        "Waste valorised: quantity collected and used in a completed batch.",
        "Waste diverted: counted only when the declared disposal method was burned or dumped.",
    ]

    co2e: float | None = None
    factor_source = NO_SOURCE
    if factor is None:
        notes.append(NOTE_NO_FACTOR)
    elif facts.distance_km is None:
        factor_source = factor.source_text
        notes.append(NOTE_NO_DISTANCE)
    else:
        co2e = transport_co2e_kg(facts.distance_km, valorised, factor)
        factor_source = factor.source_text
        assumptions.append(
            f"Émissions de transport : distance x masse x {factor.value} {factor.unit} "
            f"(source : {factor.source_text})."
        )
        if not factor.verified:
            notes.append(NOTE_INDICATIVE)

    substitution: dict[str, float | str | None] | None = None
    if not facts.composition_verified:
        notes.append(NOTE_NO_SUBSTITUTION)
    elif not facts.product_mass_kg:
        notes.append(NOTE_NO_PRODUCT_MASS)
    else:
        substitution = fertilizer_substitution(
            facts.product_mass_kg, facts.n_pct, facts.p_pct, facts.k_pct
        )
        assumptions.append(
            "La substitution correspond aux nutriments contenus dans le produit attribué à "
            "ce lot ; aucun facteur de rendement de transformation n'est appliqué."
        )

    notes.append(NOTE_DISPOSAL_DECLARATIVE)
    if NOTE_INDICATIVE not in notes:
        notes.append(NOTE_INDICATIVE)

    return ImpactResult(
        offer_id=facts.offer_id,
        waste_valorised_kg=valorised,
        waste_diverted_kg=diverted,
        disposal_method_declared=declared,
        transport_km=facts.distance_km,
        transport_co2e_kg=co2e,
        factor_source=factor_source,
        substitution=substitution,
        assumptions=assumptions,
        notes=notes,
        batch_code=facts.batch_code,
    )
