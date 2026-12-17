import { NextResponse, type NextRequest } from "next/server";

import { callables, verifyIdToken } from "@/lib/server/functions";

/**
 * نفس بروتوكول Firebase callable (https://firebase.google.com/docs/functions/callable-reference)،
 * عشان httpsCallableFromURL في التطبيق واللوحة يشتغل زي ما هو:
 * POST {data} + Authorization: Bearer <ID token> ← {result} أو {error: {status, message, details}}
 */
type Name = keyof typeof callables;

const HTTP: Record<string, number> = {
  "invalid-argument": 400, "failed-precondition": 400, "out-of-range": 400, unauthenticated: 401,
  "permission-denied": 403, "not-found": 404, "already-exists": 409, aborted: 409,
  "resource-exhausted": 429, cancelled: 499, unimplemented: 501, unavailable: 503, "deadline-exceeded": 504,
};

function fail(code: string, message: string, details?: unknown) {
  return NextResponse.json(
    { error: { status: code.toUpperCase().replace(/-/g, "_"), message, ...(details !== undefined ? { details } : {}) } },
    { status: HTTP[code] ?? 500 },
  );
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ name: string }> }) {
  const { name } = await ctx.params;
  if (!Object.hasOwn(callables, name)) return fail("not-found", "NOT_FOUND");

  let body: { data?: unknown };
  try {
    body = await req.json();
  } catch {
    return fail("invalid-argument", "Bad Request");
  }

  let auth: { uid: string; token: Record<string, unknown> } | undefined;
  const header = req.headers.get("authorization") ?? "";
  if (header.startsWith("Bearer ")) {
    try {
      const token = await verifyIdToken(header.slice(7));
      auth = { uid: token.uid, token: token as unknown as Record<string, unknown> };
    } catch {
      return fail("unauthenticated", "UNAUTHENTICATED");
    }
  }

  try {
    const fn = callables[name as Name] as unknown as { run: (req: unknown) => Promise<unknown> };
    const result = await fn.run({ data: body?.data ?? null, auth, rawRequest: req, acceptsStreaming: false });
    return NextResponse.json({ result: result ?? null });
  } catch (e) {
    const err = e as { httpErrorCode?: { canonicalName?: string }; code?: string; message?: string; details?: unknown };
    // HttpsError: code زي "not-found" وdetails فيها كود الخطأ بتاعنا
    if (typeof err?.code === "string" && err.httpErrorCode) return fail(err.code, err.message ?? err.code, err.details);
    console.error(`fn ${name} failed`, e);
    return fail("internal", "INTERNAL");
  }
}
