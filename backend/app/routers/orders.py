"""Order endpoints — SRS v2.0 section 10.7 (`/orders`).

Business rules enforced here:
    13.7  an order never exceeds available stock; stock is decremented at
          confirmation and restored on cancellation
    13.8  the total is always recomputed server-side
"""

from __future__ import annotations

import datetime as dt

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_role
from app.core.enums import ORDER_TRANSITIONS, OrderStatus, UserRole
from app.core.errors import ApiError, ErrorCode
from app.core.pagination import Page, PageParams, paginate
from app.db.session import get_db
from app.models.core import User
from app.models.market import FertilizerOrder, FertilizerProduct
from app.schemas.market import OrderCreateIn, OrderOut, OrderStatusIn

router = APIRouter(prefix="/orders", tags=["orders"])

CODE_INSUFFICIENT_STOCK = "INSUFFICIENT_STOCK"
CODE_INVALID_TRANSITION = "INVALID_ORDER_TRANSITION"
CODE_ALREADY_CONFIRMED = "ORDER_ALREADY_CONFIRMED"


def order_out(order: FertilizerOrder) -> OrderOut:
    product = order.product
    return OrderOut(
        id=order.id,
        product_id=order.product_id,
        product_name=product.name if product else None,
        batch_code=product.batch_code if product else None,
        quantity_kg=order.quantity_kg,
        price_per_kg_dzd=order.price_per_kg_dzd,
        total_dzd=order.total_dzd,
        status=order.status,
        created_at=order.created_at,
        confirmed_at=order.confirmed_at,
        delivered_at=order.delivered_at,
        cancelled_at=order.cancelled_at,
    )


def _order_or_404(db: Session, order_id: int) -> FertilizerOrder:
    order = db.get(FertilizerOrder, order_id)
    if order is None:
        raise ApiError(
            status.HTTP_404_NOT_FOUND, "Commande introuvable", code=ErrorCode.NOT_FOUND,
            en="Order not found",
        )
    return order


def _release_stock(order: FertilizerOrder) -> None:
    """Give the quantity back, once, when a committed order is cancelled."""
    if order.stock_committed and order.product is not None:
        order.product.stock_kg = round(order.product.stock_kg + order.quantity_kg, 3)
        order.stock_committed = False


