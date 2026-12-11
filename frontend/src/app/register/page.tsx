"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { toast } from "sonner";

import { ApiError, authApi, saveSession } from "@/lib/api";
import { DASHBOARD_BY_ROLE } from "@/lib/routes";
import { SELECTABLE_ROLES, type SelectableRole } from "@/lib/types";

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
    <form onSubmit={handleSubmit}>
      <div>
        <label htmlFor="role">Je suis</label>
        <select
          id="role"
          value={role}
          onChange={(e) => setRole(e.target.value as SelectableRole)}
        >
          {SELECTABLE_ROLES.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="full_name">Nom complet</label>
        <input
          id="full_name"
          required
          minLength={2}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
        />
      </div>

      <div>
        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>

      <div>
        <label htmlFor="phone">Telephone (optionnel)</label>
        <input
          id="phone"
          type="tel"
          autoComplete="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
      </div>

      <div>
        <label htmlFor="password">Mot de passe</label>
        <input
          id="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>

      {error && <p role="alert">{error}</p>}

      <button type="submit" disabled={loading}>
        {loading ? "Creation du compte..." : "Creer mon compte"}
      </button>
    </form>
  );
}

export default function RegisterPage() {
  return (
    <main>
      {/* TODO: UI */}
      <h1>Creer un compte</h1>
      <Suspense fallback={null}>
        <RegisterForm />
      </Suspense>
      <p>
        <Link href="/login">Se connecter</Link>
      </p>
    </main>
  );
}
