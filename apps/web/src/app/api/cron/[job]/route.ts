import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

import { cronJobs } from "@/lib/server/functions";

/**
 * المهام المجدولة (بدل Cloud Scheduler): GitHub Actions بينادي
 * POST /api/cron/<job> بـ Authorization: Bearer $CRON_SECRET (.github/workflows/cron.yml)
 */
function authorized(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const got = req.headers.get("authorization") ?? "";
  if (!secret || secret.length < 16) return false;
  const a = Buffer.from(got);
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ job: string }> }) {
  if (!authorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { job } = await ctx.params;
  if (!Object.hasOwn(cronJobs, job)) return NextResponse.json({ error: "not found" }, { status: 404 });
  try {
    const result = await cronJobs[job as keyof typeof cronJobs]();
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    console.error(`cron ${job} failed`, e);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
