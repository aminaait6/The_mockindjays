/**
 * Registration (RF-T1): pick a role, then create the account. Two steps.
 *
 * The company's supply criteria used to be a third step here, because
 * `POST /auth/register` was the only place the API took them. It is not any
 * more: `PATCH /auth/me/company` exists, and a company now answers those
 * questions in its onboarding form, after it has seen the platform — asking
 * for a collection radius before the company has seen a single listing only
 * produced guesses.
 *
 * An admin cannot register (RF-T1); the role picker never offers it.
 */

import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { Check, Factory, Wheat } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AuthShell } from "@/components/site/AuthShell";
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
import { errorMessage } from "@/lib/api";
import type { UserRegister, UserRole } from "@/lib/api-types";
import { roleHome, useAuth } from "@/lib/auth";
import { useWilayas } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { auth as t, site, ui } from "@/lib/texts";

const PUBLIC_ROLES: UserRole[] = ["farmer", "company"];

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

/** Two roles, two cards: an icon and a title, nothing to read. */
const roleCards = [
  { id: "farmer" as UserRole, icon: Wheat },
  { id: "company" as UserRole, icon: Factory },
];

function Register() {
  const navigate = useNavigate();
  const { role: preselected } = Route.useSearch();
  const { register } = useAuth();
  const wilayas = useWilayas();

  const [role, setRole] = useState<UserRole | null>(preselected ?? null);
  const [step, setStep] = useState<1 | 2>(preselected ? 2 : 1);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [wilaya, setWilaya] = useState("");

  const createAccount = useMutation({
    mutationFn: () => {
      const picked = wilayas.data?.find((item) => item.name === wilaya);
      const payload: UserRegister = {
        email: email.trim(),
        password,
        role: role ?? "farmer",
        full_name: fullName.trim(),
        phone: phone.trim() || null,
        wilaya: wilaya || null,
        // Start from the wilaya centre: it makes distances computable at once,
        // and the user can set a precise position later.
        lat: picked?.lat ?? null,
        lng: picked?.lng ?? null,
        // Only the legal name. The criteria are the onboarding form's job.
        company: role === "company" ? { name: fullName.trim() } : null,
      };
      return register(payload);
    },
    onSuccess: (createdRole) => {
      toast.success(t.register.success);
      void navigate({ to: roleHome[createdRole] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const title = step === 1 ? t.register.stepRole.title : t.register.stepAccount.title;
  const text = step === 1 ? t.register.stepRole.text : t.register.stepAccount.text;

  function submitAccount(event: React.FormEvent) {
    event.preventDefault();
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
              <span className="min-w-0 font-semibold">{siteRoleTitle(card.id)}</span>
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
