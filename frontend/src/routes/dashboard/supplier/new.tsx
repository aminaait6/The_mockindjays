/**
 * Publishing a listing, in three steps (RF-F1, RF-F2, RF-F7).
 *
 * Photo -> POST /ai/classify-waste -> an editable form -> POST /waste.
 *
 * The AI step never blocks: `classify-waste` answers 200 even when the model
 * is unreachable, with `needs_verification` true and a disclaimer, and the
 * farmer can skip the photo entirely. Whatever the AI said, the category in
 * step 3 is a field the farmer owns — the suggestion is only a default.
 */

import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  Check,
  Crosshair,
  ImageUp,
  Loader2,
  Sparkles,
} from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { AiBadge, Field, Notice, Pill } from "@/components/dash/Badges";
import { DashLayout, Panel } from "@/components/dash/DashLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage } from "@/lib/api";
import type { AiResultOut, DisposalMethod } from "@/lib/api-types";
import { useAuth } from "@/lib/auth";
import { formatDZD, formatPct, todayIso } from "@/lib/format";
import { useCategories, useWilayas } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { disposalHelp, disposalLabels, notices, supplier as t, ui } from "@/lib/texts";
import { cn } from "@/lib/utils";

/** SRS 7: images are capped at 5 MB, JPEG / PNG / WebP only. */
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const DISPOSAL_METHODS: DisposalMethod[] = ["burned", "dumped", "spread", "other", "unknown"];

export const Route = createFileRoute("/dashboard/supplier/new")({
  head: () => pageHead(t.create.title, t.create.subtitle),
  component: NewListing,
});

