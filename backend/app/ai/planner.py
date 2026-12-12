"""Production assistant (IA-3): deterministic C/N and moisture of a mix.

No model, no API call, no invented recipe: plain arithmetic over the reference
values of `waste_categories` and the target ranges of `process_targets`. SRS
v2.0 section 7 asks for calculation engines as pure functions with unit tests,
so everything here takes data in and returns data out — the router does the
database work.

Safeguards implemented (IA-3, business rule 13.6):
    - missing reference data  -> no number, "analysis required"
    - unverified reference data -> the "analysis required" warning as well
    - material unknown or visibly contaminated -> calculation blocked
    - never "safe" or "validated": every result carries the disclaimer

Units: kg, percentages as 0-100.
"""

from __future__ import annotations

from dataclasses import dataclass, field

from app.core.i18n import DEFAULT_LANG, Lang, t

#: Shown on every planner result (SRS 10.10).
#: French wording, kept as constants because the tests and the API schema read
#: them. `app.core.i18n` holds each string and its English twin.
DISCLAIMER = t(DEFAULT_LANG, "planner.disclaimer")

#: Warning strings, worded as in SRS 10.10. The frontend renders them, it does
#: not match on them, so they are safe to translate.
W_CN_OUT_OF_RANGE = t(DEFAULT_LANG, "planner.cn_out_of_range")
W_MOISTURE_OUT_OF_RANGE = t(DEFAULT_LANG, "planner.moisture_out_of_range")
W_UNVERIFIED_REFERENCE = t(DEFAULT_LANG, "planner.unverified_reference")
W_BLOCKED = t(DEFAULT_LANG, "planner.blocked")
W_NO_TARGETS = t(DEFAULT_LANG, "planner.no_targets")

#: A category code meaning "the photo could not classify this" (IA-1).
UNKNOWN_CATEGORY_CODE = "unknown"


@dataclass(frozen=True)
class MaterialRef:
    """Reference values of one waste category, as stored in `waste_categories`."""

    code: str
    name: str
    cn_min: float | None = None
    cn_max: float | None = None
    moisture_pct: float | None = None
    verified: bool = False

    @property
    def cn(self) -> float | None:
        """Midpoint of the reference C/N range, or None when it is incomplete."""
        if self.cn_min is None or self.cn_max is None:
            return None
        return (self.cn_min + self.cn_max) / 2


@dataclass(frozen=True)
class MixInput:
    """One material of the simulated mix."""

    ref: MaterialRef
    quantity_kg: float
    #: Measured moisture, overriding the category's reference value.
    moisture_pct: float | None = None
    contamination_visible: bool = False

    @property
    def effective_moisture_pct(self) -> float | None:
        return self.moisture_pct if self.moisture_pct is not None else self.ref.moisture_pct

    @property
    def is_blocking(self) -> bool:
        """Business rule 13.6: unknown or visibly contaminated material."""
        return self.contamination_visible or self.ref.code == UNKNOWN_CATEGORY_CODE


@dataclass(frozen=True)
class Targets:
    """Target ranges of a process, from `process_targets`."""

    process_type: str
    cn_min: float | None = None
    cn_max: float | None = None
    moisture_min_pct: float | None = None
    moisture_max_pct: float | None = None
    source: str | None = None
    verified: bool = False

    @property
    def cn_midpoint(self) -> float | None:
        if self.cn_min is None or self.cn_max is None:
            return None
        return (self.cn_min + self.cn_max) / 2

    @property
    def moisture_midpoint_pct(self) -> float | None:
        if self.moisture_min_pct is None or self.moisture_max_pct is None:
            return None
        return (self.moisture_min_pct + self.moisture_max_pct) / 2

    def as_dict(self) -> dict[str, object]:
        return {
            "process_type": self.process_type,
            "cn_min": self.cn_min,
            "cn_max": self.cn_max,
            "moisture_min_pct": self.moisture_min_pct,
            "moisture_max_pct": self.moisture_max_pct,
            "source": self.source,
            "verified": self.verified,
        }


@dataclass(frozen=True)
class PlanResult:
    """What POST /batches/plan returns, and what POST /batches saves."""

    cn: float | None
    moisture_pct: float | None
    warnings: list[str] = field(default_factory=list)
    suggestions: list[str] = field(default_factory=list)
    assumptions: list[str] = field(default_factory=list)
    blocked: bool = False
    targets: dict[str, object] | None = None
    disclaimer: str = DISCLAIMER


