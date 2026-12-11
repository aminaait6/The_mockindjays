import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Check, Factory, Sprout, Wheat } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AuthShell } from "@/components/site/AuthShell";
import { wilayas } from "@/lib/mock-data";
import { pageHead } from "@/lib/seo";

const dashFor = { supplier: "/dashboard/supplier", company: "/dashboard/company", buyer: "/dashboard/buyer" } as const;

export const Route = createFileRoute("/register")({
  head: () => pageHead("Join DZ Circular", "Create your account and choose your role."),
  component: Register,
});

const roles = [
  { id: "supplier", icon: Wheat, title: "Agricultural waste supplier", text: "I sell palm, olive, manure or crop residues." },
  { id: "company", icon: Factory, title: "Transformation company", text: "I turn residues into fertilizers and amendments." },
  { id: "buyer", icon: Sprout, title: "Fertilizer buyer", text: "I buy local fertilizers for my crops." },
] as const;

function Register() {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2>(1);
  const [role, setRole] = useState<(typeof roles)[number]["id"] | null>(null);
  return (
    <AuthShell title={step === 1 ? "Choose your role" : "Create your account"} text={step === 1 ? "How will you take part in the circular loop?" : "A few details to get you started."}>
      {step === 1 ? (
        <div className="space-y-3">
          {roles.map((r) => (
            <button key={r.id} type="button" onClick={() => setRole(r.id)} className={`grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-3xl border p-4 text-left transition ${role === r.id ? "border-primary bg-accent/40" : "border-border hover:border-secondary"}`}>
              <span className="grid size-11 place-items-center rounded-full bg-primary text-primary-foreground"><r.icon className="size-5" /></span>
              <span className="min-w-0"><span className="block font-semibold">{r.title}</span><span className="block text-sm text-muted-foreground">{r.text}</span></span>
              {role === r.id && <Check className="size-5 text-secondary" />}
            </button>
          ))}
          <Button disabled={!role} className="mt-3 h-11 w-full rounded-full" onClick={() => setStep(2)}>Continue</Button>
          <p className="text-center text-sm text-muted-foreground">Already a member? <Link to="/login" className="font-semibold text-primary">Login</Link></p>
        </div>
      ) : (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); toast.success("Account created (demo)"); void navigate({ to: dashFor[role ?? "supplier"] }); }}>
          <div className="space-y-2"><Label htmlFor="name">Full name or company</Label><Input id="name" required className="h-11 rounded-full px-5" /></div>
          <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" type="email" required className="h-11 rounded-full px-5" /></div>
          <div className="space-y-2"><Label htmlFor="phone">Phone</Label><Input id="phone" placeholder="+213 …" className="h-11 rounded-full px-5" /></div>
          <div className="space-y-2"><Label>Wilaya</Label>
            <Select defaultValue="Biskra"><SelectTrigger className="h-11 rounded-full px-5"><SelectValue /></SelectTrigger><SelectContent>{wilayas.map((w) => <SelectItem key={w} value={w}>{w}</SelectItem>)}</SelectContent></Select>
          </div>
          <div className="space-y-2"><Label htmlFor="pw">Password</Label><Input id="pw" type="password" required className="h-11 rounded-full px-5" /></div>
          <div className="flex gap-2"><Button type="button" variant="outline" className="h-11 rounded-full" onClick={() => setStep(1)}>Back</Button><Button type="submit" className="h-11 flex-1 rounded-full">Create account</Button></div>
        </form>
      )}
    </AuthShell>
  );
}
