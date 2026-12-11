"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Factory, Sprout, Tractor } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, authApi, saveSession } from "@/lib/api";
import { DASHBOARD_BY_ROLE } from "@/lib/routes";
import { SELECTABLE_ROLES, type SelectableRole } from "@/lib/types";

const ROLE_CARDS: Record<SelectableRole, { icon: typeof Tractor; label: string; hint: string }> = {
  supplier: { icon: Tractor, label: "Fournisseur", hint: "Je vends mes dechets agricoles" },
  company: { icon: Factory, label: "Entreprise", hint: "Je transforme en fertilisant" },
  buyer: { icon: Sprout, label: "Acheteur", hint: "J'achete du fertilisant" },
};

function isSelectableRole(value: string | null): value is SelectableRole {
  return value !== null && (SELECTABLE_ROLES as readonly string[]).includes(value);
}

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const roleFromUrl = searchParams.get("role");

  const [role, setRole] = useState<SelectableRole>(
    isSelectableRole(roleFromUrl) ? roleFromUrl : "supplier",
  );
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const session = await authApi.register({
        email,
        password,
        role,
        full_name: fullName,
        phone: phone.trim() === "" ? null : phone.trim(),
      });
      saveSession(session);
      toast.success("Compte cree. Bienvenue sur Circuvert !");
      router.push(DASHBOARD_BY_ROLE[session.user.role] ?? "/");
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Impossible de joindre le serveur.";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="w-full max-w-xl">
      <CardHeader>
        <Link href="/" className="font-heading text-xl font-semibold text-primary">
          Circuvert
        </Link>
        <CardTitle className="mt-4 text-2xl">Creer un compte</CardTitle>
        <CardDescription>Choisissez votre role, puis completez vos informations.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* ---- Choix du role ---- */}
          <fieldset className="space-y-3">
            <legend className="text-sm font-medium">Je suis</legend>
            <div className="grid gap-3 sm:grid-cols-3">
              {SELECTABLE_ROLES.map((value) => {
                const { icon: Icon, label, hint } = ROLE_CARDS[value];
                const selected = role === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setRole(value)}
                    aria-pressed={selected}
                    className={`rounded-lg border p-4 text-left transition-colors ${
                      selected
                        ? "border-primary bg-primary/10 ring-2 ring-primary/30"
                        : "border-border hover:bg-muted"
                    }`}
                  >
                    <Icon className="mb-2 size-5 text-primary" aria-hidden />
                    <span className="block text-sm font-medium">{label}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">{hint}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="full_name">Nom complet</Label>
              <Input
                id="full_name"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Farid Benali"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="vous@exemple.dz"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Telephone (optionnel)</Label>
              <Input
                id="phone"
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+213 6 61 00 00 00"
              />
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="password">Mot de passe</Label>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">8 caracteres minimum.</p>
            </div>
          </div>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Creation du compte..." : "Creer mon compte"}
          </Button>
        </form>

        <p className="mt-6 text-sm text-muted-foreground">
          Deja inscrit ?{" "}
          <Link href="/login" className="font-medium text-primary underline-offset-4 hover:underline">
            Se connecter
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default function RegisterPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-12">
      <Suspense fallback={null}>
        <RegisterForm />
      </Suspense>
    </main>
  );
}
