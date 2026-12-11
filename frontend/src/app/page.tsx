import Link from "next/link";
import { ArrowRight, Factory, Sprout, Tractor } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const roles = [
  {
    href: "/register?role=supplier",
    icon: Tractor,
    title: "Je vends mes dechets",
    description:
      "Palmes de dattier, grignons d'olive, fumier : publiez ce que vous avez au lieu de le bruler.",
    cta: "Devenir fournisseur",
  },
  {
    href: "/register?role=company",
    icon: Factory,
    title: "Je transforme",
    description:
      "Achetez la matiere premiere pres de chez vous et vendez votre fertilisant organique.",
    cta: "Inscrire mon entreprise",
  },
  {
    href: "/register?role=buyer",
    icon: Sprout,
    title: "J'achete du fertilisant",
    description:
      "Trouvez le fertilisant adapte a votre culture et a votre sol, recommande par l'IA.",
    cta: "Trouver un fertilisant",
  },
];

export default function HomePage() {
  return (
    <main className="flex-1">
      {/* ---- En-tete ---- */}
      <header className="border-b border-border/60">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <span className="font-heading text-2xl font-semibold text-primary">Circuvert</span>
          <nav className="flex items-center gap-2">
            <Button asChild variant="ghost">
              <Link href="/login">Se connecter</Link>
            </Button>
            <Button asChild>
              <Link href="/register">Creer un compte</Link>
            </Button>
          </nav>
        </div>
      </header>

      {/* ---- Hero ---- */}
      <section className="mx-auto max-w-6xl px-6 py-16 md:py-24">
        <p className="mb-4 font-mono text-xs uppercase tracking-[0.2em] text-secondary">
          Agriculture circulaire · Algerie
        </p>
        <h1 className="max-w-3xl text-4xl font-semibold leading-tight text-primary md:text-6xl">
          De la palme au champ, plus rien ne se perd.
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-muted-foreground">
          Circuvert relie les agriculteurs qui produisent des dechets agricoles, les entreprises qui
          les transforment en fertilisant organique, et les agriculteurs qui en ont besoin — avec une
          recommandation IA adaptee a chaque culture et chaque wilaya.
        </p>
      </section>

      {/* ---- Les trois roles ---- */}
      <section className="mx-auto max-w-6xl px-6 pb-20">
        <h2 className="mb-8 text-2xl font-semibold">Quel est votre role ?</h2>
        <div className="grid gap-6 md:grid-cols-3">
          {roles.map(({ href, icon: Icon, title, description, cta }) => (
            <Card key={href} className="flex flex-col">
              <CardHeader>
                <div className="mb-3 flex size-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="size-5" aria-hidden />
                </div>
                <CardTitle className="text-xl">{title}</CardTitle>
                <CardDescription>{description}</CardDescription>
              </CardHeader>
              <CardContent className="mt-auto">
                <Button asChild className="w-full">
                  <Link href={href}>
                    {cta}
                    <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <footer className="border-t border-border/60 py-8">
        <div className="mx-auto max-w-6xl px-6 text-sm text-muted-foreground">
          Circuvert — prototype hackathon 24h. Aucune transaction reelle.
        </div>
      </footer>
    </main>
  );
}
