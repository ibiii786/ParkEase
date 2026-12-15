import { ObjectId } from "mongodb";
import { z } from "zod";
import { createSession, hashPassword } from "@/lib/auth";
import { cols } from "@/lib/db";
import { ApiError, handle, ok } from "@/lib/http";

const Body = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.email().trim().toLowerCase(),
  phone: z.string().trim().max(20).optional(),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
});

export const POST = handle(async (req: Request) => {
  const body = Body.parse(await req.json());
  const { users } = await cols();
  if (await users.findOne({ email: body.email })) throw new ApiError(409, "An account with this email already exists.");
  const _id = new ObjectId();
  await users.insertOne({
    _id,
    name: body.name,
    email: body.email,
    phone: body.phone,
    passwordHash: await hashPassword(body.password),
    role: "driver",
    assignedLotId: null,
    createdAt: new Date(),
  });
  await createSession(_id, "driver");
  return ok({ id: _id, name: body.name, role: "driver" }, 201);
});
