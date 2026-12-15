import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { ZodError } from "zod";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public extra: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

export const ok = (data: unknown, status = 200) => NextResponse.json(data, { status });

/** Wrap a route handler: turns thrown errors into JSON responses with the right status code. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof ApiError) return NextResponse.json({ error: e.message, ...e.extra }, { status: e.status });
      if (e instanceof ZodError) {
        const first = e.issues[0];
        return NextResponse.json(
          { error: first ? `${first.path.join(".") || "input"}: ${first.message}` : "Invalid input" },
          { status: 400 },
        );
      }
      const code = (e as { code?: number }).code;
      if (code === 11000) return NextResponse.json({ error: "That value already exists." }, { status: 409 });
      if (code === 121) return NextResponse.json({ error: "Rejected by database validation rules." }, { status: 400 });
      console.error(e);
      return NextResponse.json({ error: "Something went wrong on the server." }, { status: 500 });
    }
  };
}

export function oid(id: string | undefined | null, what = "id"): ObjectId {
  if (!id || !ObjectId.isValid(id)) throw new ApiError(400, `Invalid ${what}.`);
  return new ObjectId(id);
}
