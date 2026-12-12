"""Fertilizer product endpoints — SRS v2.0 section 10.6.

This router carries no prefix: it serves `/products*` and the admin route
`/admin/products/{id}/verify-lab` (SRS 10.9), which cannot sit under a
`/products` prefix.

Business rules enforced here: 13.5 (a product is published only from a
completed batch and stays unverified until an admin validates the report).
"""

from __future__ import annotations

import datetime as dt
import secrets

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai import advisor
from app.core.deps import get_current_user, require_role
from app.core.enums import BatchStatus, ProductClass, UserRole
from app.core.errors import ApiError, ErrorCode
from app.core.pagination import Page, PageParams, paginate
from app.db.session import get_db
from app.models.core import User
from app.models.market import FertilizerProduct, ProductionBatch
from app.schemas.market import LabVerifyIn, ProductOut, ProductUpdateIn
from app.services import storage
from app.services.reference import get_crop_or_422, resolve_wilaya

router = APIRouter(tags=["products"])

CODE_BATCH_NOT_COMPLETED = "BATCH_NOT_COMPLETED"

#: Public passport address, as printed under the QR code (SRS 12).
PASSPORT_PATH = "/api/v1/passport/{slug}"


# --------------------------------------------------------------------------- #
# Serialisation
# --------------------------------------------------------------------------- #
def product_out(product: FertilizerProduct) -> ProductOut:
    """Product sheet: composition, laboratory status and passport link (RF-A5)."""
    company_user = product.company_user
    company_name = (
        company_user.company.name
        if company_user is not None and company_user.company is not None
        else None
    )
    wilaya = (
        company_user.wilaya.name_fr
        if company_user is not None and company_user.wilaya is not None
        else None
    )
    return ProductOut(
        id=product.id,
        batch_id=product.batch_id,
        batch_code=product.batch_code,
        passport_slug=product.passport_slug,
        passport_path=PASSPORT_PATH.format(slug=product.passport_slug),
        name=product.name,
        product_class=product.product_class,
        price_per_kg_dzd=product.price_per_kg_dzd,
        stock_kg=product.stock_kg,
        composition={
            "n_pct": product.n_pct,
            "p_pct": product.p_pct,
            "k_pct": product.k_pct,
            "organic_matter_pct": product.organic_matter_pct,
            "ph": product.ph,
            "ec_ds_m": product.ec_ds_m,
        },
        lab={
            "name": product.lab_name,
            "verified": product.lab_verified,
            "verified_at": product.lab_verified_at,
        },
        lab_verified=product.lab_verified,
        company_name=company_name,
        wilaya=wilaya,
        created_at=product.created_at,
    )


def _new_passport_slug(batch_code: str) -> str:
    """Readable but unguessable passport address, e.g. `dz-2026-001-7f3a9c`."""
    return f"{batch_code.lower()}-{secrets.token_hex(3)}"


