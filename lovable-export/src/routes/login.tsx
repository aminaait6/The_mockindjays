import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthShell } from "@/components/site/AuthShell";
import { pageHead } from "@/lib/seo";

const dashFor = { supplier: "/dashboard/supplier", company: "/dashboard/company", buyer: "/dashboard/buyer" } as const;

export const Route = createFileRoute("/login")({
  head: () => pageHead("Login", "Sign in to DZ Circular."),
  component: Login,
});

function Login() {
  const navigate = useNavigate();
  const [role, setRole] = useState<"supplier" | "company" | "buyer">("supplier");
  return (
    <AuthShell title="Welcome back" text="Sign in to your DZ Circular account.">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); toast.success("Signed in (demo)"); void navigate({ to: dashFor[role] }); }}>
        <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" type="email" required placeholder="you@ferme.dz" className="h-11 rounded-full px-5" /></div>
        <div className="space-y-2"><Label htmlFor="pw">Password</Label><Input id="pw" type="password" required className="h-11 rounded-full px-5" /></div>
        <div className="space-y-2">
          <Label>Open dashboard as (demo)</Label>
          <div className="grid grid-cols-3 gap-2">
            {(["supplier", "company", "buyer"] as const).map((r) => (
              <button type="button" key={r} onClick={() => setRole(r)} className={`rounded-full border px-3 py-2 text-sm capitalize ${role === r ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>{r}</button>
            ))}
          </div>
        </div>
        <Button type="submit" className="h-11 w-full rounded-full">Sign in</Button>
        <p className="text-center text-sm text-muted-foreground">New here? <Link to="/register" className="font-semibold text-primary">Create an account</Link></p>
      </form>
    </AuthShell>
  );
}
