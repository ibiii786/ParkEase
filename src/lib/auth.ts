import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { ObjectId } from "mongodb";
import { cols } from "./db";
import { ApiError } from "./http";
import type { Role } from "./config";

export const SESSION_COOKIE = "pe_session";
const SESSION_DAYS = 7;

function secret() {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 16) throw new Error("JWT_SECRET must be set (at least 16 characters).");
  return new TextEncoder().encode(s);
}

export { hashPassword, verifyPassword } from "./password";

export async function createSession(userId: ObjectId, role: Role) {
  const token = await new SignJWT({ role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId.toHexString())
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secret());
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 3600,
  });
}

export async function clearSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

export interface SessionUser {
  _id: ObjectId;
  id: string;
  name: string;
  email: string;
  role: Role;
  assignedLotId: ObjectId | null;
}

/** The logged-in user, read fresh from the database (so role changes apply at once), or null. */
export async function currentUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (!payload.sub || !ObjectId.isValid(payload.sub)) return null;
    const { users } = await cols();
    const u = await users.findOne({ _id: new ObjectId(payload.sub) }, { projection: { passwordHash: 0 } });
    if (!u) return null;
    return {
      _id: u._id,
      id: u._id.toHexString(),
      name: u.name,
      email: u.email,
      role: u.role,
      assignedLotId: u.assignedLotId ?? null,
    };
  } catch {
    return null;
  }
}

/** For API routes: the logged-in user, or a 401/403 error. */
export async function requireUser(...roles: Role[]): Promise<SessionUser> {
  const u = await currentUser();
  if (!u) throw new ApiError(401, "Please log in.");
  if (roles.length && !roles.includes(u.role)) throw new ApiError(403, "You don't have access to this.");
  return u;
}