# --------------------------------------------------------------------------- #
# Formulas
# --------------------------------------------------------------------------- #
def mix_cn(inputs: list[MixInput]) -> float | None:
    """C/N of the mix, or None when a material has no C/N reference.

    Mass-weighted harmonic mean: `C/N = Sum(m) / Sum(m / CN_i)`. This is the
    exact mixing formula when carbon content per kg is comparable across the
    materials, which is the assumption `assumptions_for()` states in every
    response. Each material's `CN_i` is the midpoint of its reference range.
    A laboratory analysis of the real lot always prevails.
    """
    total_mass = 0.0
    nitrogen_proxy = 0.0
    for item in inputs:
        cn = item.ref.cn
        if cn is None or cn <= 0 or item.quantity_kg <= 0:
            if cn is None:
                return None
            continue
        total_mass += item.quantity_kg
        nitrogen_proxy += item.quantity_kg / cn
    if total_mass <= 0 or nitrogen_proxy <= 0:
        return None
    return round(total_mass / nitrogen_proxy, 1)


def mix_moisture_pct(inputs: list[MixInput]) -> float | None:
    """Mass-weighted mean moisture, or None when a material has no value."""
    total_mass = 0.0
    weighted = 0.0
    for item in inputs:
        moisture = item.effective_moisture_pct
        if moisture is None:
            return None
        if item.quantity_kg <= 0:
            continue
        total_mass += item.quantity_kg
        weighted += item.quantity_kg * moisture
    if total_mass <= 0:
        return None
    return round(weighted / total_mass, 1)


def kg_to_reach_cn(current_cn: float, mass_kg: float, additive_cn: float, target_cn: float) -> float | None:
    """Mass of an additive that moves the mix's C/N to `target_cn`.

    Solves `(M + x) / (M/CN_mix + x/CN_add) = target` for x, under the same
    assumption as `mix_cn`. Returns None when the additive cannot reach the
    target (wrong side of it) or when the answer is not positive.
    """
    if current_cn <= 0 or additive_cn <= 0 or target_cn <= 0 or mass_kg <= 0:
        return None
    denominator = 1 - target_cn / additive_cn
    numerator = target_cn / current_cn - 1
    if denominator == 0:
        return None
    x = mass_kg * numerator / denominator
    if x <= 0:
        return None
    return x


def kg_of_water_to_reach_moisture(
    mass_kg: float, current_pct: float, target_pct: float
) -> float | None:
    """Water to add to raise a mix's moisture to `target_pct`.

    `water = M * (target - current) / (100 - target)`. None when the mix is
    already wetter than the target.
    """
    if target_pct <= current_pct or target_pct >= 100 or mass_kg <= 0:
        return None
    return mass_kg * (target_pct - current_pct) / (100 - target_pct)


def kg_of_dry_matter_to_reach_moisture(
    mass_kg: float, current_pct: float, target_pct: float, additive_pct: float
) -> float | None:
    """Dry bulking material to add to lower a mix's moisture to `target_pct`.

    Mass balance on water: `(M*w + x*w_add) / (M + x) = target`. None when the
    additive is not drier than the target, or the mix is already dry enough.
    """
    if target_pct >= current_pct or additive_pct >= target_pct or mass_kg <= 0:
        return None
    x = mass_kg * (current_pct - target_pct) / (target_pct - additive_pct)
    return x if x > 0 else None


def _round_to_10(value: float) -> int:
    """Suggestions are indicative: 10 kg steps, never a false precision."""
    return max(10, int(round(value / 10.0)) * 10)


def assumptions_for(inputs: list[MixInput], targets: Targets | None) -> list[str]:
    """The assumptions behind the numbers, shown with every result (SRS 6)."""
    notes = [
        "Le C/N du melange est calcule par Somme(m) / Somme(m / C-N) (moyenne harmonique "
        "ponderee par la masse), en supposant une teneur en carbone par kg comparable entre "
        "les matieres.",
        "Le C/N de chaque matiere est le milieu de sa plage de reference ; une analyse de "
        "laboratoire du lot reel prevaut.",
        "L'humidite du melange est la moyenne ponderee par la masse des valeurs declarees ou "
        "de reference.",
    ]
    unverified = sorted({item.ref.code for item in inputs if not item.ref.verified})
    if unverified:
        notes.append(
            "Données de référence non vérifiées pour : "
            + ", ".join(unverified)
            + " (affichees comme indicatives)."
        )
    if targets is not None and not targets.verified:
        notes.append(
            f"Les plages cibles du procédé '{targets.process_type}' ne sont pas vérifiées "
            f"(source : {targets.source or 'a fournir'})."
        )
    return notes


