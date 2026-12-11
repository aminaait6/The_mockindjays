import type { ReactNode } from "react";

import { Logo } from "./Logo";
import { images } from "@/lib/images";
import { auth } from "@/lib/texts";

export function AuthShell({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-2">
      <div className="flex flex-col p-6 md:p-10">
        <Logo />
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <h1 className="font-display text-3xl font-semibold text-primary md:text-4xl">{title}</h1>
          <p className="mt-2 text-muted-foreground">{text}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
      <div className="relative hidden p-3 lg:block">
        <div className="relative size-full overflow-hidden rounded-[2.5rem]">
          <img src={images.hero} alt="" className="absolute inset-0 size-full object-cover" />
          <div className="absolute inset-0 bg-hero-overlay" />
          <p className="absolute bottom-10 left-10 right-10 font-display text-3xl text-primary-foreground">
            {auth.quote}
          </p>
        </div>
      </div>
    </div>
  );
}