function NewListing() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const categories = useCategories();
  const wilayas = useWilayas();
  const fileInput = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [ai, setAi] = useState<AiResultOut | null>(null);

  const [categoryId, setCategoryId] = useState<string>("");
  const [quantity, setQuantity] = useState("");
  const [price, setPrice] = useState("");
  const [wilaya, setWilaya] = useState(user?.wilaya ?? "");
  const [position, setPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [availableFrom, setAvailableFrom] = useState(todayIso());
  const [description, setDescription] = useState("");
  const [disposal, setDisposal] = useState<DisposalMethod>("burned");

  const classify = useMutation({
    mutationFn: (file: File) => api.classifyWaste(file),
    onSuccess: (result) => {
      setAi(result);
      // Pre-select the suggested category when the platform knows the code.
      const match = categories.data?.find((item) => item.code === result.category_code);
      if (match) setCategoryId(String(match.id));
      setStep(2);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const publish = useMutation({
    mutationFn: () =>
      api.publishListing({
        category_id: Number(categoryId),
        quantity_kg: Number(quantity),
        price_per_kg_dzd: Number(price),
        disposal_method: disposal,
        wilaya: wilaya || null,
        lat: position?.lat ?? null,
        lng: position?.lng ?? null,
        available_from: availableFrom || null,
        description: description.trim() || null,
        image,
        ai_result: ai,
      }),
    onSuccess: () => {
      toast.success(t.create.step3.success);
      void navigate({ to: "/dashboard/supplier/listings" });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  function pickFile(file: File | undefined) {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) {
      toast.error(t.create.step1.badType);
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error(t.create.step1.tooLarge);
      return;
    }
    setImage(file);
    setPreview(URL.createObjectURL(file));
    classify.mutate(file);
  }

  function useMyPosition() {
    if (!navigator.geolocation) {
      toast.error(t.create.step3.geolocationFailed);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (found) => setPosition({ lat: found.coords.latitude, lng: found.coords.longitude }),
      () => toast.error(t.create.step3.geolocationFailed),
    );
  }

  const total = Number(quantity) * Number(price);
  const canPublish =
    Boolean(categoryId) && Number(quantity) > 0 && price !== "" && Number(price) >= 0;

  return (
    <DashLayout title={t.create.title} subtitle={t.create.subtitle}>
      <Stepper step={step} onStep={setStep} aiDone={ai !== null || image !== null} />

      {step === 1 && (
        <Panel title={t.create.step1.title} description={t.create.step1.text} className="mt-6">
          <label
            className={cn(
              "flex aspect-[4/3] max-h-80 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-3xl border-2 border-dashed border-secondary/50 bg-muted text-center transition-colors hover:bg-accent/30",
              classify.isPending && "pointer-events-none opacity-70",
            )}
          >
            {preview ? (
              <img src={preview} alt="" className="size-full object-cover" />
            ) : (
              <>
                <Camera className="size-12 text-secondary" />
                <span className="mt-3 px-6 font-medium">{t.create.step1.pick}</span>
                <span className="mt-1 text-xs text-muted-foreground">
                  {t.create.step1.pickHint}
                </span>
              </>
            )}
            <input
              ref={fileInput}
              type="file"
              accept={IMAGE_TYPES.join(",")}
              capture="environment"
              className="sr-only"
              onChange={(event) => pickFile(event.target.files?.[0])}
            />
          </label>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            {classify.isPending && (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> {t.create.step1.analysing}
              </p>
            )}
            {preview && !classify.isPending && (
              <Button
                variant="outline"
                className="rounded-full"
                onClick={() => fileInput.current?.click()}
              >
                <ImageUp className="size-4" /> {t.create.step1.change}
              </Button>
            )}
            {!classify.isPending && (
              <Button
                variant="ghost"
                className="rounded-full"
                onClick={() => {
                  setAi(null);
                  setStep(3);
                }}
              >
                {t.create.step1.skip} <ArrowRight className="size-4" />
              </Button>
            )}
          </div>
        </Panel>
      )}

      {step === 2 && (
        <Panel title={t.create.step2.title} action={<AiBadge />} className="mt-6">
          {ai ? <AiCard ai={ai} categoryName={categoryName(categories.data, ai)} /> : null}
          <div className="mt-6 flex flex-wrap gap-2">
            <Button className="rounded-full" onClick={() => setStep(3)}>
              <Check className="size-4" /> {t.create.step2.accept}
            </Button>
            <Button
              variant="outline"
              className="rounded-full"
              onClick={() => {
                setCategoryId("");
                setStep(3);
              }}
            >
              {t.create.step2.ignore}
            </Button>
          </div>
        </Panel>
      )}

      {step === 3 && (
        <form
          className="mt-6 space-y-6"
          onSubmit={(event) => {
            event.preventDefault();
            publish.mutate();
          }}
        >
          <Panel title={t.create.step3.title}>
            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="category">{t.create.step3.category}</Label>
                <Select value={categoryId} onValueChange={setCategoryId}>
                  <SelectTrigger id="category" className="h-12 rounded-full px-5">
                    <SelectValue placeholder={ui.allCategories} />
                  </SelectTrigger>
                  <SelectContent>
                    {(categories.data ?? []).map((category) => (
                      <SelectItem key={category.id} value={String(category.id)}>
                        {category.name_fr}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {ai?.category_code && (
                  <p className="px-1 text-xs text-muted-foreground">
                    {t.create.step3.categoryHint}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="quantity">{t.create.step3.quantity}</Label>
                <Input
                  id="quantity"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  required
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  className="h-12 rounded-full px-5"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="price">{t.create.step3.price}</Label>
                <Input
                  id="price"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.5"
                  required
                  value={price}
                  onChange={(event) => setPrice(event.target.value)}
                  className="h-12 rounded-full px-5"
                />
              </div>

              {total > 0 && (
                <div className="md:col-span-2">
                  <Pill tone="info">
                    {t.create.step3.total} : {formatDZD(total)}
                  </Pill>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="wilaya">{t.create.step3.wilaya}</Label>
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
                <Label htmlFor="available_from">{t.create.step3.availableFrom}</Label>
                <Input
                  id="available_from"
                  type="date"
                  value={availableFrom}
                  onChange={(event) => setAvailableFrom(event.target.value)}
                  className="h-12 rounded-full px-5"
                />
              </div>

              <div className="space-y-2 md:col-span-2">
                <Label>{t.create.step3.position}</Label>
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-full"
                    onClick={useMyPosition}
                  >
                    <Crosshair className="size-4" /> {t.create.step3.useMyPosition}
                  </Button>
                  {position && (
                    <Pill tone="positive">
                      {t.create.step3.positionSet(position.lat, position.lng)}
                    </Pill>
                  )}
                </div>
                <p className="px-1 text-xs text-muted-foreground">{t.create.step3.positionHint}</p>
              </div>

              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="description">
                  {t.create.step3.description}{" "}
                  <span className="text-xs font-normal text-muted-foreground">({ui.optional})</span>
                </Label>
                <Textarea
                  id="description"
                  rows={3}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder={t.create.step3.descriptionHint}
                  className="rounded-2xl"
                />
              </div>
            </div>
          </Panel>

          <Panel title={t.create.step3.disposal} description={t.create.step3.disposalHint}>
            <div className="grid gap-2 sm:grid-cols-2">
              {DISPOSAL_METHODS.map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setDisposal(method)}
                  className={cn(
                    "flex min-h-14 items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition",
                    disposal === method
                      ? "border-primary bg-accent/40"
                      : "border-border hover:border-secondary",
                  )}
                >
                  <span className="min-w-0">
                    <span className="block font-medium">{disposalLabels[method]}</span>
                    <span className="block text-xs text-muted-foreground">
                      {disposalHelp[method]}
                    </span>
                  </span>
                  {disposal === method && <Check className="size-5 shrink-0 text-secondary" />}
                </button>
              ))}
            </div>
          </Panel>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="outline"
              className="h-12 rounded-full"
              onClick={() => setStep(ai ? 2 : 1)}
            >
              {ui.previous}
            </Button>
            <Button
              type="submit"
              className="h-12 flex-1 rounded-full sm:flex-none sm:px-10"
              disabled={publish.isPending || !canPublish}
            >
              {publish.isPending ? t.create.step3.pending : t.create.step3.submit}
            </Button>
          </div>
        </form>
      )}
    </DashLayout>
  );
}

function categoryName(
  categories: { id: number; code: string; name_fr: string }[] | undefined,
  ai: AiResultOut,
) {
  if (!ai.category_code) return null;
  return categories?.find((item) => item.code === ai.category_code)?.name_fr ?? ai.category_code;
}

/** The AI suggestion card: what it saw, how sure it is, and the warning. */
function AiCard({ ai, categoryName }: { ai: AiResultOut; categoryName: string | null }) {
  const unavailable = Boolean(ai.unavailable_reason) || !ai.category_code;

  return (
    <div className="space-y-4">
      {unavailable ? (
        <Notice tone="warning" title={t.create.step2.unavailable}>
          <p>{t.create.step2.unavailableText}</p>
          {ai.unavailable_reason && (
            <p className="mt-1 text-xs text-muted-foreground">{ai.unavailable_reason}</p>
          )}
        </Notice>
      ) : (
        <div className="rounded-2xl bg-accent/40 p-4">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-golden">
            <Sparkles className="size-3.5" />
            {t.create.step2.category}
          </p>
          <p className="mt-1 font-display text-2xl font-semibold text-primary">{categoryName}</p>
          {ai.visible_condition && (
            <p className="text-sm text-muted-foreground">{ai.visible_condition}</p>
          )}
        </div>
      )}

      <div>
        <div className="mb-1 flex justify-between text-sm">
          <span>{t.create.step2.confidence}</span>
          <span className="font-semibold tabular-nums">{formatPct(ai.confidence * 100, 0)}</span>
        </div>
        <Progress value={Math.round(ai.confidence * 100)} />
      </div>

      <dl className="grid gap-4 sm:grid-cols-2">
        <Field label={t.create.step2.contamination}>
          {ai.contamination_visible ? (
            <Pill tone="danger">
              <AlertTriangle className="size-3" /> {ui.confirm}
            </Pill>
          ) : (
            <Pill tone="neutral">{ui.none}</Pill>
          )}
        </Field>
        {ai.needs_verification && (
          <Field label={notices.ai}>
            <Pill tone="warning">{notices.labRequired}</Pill>
          </Field>
        )}
      </dl>

      {ai.suggested_pathways.length > 0 && (
        <div>
          <p className="text-sm font-semibold">{t.create.step2.pathways}</p>
          <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
            {ai.suggested_pathways.map((pathway) => (
              <li key={pathway}>• {pathway}</li>
            ))}
          </ul>
        </div>
      )}

      <Notice tone="warning" title={notices.ai}>
        <p>{ai.disclaimer || notices.aiLong}</p>
      </Notice>
    </div>
  );
}

function Stepper({
  step,
  onStep,
  aiDone,
}: {
  step: 1 | 2 | 3;
  onStep: (step: 1 | 2 | 3) => void;
  aiDone: boolean;
}) {
  return (
    <ol className="flex gap-2">
      {t.create.steps.map((label, index) => {
        const value = (index + 1) as 1 | 2 | 3;
        const reachable = value === 1 || (value === 2 && aiDone) || value === 3;
        return (
          <li key={label} className="flex-1">
            <button
              type="button"
              disabled={!reachable}
              onClick={() => reachable && onStep(value)}
              className={cn(
                "w-full rounded-2xl border px-3 py-2.5 text-left text-xs font-medium transition",
                step === value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground",
                !reachable && "opacity-50",
              )}
            >
              <span className="block font-display text-sm">{value}</span>
              <span className="block truncate">{label}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
