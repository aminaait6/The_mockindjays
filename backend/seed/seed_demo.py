"""Demo dataset for the jury journey (SRS v2.0 section 9).

Builds the state the live demo starts from, through the real models and the
real rules: the mix is computed by IA-3, the batch code by the generator, the
offer total and the order total server-side, the impact report by business
rule 13.11, the passport slug the way `POST /products` makes it.

What the demo does live, and what this seed therefore leaves undone:
    1-2.  Farmer A photographs waste and publishes it -> the Biskra date palm
          listing is deliberately left OPEN with no offer on it
    3-4.  The company looks at its matches, offers, the farmer accepts,
          collection is marked collected
    5.    The company simulates a mix and publishes a product
    6-7.  Farmer B asks for a recommendation and orders; the passport and the
          impact report are opened

Everything else of the journey is already here, so each step can also be shown
on data that exists: a collected transaction, a completed batch with its two
products (one laboratory-verified, one not), a confirmed order, two soil
profiles and the impact report of the collected transaction.

Every row is traceable as demo data: listings carry `is_demo=True`, and every
account, product and log line is named "DEMO". Idempotent: run it as often as
you like.

    python -m seed.seed_demo
"""

from __future__ import annotations

import datetime as dt
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import select  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from app.ai import planner  # noqa: E402
from app.core.enums import (  # noqa: E402
    BatchStatus,
    CollectionStatus,
    DisposalMethod,
    ListingStatus,
    OfferStatus,
    OrderStatus,
    ProductClass,
    UserRole,
)
from app.core.security import hash_password  # noqa: E402
from app.db.base import init_db  # noqa: E402
from app.db.session import SessionLocal  # noqa: E402
from app.models.core import CompanyProfile, User, WasteCategory, Wilaya  # noqa: E402
from app.models.market import (  # noqa: E402
    BatchInput,
    BatchRecord,
    FertilizerOrder,
    FertilizerProduct,
    ProductionBatch,
    SoilProfile,
)
from app.models.supply import PurchaseOffer, WasteListing  # noqa: E402

# The calculation and the code generator come from the endpoints themselves, so
# the demo data can never drift from what the API would have produced.
from app.routers.batches import (  # noqa: E402
    _additives,
    _load_targets,
    _material_ref,
    next_batch_code,
)
from app.routers.offers import build_impact_if_complete, recompute_impacts_for_batch  # noqa: E402
from app.routers.products import _new_passport_slug  # noqa: E402
from app.services import storage  # noqa: E402
from seed import seed_market, seed_ref  # noqa: E402

#: Same password for every demo account, printed at the end.
DEMO_PASSWORD = "Demo2026!"

#: Preferred batch code of the demo (SRS 12 format), if it is still free.
DEMO_BATCH_CODE = "DZ-2026-001"

#: A minimal but valid PDF, so the laboratory report is a real stored file.
DEMO_PDF = (
    b"%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n"
    b"trailer\n<< /Root 1 0 R >>\n%%EOF\n"
)

ADMIN_EMAIL = "admin@ghalla.dz"


# --------------------------------------------------------------------------- #
# Accounts
# --------------------------------------------------------------------------- #
#: (email, role, name, wilaya name, lat, lng)
ACCOUNTS: list[tuple[str, UserRole, str, str | None, float | None, float | None]] = [
    (ADMIN_EMAIL, UserRole.admin, "DEMO Admin GHALLA", "Alger", 36.7538, 3.0588),
    ("ferme.biskra@demo.ghalla.dz", UserRole.supplier, "DEMO Ferme Biskra", "Biskra", 34.8504, 5.7280),
    ("huilerie.bejaia@demo.ghalla.dz", UserRole.supplier, "DEMO Huilerie Bejaia", "Bejaia", 36.7509, 5.0567),
    ("elevage.blida@demo.ghalla.dz", UserRole.supplier, "DEMO Elevage Blida", "Blida", 36.4703, 2.8277),
    ("contact@exemple-compost.dz", UserRole.company, "DEMO Exemple Compost", "Biskra", 34.8600, 5.7400),
    ("phoeniciculteur.biskra@demo.ghalla.dz", UserRole.buyer, "DEMO Phoeniciculteur Biskra", "Biskra", 34.8700, 5.7500),
    ("oliveraie.tiziouzou@demo.ghalla.dz", UserRole.buyer, "DEMO Oliveraie Tizi Ouzou", "Tizi Ouzou", 36.7118, 4.0458),
]