@router.post("", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
def place_order(
    payload: OrderCreateIn,
    buyer: User = Depends(require_role(UserRole.farmer)),
    db: Session = Depends(get_db),
) -> OrderOut:
    """Place an order (RF-A6). The total is computed here, never trusted."""
    product = db.get(FertilizerProduct, payload.product_id)
    if product is None:
        raise ApiError(
            status.HTTP_404_NOT_FOUND, "Produit introuvable", code=ErrorCode.NOT_FOUND,
            en="Product not found",
        )

    if payload.quantity_kg > product.stock_kg:
        raise ApiError(
            status.HTTP_409_CONFLICT,
            f"Seuls {product.stock_kg:g} kg sont disponibles pour ce produit ; "
            f"vous en demandez {payload.quantity_kg:g} kg",
            code=CODE_INSUFFICIENT_STOCK,
            en=f"Only {product.stock_kg:g} kg are available for this product; "
               f"you are asking for {payload.quantity_kg:g} kg",
        )

    order = FertilizerOrder(
        buyer_user_id=buyer.id,
        product_id=product.id,
        quantity_kg=payload.quantity_kg,
        # Business rule 13.8: the price comes from the product, the total from
        # the server. Nothing the client sends is used here.
        price_per_kg_dzd=product.price_per_kg_dzd,
        total_dzd=round(payload.quantity_kg * product.price_per_kg_dzd, 2),
        status=OrderStatus.placed,
        stock_committed=False,
    )
    db.add(order)
    db.commit()
    db.refresh(order)
    return order_out(order)


@router.get("/mine", response_model=Page[OrderOut])
def my_orders(
    params: PageParams = Depends(),
    order_status: OrderStatus | None = Query(default=None, alias="status"),
    current_user: User = Depends(require_role(UserRole.farmer, UserRole.company)),
    db: Session = Depends(get_db),
) -> Page:
    """A buyer's placed orders, or a company's received ones (SRS 10.7)."""
    stmt = select(FertilizerOrder)
    if current_user.role is UserRole.farmer:
        stmt = stmt.where(FertilizerOrder.buyer_user_id == current_user.id)
    else:
        stmt = stmt.join(
            FertilizerProduct, FertilizerProduct.id == FertilizerOrder.product_id
        ).where(FertilizerProduct.company_user_id == current_user.id)
    if order_status is not None:
        stmt = stmt.where(FertilizerOrder.status == order_status)

    page = paginate(db, stmt.order_by(FertilizerOrder.id.desc()), params)
    page.items = [order_out(order) for order in page.items]
    return page


@router.get("/{order_id}", response_model=OrderOut)
def get_order(
    order_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OrderOut:
    """One order, for the buyer, the selling company or an admin."""
    order = _order_or_404(db, order_id)
    is_buyer = order.buyer_user_id == current_user.id
    is_seller = order.product is not None and order.product.company_user_id == current_user.id
    if not (is_buyer or is_seller or current_user.role is UserRole.admin):
        raise ApiError(
            status.HTTP_403_FORBIDDEN, "Cette commande n'est pas la vôtre", code=ErrorCode.FORBIDDEN,
            en="This order is not yours",
        )
    return order_out(order)


@router.patch("/{order_id}/status", response_model=OrderOut)
def set_order_status(
    order_id: int,
    payload: OrderStatusIn,
    company: User = Depends(require_role(UserRole.company)),
    db: Session = Depends(get_db),
) -> OrderOut:
    """The selling company confirms, delivers or cancels an order (RF-E9).

    Stock moves here and nowhere else: decremented at confirmation, restored
    on cancellation (business rule 13.7).
    """
    order = _order_or_404(db, order_id)
    if order.product is None or order.product.company_user_id != company.id:
        raise ApiError(
            status.HTTP_403_FORBIDDEN,
            "Cette commande porte sur le produit d'une autre entreprise",
            code=ErrorCode.FORBIDDEN,
            en="This order is for another company's product",
        )

    allowed = ORDER_TRANSITIONS[order.status]
    if payload.status not in allowed:
        allowed_text = ", ".join(sorted(s.value for s in allowed)) or "aucun (état final)"
        raise ApiError(
            status.HTTP_409_CONFLICT,
            f"Une commande au statut '{order.status.value}' ne peut passer qu'a : {allowed_text}",
            code=CODE_INVALID_TRANSITION,
            en=f"An order with status '{order.status.value}' can only move to: {allowed_text}",
        )

    now = dt.datetime.now(dt.timezone.utc)
    if payload.status is OrderStatus.confirmed:
        # Re-check: another order may have taken the stock since this one was placed.
        if order.quantity_kg > order.product.stock_kg:
            raise ApiError(
                status.HTTP_409_CONFLICT,
                f"Il ne reste que {order.product.stock_kg:g} kg en stock ; cette commande "
                f"porte sur {order.quantity_kg:g} kg",
                code=CODE_INSUFFICIENT_STOCK,
                en=f"Only {order.product.stock_kg:g} kg are left in stock; this order is for "
                   f"{order.quantity_kg:g} kg",
            )
        order.product.stock_kg = round(order.product.stock_kg - order.quantity_kg, 3)
        order.stock_committed = True
        order.confirmed_at = now
    elif payload.status is OrderStatus.delivered:
        order.delivered_at = now
    elif payload.status is OrderStatus.cancelled:
        _release_stock(order)
        order.cancelled_at = now

    order.status = payload.status
    db.commit()
    db.refresh(order)
    return order_out(order)


@router.patch("/{order_id}/cancel", response_model=OrderOut)
def cancel_order(
    order_id: int,
    buyer: User = Depends(require_role(UserRole.farmer)),
    db: Session = Depends(get_db),
) -> OrderOut:
    """The buyer cancels their own order, only before it is confirmed."""
    order = _order_or_404(db, order_id)
    if order.buyer_user_id != buyer.id:
        raise ApiError(
            status.HTTP_403_FORBIDDEN, "Cette commande n'est pas la vôtre", code=ErrorCode.FORBIDDEN,
            en="This order is not yours",
        )
    if order.status is not OrderStatus.placed:
        raise ApiError(
            status.HTTP_409_CONFLICT,
            f"Une commande déjà '{order.status.value}' ne peut plus être annulée par l'acheteur",
            code=CODE_ALREADY_CONFIRMED,
            en=f"An order already '{order.status.value}' can no longer be cancelled by the buyer",
        )

    _release_stock(order)
    order.status = OrderStatus.cancelled
    order.cancelled_at = dt.datetime.now(dt.timezone.utc)
    db.commit()
    db.refresh(order)
    return order_out(order)
