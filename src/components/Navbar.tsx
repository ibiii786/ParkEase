import Link from "next/link";
import { currentUser } from "@/lib/auth";
import { NavUserMenu } from "./NavUserMenu";
import { NavLinks } from "./NavLinks";
import { Logo } from "./ui";

export async function Navbar() {
  const user = await currentUser();
  const links: { href: string; label: string }[] = [{ href: "/", label: "Find parking" }];
  if (user?.role === "driver" || user?.role === "admin") links.push({ href: "/bookings", label: "My bookings" }, { href: "/vehicles", label: "Vehicles" });
  if (user?.role === "attendant" || user?.role === "admin") links.push({ href: "/staff", label: "Attendant" });
  if (user?.role === "admin") links.push({ href: "/admin", label: "Admin" });

  return (
    <header className="sticky top-0 z-30 px-3 pt-3">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 rounded-full border border-white/60 bg-white/75 pl-3 pr-2 shadow-[0_10px_30px_-18px_rgb(14_18_24/0.5)] backdrop-blur-xl">
        <Link href="/" className="flex items-center gap-2.5 font-display text-[19px] font-bold tracking-tight text-ink-900">
          <Logo />
          Park<span className="-ml-2.5 text-signal-600">Ease</span>
        </Link>
        <NavLinks links={links} />
        <div className="ml-auto flex items-center gap-1.5">
          {user ? (
            <NavUserMenu name={user.name} role={user.role} links={links} />
          ) : (
            <>
              <Link href="/login" className="rounded-full px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">Log in</Link>
              <Link href="/register" className="rounded-full bg-ink-900 px-4 py-2 text-sm font-semibold text-white hover:bg-ink-700">Get started</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
