import { createClient } from "@insforge/sdk";

const insforgeUrl = process.env.NEXT_PUBLIC_INSFORGE_URL as string;
const insforgeKey = process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY as string;

if (!insforgeUrl || !insforgeKey) {
  console.warn("InsForge URL or Anon Key is missing in environment variables.");
}

export const insforge = createClient({
  baseUrl: insforgeUrl,
  anonKey: insforgeKey,
});

/** Returns the user's JWT for Authorization headers on app API routes. */
export async function getAccessToken(): Promise<string> {
  const { data, error } = await insforge.auth.getCurrentUser();
  if (error || !data?.user) {
    throw new Error("Your session expired. Please sign in again.");
  }

  const authHeader = insforge.getHttpClient().getHeaders()["Authorization"];
  const token = authHeader?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) {
    throw new Error("Your session expired. Please sign in again.");
  }

  return token;
}
