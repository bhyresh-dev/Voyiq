import "server-only";

import { createHash } from "node:crypto";
import { insforge } from "./insforge";

const WINDOW_MS = 60_000;

async function consume(key: string, limit: number) {
  const now = Date.now();
  
  // Try to fetch existing rate limit
  const { data: existing, error } = await insforge.database
    .from("_security_rate_limits")
    .select("*")
    .eq("key", key)
    .single();

  if (error && error.code !== "PGRST116") {
    // If not found (PGRST116 is usually not found in PostgREST), proceed. But log others.
    console.warn("Rate limit fetch error:", error);
  }

  const windowStartedAt = existing?.window_started_at ? Number(existing.window_started_at) : now;
  const expired = now - windowStartedAt >= WINDOW_MS;
  const count = expired ? 0 : (existing?.count ?? 0);
  
  if (count >= limit) return false;

  await insforge.database.from("_security_rate_limits").upsert([{
    key: key,
    count: count + 1,
    window_started_at: expired ? now : windowStartedAt
  }]);

  return true;
}

export async function enforceTripGenerationRateLimit(request: Request, uid: string) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || request.headers.get("x-real-ip") || "unknown";
  const ipHash = createHash("sha256").update(ip).digest("hex").slice(0, 32);
  const [userAllowed, ipAllowed] = await Promise.all([
    consume(`trip-user-${uid}`, 10),
    consume(`trip-ip-${ipHash}`, 30),
  ]);
  return userAllowed && ipAllowed;
}
