/**
 * The WasteToWorth assistant: a floating button and the chat panel it opens.
 *
 * The panel is thin on purpose. It sends the turns, renders what came back,
 * and performs exactly one kind of write: a `pending_action` the user clicks
 * "Confirmer" on, which goes to the ordinary REST endpoint so every normal
 * validation applies. The assistant itself writes nothing.
 *
 * History lives in this component's state: closing the panel forgets the
 * conversation, which is what we want while the answers are this cheap to
 * reproduce and the turns carry the user's own business data.
 */

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Bot, ImagePlus, Loader2, MessageCircle, Send, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { IndicativeBadge, Pill } from "@/components/dash/Badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { api, errorMessage } from "@/lib/api";
import type {
  AssistantCard,
  AssistantMessage,
  AssistantPendingAction,
  UserRole,
} from "@/lib/api-types";
import { useAuth } from "@/lib/auth";
import { formatDZD, formatKg, formatNumber } from "@/lib/format";
import { keys } from "@/lib/queries";
import { assistant as t, notices } from "@/lib/texts";
import { cn } from "@/lib/utils";

/** 5 MB, the same ceiling the API enforces (SRS 7). */
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

type Turn = AssistantMessage & {
  cards?: AssistantCard[];
  pending?: AssistantPendingAction | null;
  /** Set once the user has confirmed or dismissed the pending action. */
  settled?: "confirmed" | "cancelled";
};

/** Only a farmer and a company have tools; an admin has no assistant. */
function suggestionsFor(role: UserRole | null): string[] {
  if (role === "farmer") return t.suggestions.farmer;
  if (role === "company") return t.suggestions.company;
  return [];
}

export function Assistant() {
  const { role } = useAuth();
  const [open, setOpen] = useState(false);

  if (role !== "farmer" && role !== "company") return null;

  return (
    <>
      <Button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t.open}
        className="fixed right-5 bottom-20 z-40 size-14 rounded-full shadow-soft md:bottom-6"
      >
        <MessageCircle className="size-6" />
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="right"
          className="flex w-full flex-col gap-0 p-0 sm:max-w-lg"
          aria-describedby={undefined}
        >
          <Panel role={role} />
        </SheetContent>
      </Sheet>
    </>
  );
}

