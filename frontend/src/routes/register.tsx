/**
 * Registration (RF-T1): role, account, and — for a company — its criteria.
 *
 * The company criteria are collected here because this is the only place the
 * API accepts them: `POST /auth/register` takes `company{...}` and
 * `PATCH /auth/me` does not. A company registered without them can never be
 * matched, so the third step is not optional for that role.
 *
 * An admin cannot register (RF-T1); the role picker never offers it.
 */

import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { Check, Factory, Sprout, Wheat } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AuthShell } from "@/components/site/AuthShell";
import { Notice } from "@/components/dash/Badges";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { errorMessage } from "@/lib/api";
import type { UserRegister, UserRole } from "@/lib/api-types";
import { roleHome, useAuth } from "@/lib/auth";
import { useCategories, useWilayas } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { auth as t, notices, site, ui } from "@/lib/texts";

const PUBLIC_ROLES: UserRole[] = ["supplier", "company", "buyer"];

export const Route = createFileRoute("/register")({
  // A role card on the landing page preselects the role. The key is omitted
  // rather than set to undefined, so a plain <Link to="/register"> type-checks.
  validateSearch: (search: Record<string, unknown>): { role?: UserRole } => {
    const role = search["role"];
    return PUBLIC_ROLES.includes(role as UserRole) ? { role: role as UserRole } : {};
  },
  head: () => pageHead(t.register.stepRole.title, t.register.stepRole.text),
  component: Register,
});

const roleCards = [
  { id: "supplier" as UserRole, icon: Wheat },
  { id: "company" as UserRole, icon: Factory },
  { id: "buyer" as UserRole, icon: Sprout },
];

