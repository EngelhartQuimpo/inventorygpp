import { timingSafeEqual } from "node:crypto";
import { adjustMonthlyMinMax } from "../../../../lib/inventory/monthly-adjustment";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

function hasValidCronSecret(request) {
  const configuredSecret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization");
  if (!configuredSecret || !authorization?.startsWith("Bearer ")) return false;

  const provided = Buffer.from(authorization.slice(7));
  const expected = Buffer.from(configuredSecret);
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}

export async function GET(request) {
  if (!hasValidCronSecret(request)) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  if (!process.env.DATABASE_URL) {
    return Response.json({ error: "Database is not configured." }, { status: 503 });
  }

  try {
    const result = await adjustMonthlyMinMax();
    return Response.json(result);
  } catch (error) {
    console.error("Monthly Min-Max adjustment failed:", error);
    return Response.json({ error: "Monthly adjustment failed." }, { status: 500 });
  }
}
