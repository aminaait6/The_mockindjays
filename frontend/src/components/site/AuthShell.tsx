/**
 * The frame of the sign-in and sign-up pages: the form left, a photo right.
 *
 * The photo is the real one from public/img/auth, not an illustration, and it
 * carries no text of its own — the panel is decoration, so it is `alt=""` and
 * the page reads the same without it. On a phone the column disappears
 * entirely rather than shrinking to a stripe.
 */

import type { ReactNode } from "react";

import { LanguageSwitch } from "./LanguageSwitch";
import { Logo } from "./Logo";
import { images } from "@/lib/images";

export function AuthShell({
  title,
  text,
  children,
}: {
  title: string;
  text?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-2">
      <div className="flex flex-col p-6 md:p-10">
        <div className="flex items-center justify-between gap-3">
          <Logo />
          <LanguageSwitch />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <h1 className="font-display text-3xl font-semibold text-primary md:text-4xl">{title}</h1>
          {text ? <p className="mt-2 text-muted-foreground">{text}</p> : null}
          <div className="mt-8">{children}</div>
        </div>
      </div>
      <div className="relative hidden p-3 lg:block">
        <div className="relative size-full overflow-hidden rounded-[2.5rem]">
          <img src={images.auth} alt="" className="absolute inset-0 size-full object-cover" />
          {/* A light wash, so the photo stays a photo and the panel still
              reads as part of the page rather than a window cut into it. */}
          <div className="absolute inset-0 bg-linear-to-t from-primary/45 via-primary/10 to-transparent" />
        </div>
      </div>
    </div>
  );
}