# --------------------------------------------------------------------------- #
# The engine
# --------------------------------------------------------------------------- #
def plan_mix(
    inputs: list[MixInput],
    targets: Targets | None = None,
    additives: list[MaterialRef] | None = None,
    lang: Lang = DEFAULT_LANG,
) -> PlanResult:
    """Simulate a mix: C/N, moisture, warnings and indicative suggestions.

    Args:
        inputs: The materials and their quantities.
        targets: Target ranges of the process, or None when none is recorded.
        additives: Reference materials the suggestions may propose adding
            (typically every seeded waste category).

    Returns:
        A `PlanResult`. `cn` and `moisture_pct` are None whenever the data does
        not support a number: the caller shows "analysis required", never a
        guess. Nothing is persisted here.
    """
    warnings: list[str] = []
    suggestions: list[str] = []
    assumptions = assumptions_for(inputs, targets)

    # Business rule 13.6 — blocked before anything is computed.
    blocking = [item for item in inputs if item.is_blocking]
    if blocking:
        return PlanResult(
            cn=None,
            moisture_pct=None,
            warnings=[t(lang, "planner.blocked")],
            suggestions=[],
            assumptions=assumptions,
            blocked=True,
            targets=targets.as_dict() if targets else None,
        )

    if any(not item.ref.verified for item in inputs):
        warnings.append(t(lang, "planner.unverified_reference"))

    cn = mix_cn(inputs)
    moisture = mix_moisture_pct(inputs)
    total_mass = sum(item.quantity_kg for item in inputs if item.quantity_kg > 0)

    for item in inputs:
        if item.ref.cn is None:
            warnings.append(
                f"Missing C/N reference data for '{item.ref.code}': analysis required"
            )
        if item.effective_moisture_pct is None:
            warnings.append(
                f"Missing moisture data for '{item.ref.code}': analysis required"
            )

    if targets is None:
        warnings.append(t(lang, "planner.no_targets"))
        return PlanResult(
            cn=cn,
            moisture_pct=moisture,
            warnings=warnings,
            suggestions=suggestions,
            assumptions=assumptions,
            targets=None,
        )

    # --- C/N against its target range ---
    if cn is not None and targets.cn_min is not None and targets.cn_max is not None:
        if cn < targets.cn_min or cn > targets.cn_max:
            warnings.append(t(lang, "planner.cn_out_of_range"))
            suggestion = _suggest_for_cn(cn, total_mass, targets, additives or [])
            if suggestion:
                suggestions.append(suggestion)

    # --- moisture against its target range ---
    if (
        moisture is not None
        and targets.moisture_min_pct is not None
        and targets.moisture_max_pct is not None
    ):
        if moisture < targets.moisture_min_pct or moisture > targets.moisture_max_pct:
            warnings.append(t(lang, "planner.moisture_out_of_range"))
            suggestion = _suggest_for_moisture(moisture, total_mass, targets, additives or [])
            if suggestion:
                suggestions.append(suggestion)

    return PlanResult(
        cn=cn,
        moisture_pct=moisture,
        warnings=warnings,
        suggestions=suggestions,
        assumptions=assumptions,
        targets=targets.as_dict(),
    )


def _suggest_for_cn(
    cn: float, total_mass: float, targets: Targets, additives: list[MaterialRef]
) -> str | None:
    """Pick the additive that reaches the target C/N with the least mass."""
    target = targets.cn_midpoint
    if target is None or total_mass <= 0:
        return None

    # Too much carbon -> a nitrogen-rich additive (low C/N), and the reverse.
    wanted_low_cn = cn > target
    best: tuple[float, MaterialRef] | None = None
    for additive in additives:
        additive_cn = additive.cn
        if additive_cn is None:
            continue
        if wanted_low_cn and additive_cn >= cn:
            continue
        if not wanted_low_cn and additive_cn <= cn:
            continue
        quantity = kg_to_reach_cn(cn, total_mass, additive_cn, target)
        if quantity is None:
            continue
        if best is None or quantity < best[0]:
            best = (quantity, additive)

    if best is None:
        return None
    quantity, additive = best
    return (
        f"Adding about {_round_to_10(quantity)} kg of {additive.name} brings C/N closer "
        "to the target range (indicative)"
    )


def _suggest_for_moisture(
    moisture: float, total_mass: float, targets: Targets, additives: list[MaterialRef]
) -> str | None:
    """Water when the mix is too dry, the driest bulking material when too wet."""
    target = targets.moisture_midpoint_pct
    if target is None or total_mass <= 0:
        return None

    if moisture < target:
        water = kg_of_water_to_reach_moisture(total_mass, moisture, target)
        if water is None:
            return None
        return (
            f"Adding about {_round_to_10(water)} kg of water brings moisture closer "
            "to the target range (indicative)"
        )

    candidates = [
        (additive, additive.moisture_pct)
        for additive in additives
        if additive.moisture_pct is not None and additive.moisture_pct < target
    ]
    if not candidates:
        return None
    additive, additive_moisture = min(candidates, key=lambda pair: pair[1])
    quantity = kg_of_dry_matter_to_reach_moisture(
        total_mass, moisture, target, float(additive_moisture)
    )
    if quantity is None:
        return None
    return (
        f"Adding about {_round_to_10(quantity)} kg of {additive.name} brings moisture closer "
        "to the target range (indicative)"
    )
