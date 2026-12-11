/**
 * Orders received (RF-E9).
 *
 * Stock is taken at confirmation and given back on cancellation (rule 13.7),
 * so both actions are confirmed and say which way the stock moves. The total
 * displayed is the server's (rule 13.8).
 */

import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardList, PackageCheck, Truck, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Field, OrderBadge } from "@/components/dash/Badges";
import { Confirm } from "@/components/dash/Confirm";
import { DashLayout, Panel } from "@/components/dash/DashLayout";
import { Pager } from "@/components/dash/Pager";
import { EmptyState, LoadingRows, QueryState } from "@/components/dash/States";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api, errorMessage, PAGE_SIZE } from "@/lib/api";
import type { OrderOut, OrderStatus } from "@/lib/api-types";
import { formatDateTime, formatDZD, formatKg, formatPricePerKg } from "@/lib/format";
import { keys } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { company as t, fields, orderStatusLabels, ui } from "@/lib/texts";

const STATUSES: OrderStatus[] = ["placed", "confirmed", "delivered", "cancelled"];

export const Route = createFileRoute("/dashboard/company/orders")({
  head: () => pageHead(t.orders.title, t.orders.subtitle),
  component: CompanyOrders,
});

function CompanyOrders() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<OrderStatus | "all">("all");

  const params = { page, page_size: PAGE_SIZE, ...(status === "all" ? {} : { status }) };
  const query = useQuery({
    queryKey: keys.myOrders(params),
    queryFn: () => api.myOrders(params),
  });

  return (
    <DashLayout
      title={t.orders.title}
      subtitle={t.orders.subtitle}
      actions={
        <Select
          value={status}
          onValueChange={(value) => {
            setStatus(value as OrderStatus | "all");
            setPage(1);
          }}
        >
          <SelectTrigger className="h-11 w-48 rounded-full" aria-label={ui.allStatuses}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{ui.allStatuses}</SelectItem>
            {STATUSES.map((value) => (
              <SelectItem key={value} value={value}>
                {orderStatusLabels[value]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
    >
      <QueryState
        isPending={query.isPending}
        error={query.error}
        refetch={() => void query.refetch()}
        loading={<LoadingRows rows={4} />}
        isEmpty={(query.data?.items.length ?? 0) === 0}
        empty={
          <EmptyState
            icon={ClipboardList}
            title={t.orders.empty.title}
            text={t.orders.empty.text}
            action={{ label: t.orders.empty.cta, to: "/dashboard/company/products" }}
          />
        }
      >
        <Panel title={t.orders.title}>
          <ul className="space-y-3">
            {(query.data?.items ?? []).map((order) => (
              <li key={order.id}>
                <OrderRow order={order} />
              </li>
            ))}
          </ul>
        </Panel>
      </QueryState>

      {query.data && (
        <Pager
          page={query.data.page}
          pageSize={query.data.page_size}
          total={query.data.total}
          onChange={setPage}
          pending={query.isFetching}
        />
      )}
    </DashLayout>
  );
}

function OrderRow({ order }: { order: OrderOut }) {
  const queryClient = useQueryClient();

  const setStatus = useMutation({
    mutationFn: (status: OrderStatus) => api.setOrderStatus(order.id, status),
    onSuccess: () => {
      toast.success(t.orders.updated);
      void queryClient.invalidateQueries({ queryKey: keys.orders });
      void queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <div className="rounded-3xl border border-border bg-muted/40 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-base font-semibold">{order.product_name ?? "—"}</p>
          <p className="font-mono text-xs text-muted-foreground">{order.batch_code ?? "—"}</p>
        </div>
        <OrderBadge status={order.status} />
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label={fields.quantity}>{formatKg(order.quantity_kg)}</Field>
        <Field label={fields.unitPrice}>{formatPricePerKg(order.price_per_kg_dzd)}</Field>
        <Field label={fields.total}>{formatDZD(order.total_dzd)}</Field>
        <Field label={fields.date}>{formatDateTime(order.created_at)}</Field>
      </dl>

      <div className="mt-4 flex flex-wrap gap-2">
        {order.status === "placed" && (
          <>
            <Confirm
              title={t.orders.confirmTitle}
              text={t.orders.confirmText}
              confirmLabel={t.orders.confirm}
              pending={setStatus.isPending}
              onConfirm={() => setStatus.mutate("confirmed")}
            >
              <Button size="sm" className="min-h-11 rounded-full">
                <PackageCheck className="size-4" /> {t.orders.confirm}
              </Button>
            </Confirm>
            <Confirm
              title={t.orders.cancelTitle}
              text={t.orders.cancelText}
              confirmLabel={t.orders.cancel}
              destructive
              pending={setStatus.isPending}
              onConfirm={() => setStatus.mutate("cancelled")}
            >
              <Button size="sm" variant="outline" className="min-h-11 rounded-full">
                <X className="size-4" /> {t.orders.cancel}
              </Button>
            </Confirm>
          </>
        )}

        {order.status === "confirmed" && (
          <>
            <Confirm
              title={t.orders.deliverTitle}
              text={t.orders.deliverText}
              confirmLabel={t.orders.deliver}
              pending={setStatus.isPending}
              onConfirm={() => setStatus.mutate("delivered")}
            >
              <Button size="sm" className="min-h-11 rounded-full">
                <Truck className="size-4" /> {t.orders.deliver}
              </Button>
            </Confirm>
            <Confirm
              title={t.orders.cancelTitle}
              text={t.orders.cancelText}
              confirmLabel={t.orders.cancel}
              destructive
              pending={setStatus.isPending}
              onConfirm={() => setStatus.mutate("cancelled")}
            >
              <Button size="sm" variant="outline" className="min-h-11 rounded-full">
                <X className="size-4" /> {t.orders.cancel}
              </Button>
            </Confirm>
          </>
        )}
      </div>
    </div>
  );
}
