import "server-only";
import { createServerClient } from "@insforge/sdk/ssr";

export class AuthenticationError extends Error {}
export class AuthorizationError extends Error {}

export interface AuthenticatedUser {
  id: string;
  email?: string;
  role: string;
}

export async function requireUser(request: Request): Promise<AuthenticatedUser> {
  const match = request.headers.get("authorization")?.match(/^Bearer (.+)$/i);
  if (!match) throw new AuthenticationError("An InsForge access token is required.");

  const client = createServerClient({ accessToken: match[1] });
  const { data, error } = await client.auth.getCurrentUser();

  if (error || !data?.user) {
    throw new AuthenticationError("The InsForge access token is invalid or expired.");
  }

  const { data: profile } = await client.database
    .from("users")
    .select("role")
    .eq("id", data.user.id)
    .single();

  return {
    id: data.user.id,
    email: data.user.email,
    role: profile?.role || "user",
  };
}

export async function requireAdmin(request: Request): Promise<AuthenticatedUser> {
  const user = await requireUser(request);
  if (user.role !== "admin") throw new AuthorizationError("An administrator account is required.");
  return user;
}
