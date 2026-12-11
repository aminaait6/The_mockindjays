/**
 * Company onboarding (RF-E1): the supply criteria, asked once after sign-up.
 *
 * Registration no longer asks for them — a company has no idea what collection
 * radius suits it before it has seen a single listing. So it answers here, on
 * its first visit to its own space, with the platform already in front of it.
 *
 * "Plus tard" is a real answer, not a nag to dismiss: nothing is blocked
 * without criteria, the matcher simply has nothing to match on, which the
 * company dashboard already says in its own words.
 */

import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { Notice } from "@/components/dash/Badges";
import { DashLayout } from "@/components/dash/DashLayout";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCategories } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { onboarding as t, ui } from "@/lib/texts";

export const Route = createFileRoute("/dashboard/company/onboarding")({
  head: () => pageHead(t.title, t.subtitle),
  component: CompanyOnboarding,
});

/** An empty field means "not set", which the API accepts as null. */
function toNumber(value: string): number | null {
  const parsed = Number(value);
  return value.trim() === "" || Number.isNaN(parsed) ? null : parsed;
}

/** An unset number shows an empty field, not a 0 the company never typed. */
function toField(value: number | null | undefined): string {
  return value === null || value === undefined ? "" : String(value);
}

function CompanyOnboarding() {
  const navigate = useNavigate();
  const { user, refresh } = useAuth();
  const categories = useCategories();

  // The account page links here to change the criteria, so the form starts
  // from what the company already answered rather than wiping it.
  const profile = user?.company;
  const [accepted, setAccepted] = useState<string[]>(profile?.accepted_categories ?? []);
  const [minQty, setMinQty] = useState(toField(profile?.min_qty_kg));
  const [maxDistance, setMaxDistance] = useState(toField(profile?.max_distance_km));
  const [capacity, setCapacity] = useState(toField(profile?.capacity_kg_month));

  const save = useMutation({
    mutationFn: () =>
      api.updateMyCompany({
        accepted_categories: accepted,
        min_qty_kg: toNumber(minQty),
        max_distance_km: toNumber(maxDistance),
        capacity_kg_month: toNumber(capacity),
      }),
    onSuccess: async () => {
      // The session carries `criteria_complete`, which decides whether this
      // page is proposed again: reload it before leaving.
      await refresh();
      toast.success(t.success);
      void navigate({ to: "/dashboard/company" });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  function later() {
    toast.info(t.skipped);
    void navigate({ to: "/dashboard/company" });
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (accepted.length === 0) {
      toast.error(t.incomplete);
      return;
    }
    save.mutate();
  }

  return (
    <DashLayout title={t.title} subtitle={t.subtitle}>
      <form onSubmit={submit} className="max-w-2xl space-y-6">
        <Notice tone="info">{t.why}</Notice>

        <fieldset className="space-y-3">
          <legend className="font-medium">{t.categories}</legend>
          <p className="text-sm text-muted-foreground">{t.categoriesHint}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {(categories.data ?? []).map((category) => (
              <label
                key={category.code}
                className="flex min-h-11 items-center gap-3 rounded-2xl border border-border px-3"
              >
                <Checkbox
                  checked={accepted.includes(category.code)}
                  onCheckedChange={(checked) =>
                    setAccepted((current) =>
                      checked
                        ? [...current, category.code]
                        : current.filter((code) => code !== category.code),
                    )
                  }
                />
                <span className="text-sm">{category.name_fr}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="min-qty">{t.minQty}</Label>
            <Input
              id="min-qty"
              type="number"
              inputMode="numeric"
              min={0}
              value={minQty}
              onChange={(event) => setMinQty(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="max-distance">{t.maxDistance}</Label>
            <Input
              id="max-distance"
              type="number"
              inputMode="numeric"
              min={0}
              value={maxDistance}
              onChange={(event) => setMaxDistance(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="capacity">{t.capacity}</Label>
            <Input
              id="capacity"
              type="number"
              inputMode="numeric"
              min={0}
              value={capacity}
              onChange={(event) => setCapacity(event.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <Button type="submit" className="min-h-11 rounded-full" disabled={save.isPending}>
            {save.isPending ? t.pending : t.submit}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 rounded-full"
            onClick={later}
            disabled={save.isPending}
          >
            {t.later}
          </Button>
        </div>
      </form>
    </DashLayout>
  );
}
