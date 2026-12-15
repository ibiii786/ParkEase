import Link from "next/link";
import { currentUser } from "@/lib/auth";
import { NavUserMenu } from "./NavUserMenu";

export async function Navbar() {
  const user = await currentUser();
  const links: { href: string; label: string }[] = [{ href: "/", label: "Find parking" }];
  if (user?.role === "driver" || user?.role === "admin") links.push({ href: "/bookings", label: "My bookings" }, { href: "/vehicles", label: "Vehicles" });
  if (user?.role === "attendant" || user?.role === "admin") links.push({ href: "/staff", label: "Attendant" });
  if (user?.role === "admin") links.push({ href: "/admin", label: "Admin" });

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold text-slate-900">
          <span className="grid h-7 w-7 place-items-center rounded-md bg-emerald-600 text-sm font-bold text-white">P</span>
          ParkEase
        </Link>
        <nav className="hidden flex-1 items-center gap-1 sm:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-md px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <NavUserMenu name={user.name} role={user.role} links={links} />
          ) : (
            <>
              <Link href="/login" className="rounded-md px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100">Log in</Link>
              <Link href="/register" className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700">Sign up</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