function Panel({ role }: { role: UserRole }) {
  const queryClient = useQueryClient();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [turns]);

  const ask = useMutation({
    mutationFn: async ({ text, photo }: { text: string; photo: File | null }) => {
      // Only the plain turns go to the API: cards are for this screen.
      const history: AssistantMessage[] = [
        ...turns.map((turn) => ({ role: turn.role, content: turn.content })),
        { role: "user" as const, content: text },
      ];
      return api.assistantChat(history, photo);
    },
    onSuccess: (data) => {
      setTurns((current) => [
        ...current,
        {
          role: "assistant",
          content: data.reply,
          cards: data.cards,
          pending: data.pending_action,
        },
      ]);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const confirm = useMutation({
    mutationFn: async (action: AssistantPendingAction) => {
      if (action.type === "create_offer") {
        const offer = await api.createOffer({
          listing_id: Number(action.payload["listing_id"]),
          price_per_kg_dzd: Number(action.payload["price_per_kg_dzd"]),
        });
        return { kind: "offer" as const, id: offer.id };
      }
      const order = await api.placeOrder(
        Number(action.payload["product_id"]),
        Number(action.payload["quantity_kg"]),
      );
      return { kind: "order" as const, id: order.id };
    },
    onSuccess: (result) => {
      toast.success(result.kind === "offer" ? t.action.offerDone : t.action.orderDone);
      void queryClient.invalidateQueries({
        queryKey: result.kind === "offer" ? keys.offers : keys.orders,
      });
      setTurns((current) =>
        current.map((turn) => (turn.pending ? { ...turn, settled: "confirmed" } : turn)),
      );
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  function send(text: string) {
    const content = text.trim();
    if (!content || ask.isPending) return;
    const photo = image;
    setTurns((current) => [
      ...current,
      { role: "user", content: photo ? `${content}\n(${t.photo.sent})` : content },
    ]);
    setDraft("");
    setImage(null);
    if (fileInput.current) fileInput.current.value = "";
    ask.mutate({ text: content, photo });
  }

  function pickImage(file: File | null) {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) {
      toast.error(t.photo.wrongType);
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error(t.photo.tooLarge);
      return;
    }
    setImage(file);
  }

  const suggestions = suggestionsFor(role);

  return (
    <>
      <SheetHeader className="shrink-0 border-b border-border px-5 py-4">
        <SheetTitle className="flex items-center gap-2 font-display">
          <span className="grid size-8 place-items-center rounded-full bg-primary text-primary-foreground">
            <Bot className="size-4" />
          </span>
          {t.title}
        </SheetTitle>
        <p className="text-xs text-muted-foreground">{t.subtitle}</p>
      </SheetHeader>

      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {turns.length === 0 ? (
          <div className="space-y-4">
            <Bubble role="assistant">{t.greeting}</Bubble>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t.suggestionsTitle}
              </p>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => send(suggestion)}
                    className="rounded-full border border-border bg-card px-3 py-1.5 text-left text-sm transition-colors hover:bg-muted"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {turns.map((turn, index) => (
          <div key={index} className="space-y-3">
            <Bubble role={turn.role}>{turn.content}</Bubble>
            {turn.cards?.map((card, cardIndex) => (
              <ResultCard key={cardIndex} card={card} />
            ))}
            {turn.pending ? (
              <PendingCard
                action={turn.pending}
                settled={turn.settled}
                pending={confirm.isPending}
                onConfirm={() => confirm.mutate(turn.pending as AssistantPendingAction)}
                onCancel={() =>
                  setTurns((current) =>
                    current.map((item, i) =>
                      i === index ? { ...item, settled: "cancelled" } : item,
                    ),
                  )
                }
              />
            ) : null}
          </div>
        ))}

        {ask.isPending ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> {t.pending}
          </p>
        ) : null}
        <div ref={bottom} />
      </div>

      <div className="shrink-0 space-y-2 border-t border-border px-5 py-4">
        {image ? (
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-muted px-3 py-2 text-xs">
            <span className="truncate">{t.photo.attached(image.name)}</span>
            <button
              type="button"
              onClick={() => {
                setImage(null);
                if (fileInput.current) fileInput.current.value = "";
              }}
              aria-label={t.photo.remove}
              className="shrink-0 text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>
        ) : null}
        <form
          className="flex items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            send(draft);
          }}
        >
          {role === "farmer" ? (
            <>
              <input
                ref={fileInput}
                type="file"
                accept={IMAGE_TYPES.join(",")}
                className="sr-only"
                onChange={(event) => pickImage(event.target.files?.[0] ?? null)}
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="shrink-0 rounded-full"
                aria-label={t.photo.add}
                onClick={() => fileInput.current?.click()}
              >
                <ImagePlus className="size-4" />
              </Button>
            </>
          ) : null}
          <Input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={t.placeholder}
            aria-label={t.placeholder}
            maxLength={2000}
            className="h-11 rounded-full"
          />
          <Button
            type="submit"
            size="icon"
            aria-label={t.send}
            className="shrink-0 rounded-full"
            disabled={ask.isPending || !draft.trim()}
          >
            <Send className="size-4" />
          </Button>
          {turns.length > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t.clear}
              className="shrink-0 rounded-full"
              onClick={() => setTurns([])}
            >
              <Trash2 className="size-4" />
            </Button>
          ) : null}
        </form>
      </div>
    </>
  );
}

function Bubble({ role, children }: { role: "user" | "assistant"; children: string }) {
  const mine = role === "user";
  return (
    <div className={cn("flex", mine && "justify-end")}>
      <p
        className={cn(
          "max-w-[85%] whitespace-pre-wrap rounded-3xl px-4 py-2.5 text-sm",
          mine ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
        )}
      >
        {children}
      </p>
    </div>
  );
}

// --------------------------------------------------------------------------
// Cards
// --------------------------------------------------------------------------
function ResultCard({ card }: { card: AssistantCard }) {
  return (
    <article className="rounded-3xl border border-border bg-card p-4 shadow-soft">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-display text-sm font-semibold">{card.title}</h3>
          {card.subtitle ? <p className="text-xs text-muted-foreground">{card.subtitle}</p> : null}
        </div>
        {card.indicative ? <IndicativeBadge /> : null}
      </header>

      <div className="mt-3 space-y-2 text-sm">
        {card.kind === "sourcing" ? <SourcingRows card={card} /> : <PlainRows card={card} />}
      </div>

      {card.href ? (
        <Button variant="ghost" size="sm" className="mt-2 -ml-2" asChild>
          <Link to={card.href}>
            {t.card.open} <ArrowRight className="size-4" />
          </Link>
        </Button>
      ) : null}
    </article>
  );
}

/** A number the tool returned, never one computed here. */
function num(row: Record<string, unknown>, key: string): number | null {
  const value = row[key];
  return typeof value === "number" ? value : null;
}

function str(row: Record<string, unknown>, key: string): string | null {
  const value = row[key];
  return typeof value === "string" ? value : null;
}