# --------------------------------------------------------------------------- #
# POST /products (multipart)
# --------------------------------------------------------------------------- #
@router.post("/products", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
async def publish_product(
    batch_id: int = Form(..., description="A completed batch of this company"),
    name: str = Form(..., min_length=2, max_length=160),
    product_class: ProductClass = Form(...),
    price_per_kg_dzd: float = Form(..., gt=0, description="Price in DZD per kg"),
    stock_kg: float = Form(..., ge=0, description="Available stock in kg"),
    n_pct: float = Form(..., ge=0, le=100),
    p_pct: float = Form(..., ge=0, le=100),
    k_pct: float = Form(..., ge=0, le=100),
    organic_matter_pct: float = Form(..., ge=0, le=100),
    ph: float = Form(..., ge=0, le=14),
    ec_ds_m: float = Form(..., ge=0),
    lab_name: str = Form(..., min_length=2, max_length=160),
    lab_report: UploadFile = File(..., description="Laboratory report, PDF, 10 MB maximum"),
    company: User = Depends(require_role(UserRole.company)),
    db: Session = Depends(get_db),
) -> ProductOut:
    """Publish a product from a completed batch, with its laboratory report.

    The report is stored but **not** trusted: `lab_verified` stays false until
    an admin validates it (business rule 13.5).
    """
    batch = db.get(ProductionBatch, batch_id)
    if batch is None:
        raise ApiError(
            status.HTTP_404_NOT_FOUND, "Lot introuvable", code=ErrorCode.NOT_FOUND,
            en="Batch not found",
        )
    if batch.company_user_id != company.id:
        raise ApiError(
            status.HTTP_403_FORBIDDEN,
            "Ce lot appartient à une autre entreprise",
            code=ErrorCode.FORBIDDEN,
            en="This batch belongs to another company",
        )
    if batch.status is not BatchStatus.completed:
        raise ApiError(
            status.HTTP_409_CONFLICT,
            "Un produit ne peut être publié que depuis un lot terminé ; celui-ci est "
            f"'{batch.status.value}'",
            code=CODE_BATCH_NOT_COMPLETED,
            en="A product can only be published from a completed batch; this one is "
               f"'{batch.status.value}'",
        )

    # Read at most one byte over the limit, so an oversized file is refused
    # without ever being held whole in memory.
    data = await lab_report.read(storage.MAX_PDF_BYTES + 1)
    try:
        storage.check_pdf(data, lab_report.content_type)
    except ValueError as exc:
        if str(exc) == "too_large":
            raise ApiError(
                status.HTTP_413_CONTENT_TOO_LARGE,
                f"Le PV de laboratoire ne doit pas dépasser {storage.MAX_PDF_BYTES // (1024 * 1024)} Mo",
                code=ErrorCode.FILE_TOO_LARGE,
                en=f"The lab report must not exceed {storage.MAX_PDF_BYTES // (1024 * 1024)} MB",
            ) from None
        raise ApiError(
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            "Le PV de laboratoire doit être un fichier PDF",
            code=ErrorCode.UNSUPPORTED_MEDIA_TYPE,
            en="The lab report must be a PDF file",
        ) from None

    slug = _new_passport_slug(batch.batch_code)
    object_name = storage.safe_object_name(lab_report.filename or "lab-report.pdf", "lab-report.pdf")
    if not object_name.lower().endswith(".pdf"):
        object_name += ".pdf"
    try:
        stored_key = storage.upload(
            storage.BUCKET_LAB_REPORTS, f"{slug}/{object_name}", data, "application/pdf"
        )
    except storage.StorageError as exc:
        raise ApiError(
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            f"Impossible d'enregistrer le PV de laboratoire : {exc}",
            code=ErrorCode.SERVER_ERROR,
            en=f"Could not save the lab report: {exc}",
        ) from exc

    product = FertilizerProduct(
        batch_id=batch.id,
        company_user_id=company.id,
        batch_code=batch.batch_code,
        passport_slug=slug,
        name=name.strip(),
        product_class=product_class,
        price_per_kg_dzd=price_per_kg_dzd,
        stock_kg=stock_kg,
        n_pct=n_pct,
        p_pct=p_pct,
        k_pct=k_pct,
        organic_matter_pct=organic_matter_pct,
        ph=ph,
        ec_ds_m=ec_ds_m,
        lab_name=lab_name.strip(),
        lab_report_path=stored_key,
        lab_verified=False,
    )
    db.add(product)
    db.commit()
    db.refresh(product)
    return product_out(product)


# --------------------------------------------------------------------------- #
# GET /products
# --------------------------------------------------------------------------- #
@router.get("/products", response_model=Page[ProductOut])
def list_products(
    params: PageParams = Depends(),
    product_class: ProductClass | None = Query(default=None, alias="class"),
    wilaya: str | None = Query(default=None, description="Producing company's wilaya"),
    crop: str | None = Query(default=None, description="Crop code from GET /crops"),
    max_price: float | None = Query(default=None, gt=0, description="Maximum DZD per kg"),
    current_user: User = Depends(require_role(UserRole.farmer, UserRole.company, UserRole.admin)),
    db: Session = Depends(get_db),
) -> Page:
    """Browse the catalog (RF-A2), most recent first.

    The `crop` filter applies the only agronomic rule that holds without
    sourced crop data: a product whose salinity is a risk for that crop is
    left out (IA-4). Ranking stays the advisor's job.
    """
    stmt = select(FertilizerProduct)
    if product_class is not None:
        stmt = stmt.where(FertilizerProduct.product_class == product_class)
    if max_price is not None:
        stmt = stmt.where(FertilizerProduct.price_per_kg_dzd <= max_price)
    if wilaya is not None:
        target = resolve_wilaya(db, wilaya)
        stmt = stmt.join(User, User.id == FertilizerProduct.company_user_id).where(
            User.wilaya_id == (target.id if target else None)
        )
    if crop is not None:
        rule = advisor.crop_rule(get_crop_or_422(db, crop).code)
        stmt = stmt.where(
            FertilizerProduct.ec_ds_m <= rule.salinity_threshold_ec_ds_m
        )

    page = paginate(db, stmt.order_by(FertilizerProduct.id.desc()), params)
    page.items = [product_out(product) for product in page.items]
    return page


@router.get("/products/{product_id}", response_model=ProductOut)
def get_product(
    product_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProductOut:
    """Product sheet: composition, laboratory status, passport link (RF-A5)."""
    product = db.get(FertilizerProduct, product_id)
    if product is None:
        raise ApiError(
            status.HTTP_404_NOT_FOUND, "Produit introuvable", code=ErrorCode.NOT_FOUND,
            en="Product not found",
        )
    return product_out(product)


@router.patch("/products/{product_id}", response_model=ProductOut)
def update_product(
    product_id: int,
    payload: ProductUpdateIn,
    company: User = Depends(require_role(UserRole.company)),
    db: Session = Depends(get_db),
) -> ProductOut:
    """The owning company updates price and stock (RF-E9)."""
    product = db.get(FertilizerProduct, product_id)
    if product is None:
        raise ApiError(
            status.HTTP_404_NOT_FOUND, "Produit introuvable", code=ErrorCode.NOT_FOUND,
            en="Product not found",
        )
    if product.company_user_id != company.id:
        raise ApiError(
            status.HTTP_403_FORBIDDEN,
            "Ce produit appartient à une autre entreprise",
            code=ErrorCode.FORBIDDEN,
            en="This product belongs to another company",
        )

    changes = payload.model_dump(exclude_unset=True, exclude_none=True)
    for field_name, value in changes.items():
        setattr(product, field_name, value)
    db.commit()
    db.refresh(product)
    return product_out(product)


# --------------------------------------------------------------------------- #
# PATCH /admin/products/{id}/verify-lab (SRS 10.9, RF-M2)
# --------------------------------------------------------------------------- #
@router.patch("/admin/products/{product_id}/verify-lab", response_model=ProductOut, tags=["admin"])
def verify_lab_report(
    product_id: int,
    payload: LabVerifyIn,
    admin: User = Depends(require_role(UserRole.admin)),
    db: Session = Depends(get_db),
) -> ProductOut:
    """An admin marks a laboratory report as verified, or takes it back.

    The verification is also what unlocks the fertilizer substitution of the
    impact reports behind this product: SRS 14 forbids claiming substituted
    nutrients without a verified composition, so those reports are recomputed
    here, in both directions - verifying fills the substitution in, taking the
    verification back removes it.
    """
    product = db.get(FertilizerProduct, product_id)
    if product is None:
        raise ApiError(
            status.HTTP_404_NOT_FOUND, "Produit introuvable", code=ErrorCode.NOT_FOUND,
            en="Product not found",
        )

    product.lab_verified = payload.verified
    product.lab_verified_at = dt.datetime.now(dt.timezone.utc) if payload.verified else None
    db.commit()

    from app.routers.offers import recompute_impacts_for_batch

    recompute_impacts_for_batch(db, product.batch_id)

    db.refresh(product)
    return product_out(product)
