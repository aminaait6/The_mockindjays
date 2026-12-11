/**
 * Fertilizer advisor (RF-A3, SRS 10.10).
 *
 * Every card shows the reasons for in green, the reasons against in amber,
 * the flags, whether the composition is lab-verified, and the engine's
 * explanation. No application dose is ever shown (IA-4): the page repeats
 * that in a notice and the card footers send the reader to the label and to
 * an agronomist.
 */

import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { AlertTriangle, Check, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AiBadge, LabBadge, Notice, Pill, ScoreRing } from "@/components/dash/Badges";
import { DashLayout, Panel } from "@/components/dash/DashLayout";
import { OrderDialog } from "@/components/dash/OrderDialog";
import { EmptyState, LoadingCards } from "@/components/dash/States";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api, ApiError, errorMessage } from "@/lib/api";
import type { AdviceOut, CropStage, Irrigation } from "@/lib/api-types";
import { formatKg, formatPricePerKg } from "@/lib/format";
import { keys, useCrops, useWilayas } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import {
  buyer as t,
  irrigationLabels,
  notices,
  productClassLabels,
  stageLabels,
  ui,
} from "@/lib/texts";

const STAGES: CropStage[] = ["planting", "vegetative", "flowering", "fruiting", "post_harvest"];
const IRRIGATIONS: Irrigation[] = ["drip", "sprinkler", "flood", "rainfed"];

export const Route = createFileRoute("/dashboard/farmer/advisor")({
  head: () => pageHead(t.advisor.title, t.advisor.subtitle),
  component: Advisor,
});