#: The company's matching criteria (RF-E1).
COMPANY_PROFILE = {
    "name": "Exemple Compost (DEMO)",
    "accepted_categories": ["date_palm_residue", "manure"],
    "min_qty_kg": 1000.0,
    "max_distance_km": 150.0,
    "capacity_kg_month": 20000.0,
}

#: (tag, supplier email, category code, kg, DZD/kg, disposal, description)
LISTINGS: list[tuple[str, str, str, float, float, DisposalMethod, str]] = [
    (
        "biskra-palm",
        "ferme.biskra@demo.ghalla.dz",
        "date_palm_residue",
        4000.0,
        6.0,
        DisposalMethod.burned,
        "Palmes et regimes secs apres la taille. Brules en bout de parcelle jusqu'ici.",
    ),
    (
        "bejaia-olive",
        "huilerie.bejaia@demo.ghalla.dz",
        "olive_pomace",
        6000.0,
        4.5,
        DisposalMethod.dumped,
        "Grignons de la campagne oleicole, stockes sous hangar.",
    ),
    (
        "blida-manure",
        "elevage.blida@demo.ghalla.dz",
        "manure",
        2500.0,
        3.0,
        DisposalMethod.spread,
        "Fumier bovin, curage mensuel de l'etable.",
    ),
]

#: (buyer email, crop shown in the demo, pH, EC dS/m, organic matter %, texture)
SOILS: list[tuple[str, str, float, float, float, str]] = [
    ("phoeniciculteur.biskra@demo.ghalla.dz", "date_palm", 8.1, 3.2, 0.8, "sandy"),
    ("oliveraie.tiziouzou@demo.ghalla.dz", "olive", 7.8, 1.2, 1.9, "loamy"),
]

#: The two products of the demo batch: one verified, one cheaper and not.
PRODUCTS: list[dict] = [
    {
        "name": "DEMO Compost de Biskra - lot verifie",
        "product_class": ProductClass.compost,
        "price_per_kg_dzd": 45.0,
        "stock_kg": 8000.0,
        "n_pct": 1.4,
        "p_pct": 0.6,
        "k_pct": 1.1,
        "organic_matter_pct": 38.0,
        "ph": 7.6,
        "ec_ds_m": 3.1,
        "lab_name": "DEMO Laboratoire regional",
        "lab_verified": True,
    },
    {
        "name": "DEMO Compost de Biskra - lot economique",
        "product_class": ProductClass.compost,
        "price_per_kg_dzd": 32.0,
        "stock_kg": 5000.0,
        "n_pct": 1.1,
        "p_pct": 0.4,
        "k_pct": 0.9,
        "organic_matter_pct": 31.0,
        "ph": 7.9,
        "ec_ds_m": 4.2,
        "lab_name": "DEMO Laboratoire regional",
        "lab_verified": False,
    },
]

#: The transformation log of the batch (RF-M4), feeding the passport.
BATCH_RECORDS: list[tuple[str, str]] = [
    ("DEMO Mise en andain", "Melange fumier et palmes broyees, andain de 1,5 m."),
    ("DEMO Retournement", "Retournement a J+21, temperature relevee a la sonde."),
]


# --------------------------------------------------------------------------- #
# Helpers
# --------------------------------------------------------------------------- #
def _wilaya(db: Session, name: str | None) -> Wilaya | None:
    if name is None:
        return None
    return db.execute(select(Wilaya).where(Wilaya.name_fr == name)).scalar_one_or_none()


def _category(db: Session, code: str) -> WasteCategory:
    category = db.execute(
        select(WasteCategory).where(WasteCategory.code == code)
    ).scalar_one_or_none()
    if category is None:
        raise SystemExit(f"Missing reference category '{code}': run seed_ref first.")
    return category