function PlainRows({ card }: { card: AssistantCard }) {
  if (card.rows.length === 0) {
    return <p className="text-xs text-muted-foreground">{t.card.empty}</p>;
  }
  return (
    <ul className="divide-y divide-border">
      {card.rows.slice(0, 5).map((row, index) => {
        const quantity = num(row, "quantity_kg");
        const total = num(row, "total_dzd");
        const price = num(row, "price_per_kg_dzd");
        const distance = num(row, "distance_km");
        const score = num(row, "score");
        const detail = [
          quantity != null ? formatKg(quantity) : null,
          price != null ? `${formatNumber(price)} DZD / kg` : null,
          distance != null ? `${formatNumber(distance, 1)} km` : null,
          total != null ? formatDZD(total) : null,
        ].filter(Boolean);
        return (
          <li key={index} className="flex items-start justify-between gap-3 py-2">
            <div className="min-w-0">
              <p className="truncate font-medium">
                {str(row, "name") ??
                  str(row, "category_name") ??
                  str(row, "product") ??
                  str(row, "category") ??
                  str(row, "status") ??
                  "—"}
              </p>
              {detail.length > 0 ? (
                <p className="text-xs text-muted-foreground">{detail.join(" · ")}</p>
              ) : null}
            </div>
            {score != null ? <Pill tone="info">{Math.round(score * 100)} %</Pill> : null}
          </li>
        );
      })}
    </ul>
  );
}

/** The sourcing plan: one block per waste category, with its shortfall. */
function SourcingRows({ card }: { card: AssistantCard }) {
  const purchase = card.fields["est_purchase_dzd"];
  const transport = card.fields["est_transport_dzd"];
  const warnings = card.fields["warnings"];
  return (
    <>
      <ul className="space-y-2">
        {card.rows.map((row, index) => {
          const shortfall = num(row, "shortfall_kg") ?? 0;
          const listings = Array.isArray(row["listings"]) ? row["listings"].length : 0;
          return (
            <li key={index} className="rounded-2xl bg-muted/60 px-3 py-2">
              <p className="flex items-baseline justify-between gap-2 font-medium">
                <span className="truncate">{str(row, "category_name") ?? "—"}</span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {num(row, "share_pct")} %
                </span>
              </p>
              <p className="text-xs text-muted-foreground">
                {t.card.needed} {formatKg(num(row, "needed_kg") ?? 0)} · {t.card.covered}{" "}
                {formatKg(num(row, "covered_kg") ?? 0)} · {t.card.listings(listings)}
              </p>
              {shortfall > 0 ? (
                <p className="mt-1 text-xs font-medium text-destructive">
                  {t.card.shortfall} {formatKg(shortfall)}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
      <dl className="grid grid-cols-2 gap-2 text-xs">
        {typeof purchase === "number" ? (
          <div>
            <dt className="text-muted-foreground">{t.card.purchase}</dt>
            <dd className="font-medium">{formatDZD(purchase)}</dd>
          </div>
        ) : null}
        {typeof transport === "number" ? (
          <div>
            <dt className="text-muted-foreground">{t.card.transport}</dt>
            <dd className="font-medium">{formatDZD(transport)}</dd>
          </div>
        ) : null}
      </dl>
      {Array.isArray(warnings) && warnings.length > 0 ? (
        <ul className="space-y-1 text-xs text-muted-foreground">
          {warnings.map((warning, index) => (
            <li key={index}>· {String(warning)}</li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

function PendingCard({
  action,
  settled,
  pending,
  onConfirm,
  onCancel,
}: {
  action: AssistantPendingAction;
  settled: "confirmed" | "cancelled" | undefined;
  pending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <article className="rounded-3xl border border-primary/30 bg-flax-gradient p-4">
      <p className="text-sm font-medium">{action.summary}</p>
      {settled === undefined ? (
        <>
          <p className="mt-1 text-xs text-muted-foreground">{t.action.nothingWritten}</p>
          <div className="mt-3 flex gap-2">
            <Button size="sm" className="rounded-full" onClick={onConfirm} disabled={pending}>
              {pending ? t.action.pending : t.action.confirm}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="rounded-full"
              onClick={onCancel}
              disabled={pending}
            >
              {t.action.cancel}
            </Button>
          </div>
        </>
      ) : (
        <p className="mt-2 text-xs text-muted-foreground">
          {settled === "confirmed"
            ? action.type === "create_offer"
              ? t.action.offerDone
              : t.action.orderDone
            : t.action.cancelled}
        </p>
      )}
    </article>
  );
}

/** Re-exported so a page can state the rule without importing texts twice. */
export const ASSISTANT_DISCLAIMER = notices.ai;
