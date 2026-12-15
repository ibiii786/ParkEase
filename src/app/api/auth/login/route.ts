import { z } from "zod";
import { createSession, verifyPassword } from "@/lib/auth";
import { cols } from "@/lib/db";
import { ApiError, handle, ok } from "@/lib/http";

const Body = z.object({ email: z.string().trim().toLowerCase(), password: z.string().min(1) });

export const POST = handle(async (req: Request) => {
  const { email, password } = Body.parse(await req.json());
  const { users } = await cols();
  const u = await users.findOne({ email });
  if (!u || !(await verifyPassword(password, u.passwordHash))) throw new ApiError(401, "Wrong email or password.");
  await createSession(u._id, u.role);
  return ok({ id: u._id, name: u.name, role: u.role });
});