def _user(db: Session, email: str) -> User:
    return db.execute(select(User).where(User.email == email)).scalar_one()


def seed_accounts(db: Session) -> dict[str, User]:
    """Create or update the demo accounts. The password is reset every run."""
    users: dict[str, User] = {}
    for email, role, full_name, wilaya_name, lat, lng in ACCOUNTS:
        user = db.execute(select(User).where(User.email == email)).scalar_one_or_none()
        if user is None:
            user = User(email=email, role=role)
            db.add(user)
        user.full_name = full_name
        user.role = role
        user.password_hash = hash_password(DEMO_PASSWORD)
        wilaya = _wilaya(db, wilaya_name)
        user.wilaya_id = wilaya.id if wilaya else None
        user.lat, user.lng = lat, lng
        user.is_active = True
        users[email] = user
    db.commit()

    company = users["contact@exemple-compost.dz"]
    profile = db.execute(
        select(CompanyProfile).where(CompanyProfile.user_id == company.id)
    ).scalar_one_or_none()
    if profile is None:
        profile = CompanyProfile(user_id=company.id)
        db.add(profile)
    for field_name, value in COMPANY_PROFILE.items():
        setattr(profile, field_name, value)
    db.commit()
    return users


def seed_soils(db: Session) -> None:
    """The two buyers' soil profiles (RF-A1), declared, not laboratory-measured."""
    for email, _crop, ph, ec, organic_matter, texture in SOILS:
        buyer = _user(db, email)
        soil = db.execute(
            select(SoilProfile).where(SoilProfile.user_id == buyer.id)
        ).scalar_one_or_none()
        if soil is None:
            soil = SoilProfile(user_id=buyer.id)
            db.add(soil)
        soil.wilaya_id = buyer.wilaya_id
        soil.ph = ph
        soil.ec_ds_m = ec
        soil.organic_matter_pct = organic_matter
        soil.texture = texture
        soil.from_lab_test = False
    db.commit()


def seed_listings(db: Session) -> dict[str, WasteListing]:
    """The three demo listings, all flagged `is_demo`."""
    listings: dict[str, WasteListing] = {}
    for tag, email, code, quantity, price, disposal, description in LISTINGS:
        supplier = _user(db, email)
        category = _category(db, code)
        marker = f"[DEMO:{tag}]"
        listing = db.execute(
            select(WasteListing).where(
                WasteListing.supplier_user_id == supplier.id,
                WasteListing.description.like(f"{marker}%"),
            )
        ).scalar_one_or_none()
        if listing is None:
            listing = WasteListing(
                supplier_user_id=supplier.id,
                status=ListingStatus.open,
                created_at=dt.datetime.now(dt.timezone.utc),
            )
            db.add(listing)
        listing.category_id = category.id
        listing.quantity_kg = quantity
        listing.price_per_kg_dzd = price
        listing.wilaya_id = supplier.wilaya_id
        listing.lat, listing.lng = supplier.lat, supplier.lng
        listing.available_from = dt.date.today()
        listing.description = f"{marker} {description}"
        listing.disposal_method = disposal
        listing.is_demo = True
        # The demo starts with no photo: step 1 of the journey adds one live.
        listing.ai_result = None
        listing.contamination_visible = False
        listing.needs_verification = False
        listings[tag] = listing
    db.commit()
    return listings


def seed_offer(db: Session, listing: WasteListing, company: User) -> PurchaseOffer:
    """One accepted and collected offer, following business rules 13.1 and 13.3."""
    offer = db.execute(
        select(PurchaseOffer).where(
            PurchaseOffer.listing_id == listing.id,
            PurchaseOffer.company_user_id == company.id,
        )
    ).scalar_one_or_none()
    price = 4.0
    now = dt.datetime.now(dt.timezone.utc)
    if offer is None:
        offer = PurchaseOffer(listing_id=listing.id, company_user_id=company.id)
        db.add(offer)
    offer.price_per_kg_dzd = price
    offer.message = "DEMO Collecte groupee, benne le lundi matin."
    # Total computed here exactly as the endpoint does it.
    offer.total_dzd = round(listing.quantity_kg * price, 2)
    offer.status = OfferStatus.accepted
    offer.collection_status = CollectionStatus.collected
    offer.accepted_at = offer.accepted_at or now
    offer.collected_at = offer.collected_at or now
    # Rule 13.3: at `collected` the listing is collected too.
    listing.status = ListingStatus.collected
    db.commit()
    db.refresh(offer)
    return offer