function Register() {
  const navigate = useNavigate();
  const { role: preselected } = Route.useSearch();
  const { register } = useAuth();
  const wilayas = useWilayas();
  const categories = useCategories();

  const [role, setRole] = useState<UserRole | null>(preselected ?? null);
  const [step, setStep] = useState<1 | 2 | 3>(preselected ? 2 : 1);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [wilaya, setWilaya] = useState("");

  const [companyName, setCompanyName] = useState("");
  const [accepted, setAccepted] = useState<string[]>([]);
  const [minQty, setMinQty] = useState("1000");
  const [maxDistance, setMaxDistance] = useState("150");
  const [capacity, setCapacity] = useState("20000");

  const createAccount = useMutation({
    mutationFn: () => {
      const picked = wilayas.data?.find((item) => item.name === wilaya);
      const payload: UserRegister = {
        email: email.trim(),
        password,
        role: role ?? "supplier",
        full_name: fullName.trim(),
        phone: phone.trim() || null,
        wilaya: wilaya || null,
        // Start from the wilaya centre: it makes distances computable at once,
        // and the user can set a precise position later.
        lat: picked?.lat ?? null,
        lng: picked?.lng ?? null,
        company:
          role === "company"
            ? {
                name: companyName.trim() || fullName.trim(),
                accepted_categories: accepted,
                min_qty_kg: Number(minQty) || 0,
                max_distance_km: Number(maxDistance) || 0,
                capacity_kg_month: Number(capacity) || 0,
              }
            : null,
      };
      return register(payload);
    },
    onSuccess: (createdRole) => {
      toast.success(t.register.success);
      void navigate({ to: roleHome[createdRole] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const title =
    step === 1
      ? t.register.stepRole.title
      : step === 2
        ? t.register.stepAccount.title
        : t.register.stepCompany.title;
  const text =
    step === 1
      ? t.register.stepRole.text
      : step === 2
        ? t.register.stepAccount.text
        : t.register.stepCompany.text;

  function submitAccount(event: React.FormEvent) {
    event.preventDefault();
    if (role === "company") {
      setStep(3);
      return;
    }
    createAccount.mutate();
  }

  function submitCompany(event: React.FormEvent) {
    event.preventDefault();
    if (accepted.length === 0) {
      toast.error(t.register.needCategory);
      return;
    }
    createAccount.mutate();
  }

  return (
    <AuthShell title={title} text={text}>
      {step === 1 && (
        <div className="space-y-3">
          {roleCards.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => setRole(card.id)}
              className={`grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-3xl border p-4 text-left transition ${
                role === card.id
                  ? "border-primary bg-accent/40"
                  : "border-border hover:border-secondary"
              }`}
            >
              <span className="grid size-11 place-items-center rounded-full bg-primary text-primary-foreground">
                <card.icon className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block font-semibold">{siteRoleTitle(card.id)}</span>
                <span className="block text-sm text-muted-foreground">{siteRoleText(card.id)}</span>
              </span>
              {role === card.id && <Check className="size-5 text-secondary" />}
            </button>
          ))}
          <Button
            disabled={!role}
            className="mt-3 h-12 w-full rounded-full"
            onClick={() => setStep(2)}
          >
            {t.register.continue}
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            {t.register.haveAccount}{" "}
            <Link to="/login" className="font-semibold text-primary">
              {t.login.submit}
            </Link>
          </p>
        </div>
      )}

      {step === 2 && (
        <form className="space-y-4" onSubmit={submitAccount}>
          <div className="space-y-2">
            <Label htmlFor="full_name">
              {role === "company" ? t.register.companyName : t.register.fullName}
            </Label>
            <Input
              id="full_name"
              required
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              className="h-12 rounded-full px-5"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">{t.register.email}</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="h-12 rounded-full px-5"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone">
              {t.register.phone}{" "}
              <span className="text-xs font-normal text-muted-foreground">({ui.optional})</span>
            </Label>
            <Input
              id="phone"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="+213 ..."
              className="h-12 rounded-full px-5"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wilaya">{t.register.wilaya}</Label>
            <Select value={wilaya} onValueChange={setWilaya}>
              <SelectTrigger id="wilaya" className="h-12 rounded-full px-5">
                <SelectValue placeholder={t.register.wilayaPlaceholder} />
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
            <Label htmlFor="password">{t.register.password}</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="h-12 rounded-full px-5"
            />
            <p className="px-1 text-xs text-muted-foreground">{t.register.passwordHint}</p>
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-12 rounded-full"
              onClick={() => setStep(1)}
            >
              {t.register.back}
            </Button>
            <Button
              type="submit"
              className="h-12 flex-1 rounded-full"
              disabled={createAccount.isPending}
            >
              {createAccount.isPending
                ? t.register.pending
                : role === "company"
                  ? t.register.continue
                  : t.register.submit}
            </Button>
          </div>
        </form>
      )}

      {step === 3 && (
        <form className="space-y-4" onSubmit={submitCompany}>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">{t.register.acceptedCategories}</legend>
            <p className="text-xs text-muted-foreground">{t.register.acceptedCategoriesHint}</p>
            <div className="grid gap-2 rounded-3xl border border-border p-4">
              {(categories.data ?? []).map((category) => (
                <label
                  key={category.code}
                  className="flex min-h-11 items-center gap-3 text-sm"
                  htmlFor={`cat-${category.code}`}
                >
                  <Checkbox
                    id={`cat-${category.code}`}
                    checked={accepted.includes(category.code)}
                    onCheckedChange={(checked) =>
                      setAccepted((previous) =>
                        checked
                          ? [...previous, category.code]
                          : previous.filter((code) => code !== category.code),
                      )
                    }
                  />
                  <span className="min-w-0 flex-1">{category.name_fr}</span>
                  {!category.verified && (
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {notices.indicative}
                    </span>
                  )}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="space-y-2">
            <Label htmlFor="min_qty">{t.register.minQty}</Label>
            <Input
              id="min_qty"
              type="number"
              min={0}
              step={100}
              required
              value={minQty}
              onChange={(event) => setMinQty(event.target.value)}
              className="h-12 rounded-full px-5"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="max_distance">{t.register.maxDistance}</Label>
            <Input
              id="max_distance"
              type="number"
              min={0}
              step={10}
              required
              value={maxDistance}
              onChange={(event) => setMaxDistance(event.target.value)}
              className="h-12 rounded-full px-5"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="capacity">{t.register.capacity}</Label>
            <Input
              id="capacity"
              type="number"
              min={0}
              step={1000}
              required
              value={capacity}
              onChange={(event) => setCapacity(event.target.value)}
              className="h-12 rounded-full px-5"
            />
          </div>
          <Notice tone="info">{t.register.stepCompany.text}</Notice>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-12 rounded-full"
              onClick={() => setStep(2)}
            >
              {t.register.back}
            </Button>
            <Button
              type="submit"
              className="h-12 flex-1 rounded-full"
              disabled={createAccount.isPending}
            >
              {createAccount.isPending ? t.register.pending : t.register.submit}
            </Button>
          </div>
        </form>
      )}
    </AuthShell>
  );
}

// The role wording is the same as on the landing page's role cards.
function siteRoleTitle(role: UserRole) {
  return site.roles.items.find((item) => item.role === role)?.title ?? role;
}
function siteRoleText(role: UserRole) {
  return site.roles.items.find((item) => item.role === role)?.text ?? "";
}
