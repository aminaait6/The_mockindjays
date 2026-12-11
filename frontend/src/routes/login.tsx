import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { AuthShell } from "@/components/site/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { roleHome, useAuth } from "@/lib/auth";
import { errorMessage } from "@/lib/api";
import { pageHead } from "@/lib/seo";
import { auth as t } from "@/lib/texts";

export const Route = createFileRoute("/login")({
  // The key is omitted rather than set to undefined, so a <Link to="/login">
  // elsewhere does not have to pass a `search` prop.
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => {
    const redirect = search["redirect"];
    return typeof redirect === "string" && redirect ? { redirect } : {};
  },
  head: () => pageHead(t.login.title, t.login.text),
  component: Login,
});

function Login() {
  const navigate = useNavigate();
  const { redirect } = Route.useSearch();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const signIn = useMutation({
    mutationFn: () => login(email.trim(), password),
    onSuccess: (role) => {
      toast.success(t.login.success);
      void navigate({ to: redirect ?? roleHome[role] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <AuthShell title={t.login.title} text={t.login.text}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          signIn.mutate();
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="email">{t.login.email}</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="vous@ferme.dz"
            className="h-12 rounded-full px-5"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">{t.login.password}</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="h-12 rounded-full px-5"
          />
        </div>
        <Button type="submit" className="h-12 w-full rounded-full" disabled={signIn.isPending}>
          {signIn.isPending ? t.login.pending : t.login.submit}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          {t.login.noAccount}{" "}
          <Link to="/register" className="font-semibold text-primary">
            {t.login.createAccount}
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