def seed_batch(
    db: Session, company: User, bought: WasteListing, palm: WasteCategory
) -> ProductionBatch:
    """The completed demo batch: bought manure plus date palm entered by hand.

    The C/N, the moisture, the warnings and the assumptions all come from
    IA-3, so the saved calculation is the one the API would have saved.
    """
    batch = db.execute(
        select(ProductionBatch).where(
            ProductionBatch.company_user_id == company.id,
            ProductionBatch.process_type == "composting",
        )
    ).scalars().first()

    manure_category = db.get(WasteCategory, bought.category_id)
    manure_kg, palm_kg = 2500.0, 1500.0
    mix = [
        planner.MixInput(
            ref=_material_ref(manure_category),
            quantity_kg=manure_kg,
            contamination_visible=bought.contamination_visible,
        ),
        planner.MixInput(ref=_material_ref(palm), quantity_kg=palm_kg),
    ]
    result = planner.plan_mix(
        mix, targets=_load_targets(db, "composting", None), additives=_additives(db)
    )

    if batch is None:
        taken = db.execute(
            select(ProductionBatch.id).where(ProductionBatch.batch_code == DEMO_BATCH_CODE)
        ).scalar_one_or_none()
        batch = ProductionBatch(
            batch_code=DEMO_BATCH_CODE if taken is None else next_batch_code(db),
            company_user_id=company.id,
            process_type="composting",
        )
        db.add(batch)

    batch.cn = result.cn
    batch.moisture_pct = result.moisture_pct
    batch.warnings = result.warnings
    batch.suggestions = result.suggestions
    batch.assumptions = result.assumptions
    batch.targets = result.targets
    batch.blocked = result.blocked
    # Forward only (rule 13.5): the demo batch is already finished.
    batch.status = BatchStatus.completed
    now = dt.datetime.now(dt.timezone.utc)
    batch.started_at = batch.started_at or now - dt.timedelta(days=30)
    batch.completed_at = batch.completed_at or now - dt.timedelta(days=2)
    db.commit()
    db.refresh(batch)

    if not batch.inputs:
        batch.inputs = [
            BatchInput(
                category_id=bought.category_id,
                listing_id=bought.id,
                quantity_kg=manure_kg,
                moisture_pct=manure_category.typical_moisture_pct,
                manual_entry=False,
                contamination_visible=bought.contamination_visible,
                origin_wilaya_id=bought.wilaya_id,
            ),
            BatchInput(
                category_id=palm.id,
                quantity_kg=palm_kg,
                moisture_pct=palm.typical_moisture_pct,
                manual_entry=True,
            ),
        ]
        db.commit()

    if not batch.records:
        batch.records = [
            BatchRecord(step=step, notes=notes) for step, notes in BATCH_RECORDS
        ]
        db.commit()

    db.refresh(batch)
    return batch


def seed_products(db: Session, batch: ProductionBatch, company: User) -> list[FertilizerProduct]:
    """Two products from the finished batch, one verified and one not (CA-8)."""
    products: list[FertilizerProduct] = []
    for spec in PRODUCTS:
        product = db.execute(
            select(FertilizerProduct).where(FertilizerProduct.name == spec["name"])
        ).scalar_one_or_none()
        if product is None:
            slug = _new_passport_slug(batch.batch_code)
            path = storage.upload(
                storage.BUCKET_LAB_REPORTS,
                f"{slug}/demo-analyse.pdf",
                DEMO_PDF,
                "application/pdf",
            )
            product = FertilizerProduct(
                batch_id=batch.id,
                company_user_id=company.id,
                batch_code=batch.batch_code,
                passport_slug=slug,
                lab_report_path=path,
            )
            db.add(product)

        columns = dict(spec)
        verified = columns.pop("lab_verified")
        if product.id is not None:
            # The stock is live: the confirmed order has already taken its
            # share of it, so a second run must not put it back.
            columns.pop("stock_kg")
        for field_name, value in columns.items():
            setattr(product, field_name, value)
        product.lab_verified = verified
        product.lab_verified_at = (
            dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=1) if verified else None
        )
        products.append(product)
    db.commit()
    for product in products:
        db.refresh(product)
    return products