function Advisor() {
  const crops = useCrops();
  const wilayas = useWilayas();
  const soil = useQuery({ queryKey: keys.soil(), queryFn: () => api.soil(), retry: false });
  const soilMissing = soil.error instanceof ApiError && soil.error.status === 404;

  const [crop, setCrop] = useState("");
  const [wilaya, setWilaya] = useState("");
  const [stage, setStage] = useState<CropStage | "">("");
  const [irrigation, setIrrigation] = useState<Irrigation | "">("");
  const [advice, setAdvice] = useState<AdviceOut[] | null>(null);

  const ask = useMutation({
    mutationFn: () =>
      api.adviseFertilizer({
        crop_code: crop,
        ...(wilaya ? { wilaya } : {}),
        ...(stage ? { stage } : {}),
        ...(irrigation ? { irrigation } : {}),
      }),
    onSuccess: setAdvice,
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <DashLayout title={t.advisor.title} subtitle={t.advisor.subtitle}>
      <div className="grid gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            ask.mutate();
          }}
        >
          <Panel title={t.advisor.title} action={<AiBadge />}>
            <div className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="crop">{t.advisor.crop}</Label>
                <Select value={crop} onValueChange={setCrop}>
                  <SelectTrigger id="crop" className="h-12 rounded-full px-5">
                    <SelectValue placeholder={t.advisor.cropPlaceholder} />
                  </SelectTrigger>
                  <SelectContent>
                    {(crops.data ?? []).map((item) => (
                      <SelectItem key={item.code} value={item.code}>
                        {item.name_fr}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="wilaya">
                  {t.advisor.wilaya} <span className="text-muted-foreground">{ui.optional}</span>
                </Label>
                <Select value={wilaya} onValueChange={setWilaya}>
                  <SelectTrigger id="wilaya" className="h-12 rounded-full px-5">
                    <SelectValue placeholder={ui.allWilayas} />
                  </SelectTrigger>
                  <SelectContent>
                    {(wilayas.data ?? []).map((item) => (
                      <SelectItem key={item.code} value={item.name}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="stage">
                  {t.advisor.stage} <span className="text-muted-foreground">{ui.optional}</span>
                </Label>
                <Select value={stage} onValueChange={(value) => setStage(value as CropStage)}>
                  <SelectTrigger id="stage" className="h-12 rounded-full px-5">
                    <SelectValue placeholder={ui.optional} />
                  </SelectTrigger>
                  <SelectContent>
                    {STAGES.map((value) => (
                      <SelectItem key={value} value={value}>
                        {stageLabels[value]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="irrigation">
                  {t.advisor.irrigation}{" "}
                  <span className="text-muted-foreground">{ui.optional}</span>
                </Label>
                <Select
                  value={irrigation}
                  onValueChange={(value) => setIrrigation(value as Irrigation)}
                >
                  <SelectTrigger id="irrigation" className="h-12 rounded-full px-5">
                    <SelectValue placeholder={ui.optional} />
                  </SelectTrigger>
                  <SelectContent>
                    {IRRIGATIONS.map((value) => (
                      <SelectItem key={value} value={value}>
                        {irrigationLabels[value]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {soilMissing ? (
                <Notice tone="warning">
                  {t.advisor.soilMissing}{" "}
                  <Link to="/dashboard/farmer/soil" className="underline">
                    {t.advisor.soilLink}
                  </Link>
                </Notice>
              ) : (
                <Pill tone="positive">{t.advisor.useMySoil}</Pill>
              )}

              <Button
                type="submit"
                className="h-12 w-full rounded-full"
                disabled={!crop || ask.isPending}
              >
                <Sparkles className="size-4" />
                {ask.isPending ? t.advisor.pending : t.advisor.submit}
              </Button>

              <Notice tone="info">{notices.noDose}</Notice>
            </div>
          </Panel>
        </form>

        <div>
          {ask.isPending && <LoadingCards count={3} className="xl:grid-cols-2" />}

          {!ask.isPending && advice != null && advice.length === 0 && (
            <EmptyState
              icon={Sparkles}
              title={t.advisor.empty.title}
              text={t.advisor.empty.text}
              action={{ label: t.advisor.empty.cta, to: "/dashboard/farmer/catalog" }}
            />
          )}

          {!ask.isPending && advice == null && (
            <EmptyState icon={Sparkles} title={t.advisor.title} text={t.advisor.subtitle} />
          )}

          {!ask.isPending && advice != null && advice.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Pill tone="info">{ui.results(advice.length)}</Pill>
                <AiBadge />
              </div>
              {advice.map((item, index) => (
                <AdviceCard key={item.product_id} advice={item} rank={index + 1} />
              ))}
            </div>
          )}
        </div>
      </div>
    </DashLayout>
  );
}

function AdviceCard({ advice, rank }: { advice: AdviceOut; rank: number }) {
  const product = useQuery({
    queryKey: keys.product(advice.product_id),
    queryFn: () => api.getProduct(advice.product_id),
  });

  return (
    <article className="rounded-3xl border border-border bg-card p-5 shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Pill tone="neutral">
              {rank}. {productClassLabels[advice.role]}
            </Pill>
            <LabBadge verified={advice.lab_verified} />
          </div>
          <h3 className="mt-2 font-display text-lg font-semibold">{advice.name}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {formatPricePerKg(advice.price_per_kg_dzd)}
            {advice.wilaya && ` · ${advice.wilaya}`}
          </p>
        </div>
        <ScoreRing score={advice.score} />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {advice.reasons_for.length > 0 && (
          <div className="rounded-2xl bg-secondary/10 p-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-moss">
              {t.advisor.reasonsFor}
            </h4>
            <ul className="mt-2 space-y-1.5 text-sm">
              {advice.reasons_for.map((reason) => (
                <li key={reason} className="flex gap-2">
                  <Check className="mt-0.5 size-4 shrink-0 text-secondary" />
                  {reason}
                </li>
              ))}
            </ul>
          </div>
        )}

        {advice.reasons_against.length > 0 && (
          <div className="rounded-2xl bg-flax/40 p-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-golden">
              {t.advisor.reasonsAgainst}
            </h4>
            <ul className="mt-2 space-y-1.5 text-sm">
              {advice.reasons_against.map((reason) => (
                <li key={reason} className="flex gap-2">
                  <X className="mt-0.5 size-4 shrink-0 text-golden" />
                  {reason}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {advice.flags.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <AlertTriangle className="size-4 text-golden" />
          <span className="text-xs uppercase tracking-wider text-muted-foreground">
            {t.advisor.flags}
          </span>
          {advice.flags.map((flag) => (
            <Pill key={flag} tone="warning">
              {flag}
            </Pill>
          ))}
        </div>
      )}

      <p className="mt-4 rounded-2xl bg-muted p-3 text-sm">{advice.explanation}</p>

      <div className="mt-3">
        <Notice tone="info">{advice.disclaimer}</Notice>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {product.data && (
          <OrderDialog
            productId={product.data.id}
            name={product.data.name}
            pricePerKg={product.data.price_per_kg_dzd}
            stockKg={product.data.stock_kg}
          />
        )}
        <Button variant="outline" className="min-h-11 rounded-full" asChild>
          <Link
            to="/dashboard/farmer/products/$productId"
            params={{ productId: String(advice.product_id) }}
          >
            {t.advisor.details}
          </Link>
        </Button>
        {product.data && (
          <span className="self-center text-xs text-muted-foreground">
            {t.catalog.stock} : {formatKg(product.data.stock_kg)}
          </span>
        )}
      </div>
    </article>
  );
}
