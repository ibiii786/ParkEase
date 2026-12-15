"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "./ui";

export function NavLinks({ links }: { links: { href: string; label: string }[] }) {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" || path.startsWith("/lots") : path.startsWith(href));
  return (
    <nav className="hidden flex-1 items-center gap-0.5 md:flex">
      {links.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className={cx(
            "relative rounded-full px-3.5 py-1.5 text-sm transition",
            active(l.href) ? "bg-ink-900 font-semibold text-white" : "text-slate-600 hover:bg-slate-100 hover:text-ink-900",
          )}
        >
          {l.label}
          {active(l.href) && <span className="absolute -bottom-[3px] left-1/2 h-[3px] w-4 -translate-x-1/2 rounded-full bg-signal-400" />}
        </Link>
      ))}
    </nav>
  );
}
