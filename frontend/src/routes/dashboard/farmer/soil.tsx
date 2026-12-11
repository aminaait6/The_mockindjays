/**
 * My soil (RF-A1). Every value is optional: "unknown" is a valid answer and
 * must stay cheaper to give than a guess, because a guessed pH is worse than
 * no pH at all for the advisor.
 *
 * The "from a lab test" switch is what decides whether these numbers are
 * treated as measured or declarative (rule 13.14 in spirit), so it is a
 * single, explicit question rather than a default.
 */

import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Sprout } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Notice, Pill } from "@/components/dash/Badges";
import { DashLayout, Panel } from "@/components/dash/DashLayout";
import { LoadingRows } from "@/components/dash/States";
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
import { Switch } from "@/components/ui/switch";
import { api, ApiError, errorMessage } from "@/lib/api";
import type { SoilIn } from "@/lib/api-types";
import { formatDate } from "@/lib/format";
import { keys, useWilayas } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { buyer as t, textureLabels, ui } from "@/lib/texts";

const TEXTURES = Object.keys(textureLabels);

export const Route = createFileRoute("/dashboard/farmer/soil")({
  head: () => pageHead(t.soil.title, t.soil.subtitle),
  component: Soil,
});

function Soil() {
  const queryClient = useQueryClient();
  const wilayas = useWilayas();
  const query = useQuery({ queryKey: keys.soil(), queryFn: () => api.soil(), retry: false });

  const missing = query.error instanceof ApiError && query.error.status === 404;

  const [wilaya, setWilaya] = useState("");
  const [ph, setPh] = useState("");
  const [ec, setEc] = useState("");
  const [om, setOm] = useState("");
  const [texture, setTexture] = useState("");
  const [fromLab, setFromLab] = useState(false);

  // Fill the form once, when the saved profile arrives.
  useEffect(() => {
    const data = query.data;
    if (!data) return;
    setWilaya(data.wilaya ?? "");
    setPh(data.ph != null ? String(data.ph) : "");
    setEc(data.ec_ds_m != null ? String(data.ec_ds_m) : "");
    setOm(data.organic_matter_pct != null ? String(data.organic_matter_pct) : "");
    setTexture(data.texture ?? "");
    setFromLab(data.from_lab_test);
  }, [query.data]);

  const save = useMutation({
    mutationFn: () => {
      const payload: SoilIn = {
        wilaya: wilaya || null,
        ph: ph ? Number(ph) : null,
        ec_ds_m: ec ? Number(ec) : null,
        organic_matter_pct: om ? Number(om) : null,
        texture: texture || null,
        from_lab_test: fromLab,
      };
      return api.putSoil(payload);
    },
    onSuccess: (data) => {
      toast.success(t.soil.saved);
      queryClient.setQueryData(keys.soil(), data);
      void queryClient.invalidateQueries({ queryKey: ["advice"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  if (query.isPending && !missing) {
    return (
      <DashLayout title={t.soil.title} subtitle={t.soil.subtitle}>
        <LoadingRows rows={4} />
      </DashLayout>
    );
  }

  return (
    <DashLayout title={t.soil.title} subtitle={t.soil.subtitle}>
      <form
        className="max-w-2xl"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <Panel
          title={t.soil.title}
          description={t.soil.subtitle}
          action={<Pill tone="neutral">{ui.optional}</Pill>}
        >
          <div className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="wilaya">{t.soil.wilaya}</Label>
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

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="ph">{t.soil.ph}</Label>
                <Input
                  id="ph"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={14}
                  step="0.1"
                  value={ph}
                  onChange={(event) => setPh(event.target.value)}
                  className="h-12 rounded-full px-5"
                />
                <p className="px-1 text-xs text-muted-foreground">{t.soil.phHint}</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="ec">{t.soil.ec}</Label>
                <Input
                  id="ec"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.1"
                  value={ec}
                  onChange={(event) => setEc(event.target.value)}
                  className="h-12 rounded-full px-5"
                />
                <p className="px-1 text-xs text-muted-foreground">{t.soil.ecHint}</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="om">{t.soil.om}</Label>
                <Input
                  id="om"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={100}
                  step="0.1"
                  value={om}
                  onChange={(event) => setOm(event.target.value)}
                  className="h-12 rounded-full px-5"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="texture">{t.soil.texture}</Label>
                <Select value={texture} onValueChange={setTexture}>
                  <SelectTrigger id="texture" className="h-12 rounded-full px-5">
                    <SelectValue placeholder={ui.optional} />
                  </SelectTrigger>
                  <SelectContent>
                    {TEXTURES.map((code) => (
                      <SelectItem key={code} value={code}>
                        {textureLabels[code] ?? code}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-start justify-between gap-4 rounded-2xl bg-muted p-4">
              <div className="space-y-1">
                <Label htmlFor="from_lab" className="text-base">
                  {t.soil.fromLab}
                </Label>
                <p className="text-xs text-muted-foreground">{t.soil.fromLabHint}</p>
              </div>
              <Switch id="from_lab" checked={fromLab} onCheckedChange={setFromLab} />
            </div>

            {!fromLab && <Notice tone="info">{t.soil.fromLabHint}</Notice>}

            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" className="h-12 rounded-full px-8" disabled={save.isPending}>
                <Sprout className="size-4" />
                {save.isPending ? ui.saving : ui.save}
              </Button>
              {query.data && (
                <span className="text-xs text-muted-foreground">
                  {t.soil.lastUpdate(formatDate(query.data.updated_at))}
                </span>
              )}
            </div>
          </div>
        </Panel>
      </form>
    </DashLayout>
  );
}
