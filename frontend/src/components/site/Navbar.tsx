import { Link } from "@tanstack/react-router";
import { Menu, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { Logo } from "./Logo";
import { useCart } from "@/lib/cart";

const links = [
  { to: "/", label: "Home" },
  { to: "/how-it-works", label: "How It Works" },
  { to: "/waste", label: "Agricultural Waste" },
  { to: "/fertilizers", label: "Fertilizers" },
  { to: "/about", label: "About Us" },
] as const;

export function Navbar() {
  const { count } = useCart();
  return (
    <header className="fixed inset-x-0 top-4 z-50 px-4">
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-4 rounded-full border border-border/70 bg-card/85 px-4 py-2.5 shadow-soft backdrop-blur-md">
        <Logo />
        <ul className="hidden items-center gap-1 lg:flex">
          {links.map((l) => (
            <li key={l.to}>
              <Link
                to={l.to}
                activeOptions={{ exact: true }}
                className="rounded-full px-3.5 py-2 text-sm font-medium text-foreground/75 transition-colors hover:text-primary data-[status=active]:bg-accent/60 data-[status=active]:text-primary"
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-1.5">
          <Link to="/cart" className="relative rounded-full p-2 text-foreground/75 hover:text-primary" aria-label="Cart">
            <ShoppingBag className="size-5" />
            {count > 0 && <span className="absolute -right-0.5 -top-0.5 grid size-4 place-items-center rounded-full bg-golden text-[10px] font-bold text-primary-foreground">{count}</span>}
          </Link>
          <Button asChild variant="ghost" className="hidden rounded-full sm:inline-flex"><Link to="/login">Login</Link></Button>
          <Button asChild className="hidden rounded-full px-5 sm:inline-flex"><Link to="/register">Get Started</Link></Button>
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="rounded-full lg:hidden" aria-label="Open menu"><Menu /></Button>
            </SheetTrigger>
            <SheetContent className="bg-background">
              <SheetTitle className="px-4 pt-4"><Logo /></SheetTitle>
              <div className="flex flex-col gap-1 p-4">
                {links.map((l) => (
                  <Link key={l.to} to={l.to} className="rounded-xl px-3 py-3 font-medium hover:bg-muted">{l.label}</Link>
                ))}
                <Link to="/login" className="rounded-xl px-3 py-3 font-medium hover:bg-muted">Login</Link>
                <Button asChild className="mt-3 rounded-full"><Link to="/register">Get Started</Link></Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    </header>
  );
}