def seed_order(db: Session, product: FertilizerProduct, buyer: User) -> FertilizerOrder:
    """One confirmed order, with the total and the stock handled server-side."""
    order = db.execute(
        select(FertilizerOrder).where(
            FertilizerOrder.product_id == product.id,
            FertilizerOrder.buyer_user_id == buyer.id,
        )
    ).scalar_one_or_none()
    quantity = 500.0
    if order is None:
        order = FertilizerOrder(
            buyer_user_id=buyer.id,
            product_id=product.id,
            quantity_kg=quantity,
            price_per_kg_dzd=product.price_per_kg_dzd,
            total_dzd=round(quantity * product.price_per_kg_dzd, 2),
            status=OrderStatus.confirmed,
            stock_committed=True,
            confirmed_at=dt.datetime.now(dt.timezone.utc),
        )
        db.add(order)
        # Rule 13.8: the stock moves when the order is confirmed, once.
        product.stock_kg = round(product.stock_kg - quantity, 2)
        db.commit()
        db.refresh(order)
    return order


def print_accounts() -> None:
    """The table the demo operator keeps next to the screen."""
    rows = [
        (email, role.value, name, wilaya or "-")
        for email, role, name, wilaya, _lat, _lng in ACCOUNTS
    ]
    widths = [max(len(row[i]) for row in [("Email", "Role", "Name", "Wilaya"), *rows]) for i in range(4)]
    header = ("Email", "Role", "Name", "Wilaya")

    def line(cells: tuple[str, str, str, str]) -> str:
        return "  ".join(cell.ljust(widths[i]) for i, cell in enumerate(cells)).rstrip()

    print()
    print(f"Demo accounts - password for all: {DEMO_PASSWORD}")
    print(line(header))
    print("  ".join("-" * width for width in widths))
    for row in rows:
        print(line(row))


def main() -> None:
    init_db()

    print("--- reference data ---")
    seed_ref.main()
    seed_market.main()

    print()
    print("--- demo data ---")
    with SessionLocal() as db:
        users = seed_accounts(db)
        seed_soils(db)
        listings = seed_listings(db)

        company = users["contact@exemple-compost.dz"]
        offer = seed_offer(db, listings["blida-manure"], company)
        batch = seed_batch(db, company, listings["blida-manure"], _category(db, "date_palm_residue"))
        products = seed_products(db, batch, company)
        order = seed_order(db, products[0], users["oliveraie.tiziouzou@demo.ghalla.dz"])

        # Business rule 13.11, then SRS 14: the report exists because the
        # collection is collected and the waste is in a batch, and its
        # substitution is filled in because a composition is verified.
        build_impact_if_complete(db, offer)
        recompute_impacts_for_batch(db, batch.id)

        open_listing = listings["biskra-palm"]
        print(
            f"Seed OK: {len(ACCOUNTS)} accounts, {len(LISTINGS)} listings "
            f"({sum(1 for item in listings.values() if item.status is ListingStatus.open)} open), "
            f"1 collected offer ({offer.total_dzd:g} DZD), batch {batch.batch_code} "
            f"(C/N {batch.cn}, {len(batch.records)} log entries), "
            f"{len(products)} products (1 laboratory-verified), "
            f"1 confirmed order ({order.total_dzd:g} DZD)."
        )
        print(
            f"Left open for the live demo: listing {open_listing.id} "
            f"({open_listing.quantity_kg:g} kg of date palm residue in Biskra, no offer yet)."
        )
        print(f"Public passport: /api/v1/passport/{products[0].passport_slug}")

    print_accounts()


if __name__ == "__main__":
    main()
