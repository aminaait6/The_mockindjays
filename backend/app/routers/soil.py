"""Soil profile and fertilization advisor — SRS v2.0 section 10.7.

This router carries no prefix: it serves `/soil` and `/ai/advise-fertilizer`.

The ranking is computed by app/ai/advisor.py, which is deterministic and
explainable. The LLM only rewords facts that module already produced, at
temperature 0, and a template is used whenever it is unavailable or its answer
is rejected (CA-3). No application dose is ever returned (IA-4).
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai import advisor
from app.core.deps import RequestLang, require_role
from app.core.enums import UserRole
from app.core.errors import ApiError, ErrorCode
from app.core.i18n import DEFAULT_LANG, t
from app.db.session import get_db
from app.models.core import User
from app.models.market import FertilizerProduct, SoilProfile
from app.schemas.market import AdviceOut, AdviseIn, SoilIn, SoilOut
from app.services.reference import get_crop_or_422, resolve_wilaya

router = APIRouter(tags=["advisor"])

#: How many recommendations get an LLM rewrite; the rest keep the template.
#: Bounds the latency of one request (SRS 7: AI calls capped at 10 s each).
LLM_REWRITE_TOP_N = 3


def _soil_out(profile: SoilProfile, db: Session) -> SoilOut:
    from app.models.core import Wilaya

    wilaya = db.get(Wilaya, profile.wilaya_id) if profile.wilaya_id else None
    return SoilOut(
        wilaya=wilaya.name_fr if wilaya else None,
        ph=profile.ph,
        ec_ds_m=profile.ec_ds_m,
        organic_matter_pct=profile.organic_matter_pct,
        texture=profile.texture,
        from_lab_test=profile.from_lab_test,
        updated_at=profile.updated_at,
    )


@router.put("/soil", response_model=SoilOut)
def put_soil(
    payload: SoilIn,
    buyer: User = Depends(require_role(UserRole.farmer)),
    db: Session = Depends(get_db),
) -> SoilOut:
    """Save the buyer's soil values (RF-A1). Unknown values stay empty."""
    wilaya = resolve_wilaya(db, payload.wilaya)
    profile = db.execute(
        select(SoilProfile).where(SoilProfile.user_id == buyer.id)
    ).scalar_one_or_none()
    if profile is None:
        profile = SoilProfile(user_id=buyer.id)
        db.add(profile)

    profile.wilaya_id = wilaya.id if wilaya else None
    profile.ph = payload.ph
    profile.ec_ds_m = payload.ec_ds_m
    profile.organic_matter_pct = payload.organic_matter_pct
    profile.texture = payload.texture.strip() if payload.texture else None
    profile.from_lab_test = payload.from_lab_test

    db.commit()
    db.refresh(profile)
    return _soil_out(profile, db)


@router.get("/soil", response_model=SoilOut)
def get_soil(
    buyer: User = Depends(require_role(UserRole.farmer)),
    db: Session = Depends(get_db),
) -> SoilOut:
    """The buyer's saved soil profile, or 404 when none was entered."""
    profile = db.execute(
        select(SoilProfile).where(SoilProfile.user_id == buyer.id)
    ).scalar_one_or_none()
    if profile is None:
        raise ApiError(
            status.HTTP_404_NOT_FOUND, "Aucun profil de sol enregistré pour le moment", code=ErrorCode.NOT_FOUND,
            en="No soil profile saved yet",
        )
    return _soil_out(profile, db)


@router.post("/ai/advise-fertilizer", response_model=list[AdviceOut])
def advise_fertilizer(
    payload: AdviseIn,
    buyer: User = Depends(require_role(UserRole.farmer)),
    db: Session = Depends(get_db),
    lang: RequestLang = DEFAULT_LANG,
) -> list[AdviceOut]:
    """Rank the catalog for one crop and soil, with reasons for and against.

    A product whose laboratory report is not verified can never rank first
    (IA-4, CA-8). Price and local origin only break ties between products of
    comparable relevance (business rule 13.9).
    """
    crop = get_crop_or_422(db, payload.crop_code)
    rule = advisor.crop_rule(crop.code)

    soil = _soil_values(payload, buyer, db)
    buyer_wilaya = _buyer_wilaya(payload, buyer, db)

    products = list(
        db.execute(
            select(FertilizerProduct)
            .where(FertilizerProduct.stock_kg > 0)
            .order_by(FertilizerProduct.id)
        ).scalars()
    )
    facts = [
        advisor.ProductFacts(
            product_id=product.id,
            name=product.name,
            product_class=product.product_class.value,
            price_per_kg_dzd=product.price_per_kg_dzd,
            stock_kg=product.stock_kg,
            n_pct=product.n_pct,
            p_pct=product.p_pct,
            k_pct=product.k_pct,
            organic_matter_pct=product.organic_matter_pct,
            ph=product.ph,
            ec_ds_m=product.ec_ds_m,
            lab_verified=product.lab_verified,
            wilaya=(
                product.company_user.wilaya.name_fr
                if product.company_user is not None and product.company_user.wilaya is not None
                else None
            ),
        )
        for product in products
    ]

    ranked = advisor.rank_products(
        facts, rule, soil=soil, buyer_wilaya=buyer_wilaya, lang=lang
    )

    out: list[AdviceOut] = []
    for position, advice in enumerate(ranked):
        explanation = (
            advisor.reword(advice, crop.code, lang)
            if position < LLM_REWRITE_TOP_N
            else advisor.template_explanation(advice, lang)
        )
        out.append(
            AdviceOut(
                product_id=advice.product.product_id,
                score=advice.score,
                role=advice.product.product_class,
                name=advice.product.name,
                price_per_kg_dzd=advice.product.price_per_kg_dzd,
                wilaya=advice.product.wilaya,
                lab_verified=advice.product.lab_verified,
                reasons_for=advice.reasons_for,
                reasons_against=advice.reasons_against,
                flags=advice.flags,
                explanation=explanation,
                disclaimer=t(lang, "advisor.disclaimer"),
            )
        )
    return out


def _soil_values(payload: AdviseIn, buyer: User, db: Session) -> advisor.SoilValues:
    """Soil from the request, else the saved profile, else unknown."""
    if payload.soil is not None:
        return advisor.SoilValues(
            ph=payload.soil.ph,
            ec_ds_m=payload.soil.ec_ds_m,
            organic_matter_pct=payload.soil.organic_matter_pct,
            texture=payload.soil.texture,
            from_lab_test=payload.soil.from_lab_test,
        )
    profile = db.execute(
        select(SoilProfile).where(SoilProfile.user_id == buyer.id)
    ).scalar_one_or_none()
    if profile is None:
        return advisor.SoilValues()
    return advisor.SoilValues(
        ph=profile.ph,
        ec_ds_m=profile.ec_ds_m,
        organic_matter_pct=profile.organic_matter_pct,
        texture=profile.texture,
        from_lab_test=profile.from_lab_test,
    )


def _buyer_wilaya(payload: AdviseIn, buyer: User, db: Session) -> str | None:
    """Wilaya used for the local-origin tie-break only (business rule 13.9)."""
    if payload.wilaya:
        wilaya = resolve_wilaya(db, payload.wilaya)
        return wilaya.name_fr if wilaya else None
    return buyer.wilaya.name_fr if buyer.wilaya is not None else None
