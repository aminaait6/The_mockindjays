/**
 * My account: the fields `PATCH /auth/me` accepts, plus the company criteria.
 *
 * The criteria are read-only on purpose: the API sets them at registration and
 * exposes no route to change them. The panel says so rather than offering a
 * form that could not work.
 */

import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { Crosshair, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Field, Notice, Pill } from "@/components/dash/Badges";
import { DashLayout, Panel } from "@/components/dash/DashLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatKg, formatKm } from "@/lib/format";
import { useWilayas } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { account as t, roleLabels, ui } from "@/lib/texts";

export const Route = createFileRoute("/dashboard/account")({
  head: () => pageHead(t.title, t.subtitle),
  component: Account,
});

function Account() {
  const { user, refresh } = useAuth();
  const wilayas = useWilayas();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [wilaya, setWilaya] = useState("");
  const [position, setPosition] = useState<{ lat: number; lng: number } | null>(null);

  // The form starts from the session, once it is there.
  useEffect(() => {
    if (!user) return;
    setFullName(user.full_name);
    setPhone(user.phone ?? "");
    setWilaya(user.wilaya ?? "");
    setPosition(user.lat != null && user.lng != null ? { lat: user.lat, lng: user.lng } : null);
  }, [user]);

  const save = useMutation({
    mutationFn: () =>
      api.updateMe({
        full_name: fullName.trim(),
        phone: phone.trim() || null,
        wilaya: wilaya || null,
        lat: position?.lat ?? null,
        lng: position?.lng ?? null,
      }),
    onSuccess: () => {
      toast.success(t.saved);
      void refresh();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  function useMyPosition() {
    if (!navigator.geolocation) {
      toast.error(t.positionHint);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (found) => setPosition({ lat: found.coords.latitude, lng: found.coords.longitude }),
      () => toast.error(t.positionHint),
    );
  }

  return (
    <DashLayout title={t.title} subtitle={t.subtitle}>
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title={t.identity}>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              save.mutate();
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="full_name">{t.fullName}</Label>
              <Input
                id="full_name"
                required
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                className="h-12 rounded-full px-5"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">{t.phone}</Label>
              <Input
                id="phone"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="+213 ..."
                className="h-12 rounded-full px-5"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="wilaya">{t.wilaya}</Label>
              <Select value={wilaya} onValueChange={setWilaya}>
                <SelectTrigger id="wilaya" className="h-12 rounded-full px-5">
                  <SelectValue placeholder={ui.unknown} />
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
              <Label>{t.position}</Label>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-full"
                  onClick={useMyPosition}
                >
                  <Crosshair className="size-4" /> {t.useMyPosition}
                </Button>
                {position && (
                  <>
                    <Pill tone="positive">
                      {position.lat.toFixed(4)}, {position.lng.toFixed(4)}
                    </Pill>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="rounded-full"
                      onClick={() => setPosition(null)}
                    >
                      <Trash2 className="size-4" /> {t.clearPosition}
                    </Button>
                  </>
                )}
              </div>
              <p className="px-1 text-xs text-muted-foreground">{t.positionHint}</p>
            </div>
            <Button type="submit" className="h-12 w-full rounded-full" disabled={save.isPending}>
              {save.isPending ? ui.saving : ui.save}
            </Button>
          </form>
        </Panel>

        <div className="space-y-6">
          <Panel title={t.role}>
            <dl className="grid gap-4 sm:grid-cols-2">
              <Field label={t.email} hint={t.emailHint}>
                {user?.email ?? "—"}
              </Field>
              <Field label={t.role}>{user ? roleLabels[user.role] : "—"}</Field>
            </dl>
          </Panel>

          {user?.company && (
            <Panel title={t.criteria}>
              <dl className="grid gap-4 sm:grid-cols-2">
                <Field label={t.acceptedCategories}>
                  <span className="flex flex-wrap gap-1.5">
                    {user.company.accepted_categories.length === 0
                      ? ui.none
                      : user.company.accepted_categories.map((code) => (
                          <Pill key={code} tone="neutral">
                            {code}
                          </Pill>
                        ))}
                  </span>
                </Field>
                <Field label={t.minQty}>{formatKg(user.company.min_qty_kg)}</Field>
                <Field label={t.maxDistance}>{formatKm(user.company.max_distance_km)}</Field>
                <Field label={t.capacity}>{formatKg(user.company.capacity_kg_month)}</Field>
              </dl>
              <div className="mt-4 space-y-3">
                <Notice tone="info">{t.criteriaHint}</Notice>
                <Button variant="outline" className="min-h-11 rounded-full" asChild>
                  <Link to="/dashboard/company/onboarding">{t.criteriaEdit}</Link>
                </Button>
              </div>
            </Panel>
          )}
        </div>
      </div>
    </DashLayout>
  );
}
