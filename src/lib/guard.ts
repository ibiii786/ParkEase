import { redirect } from "next/navigation";
import { currentUser, type SessionUser } from "./auth";
import type { Role } from "./config";

/** For server pages: the user, or a redirect to /login (or home if the role is wrong). */
export async function requirePage(next: string, ...roles: Role[]): Promise<SessionUser> {
  const u = await currentUser();
  if (!u) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (roles.length && !roles.includes(u.role)) redirect("/");
  return u;
}
