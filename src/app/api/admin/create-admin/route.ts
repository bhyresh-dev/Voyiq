import { NextResponse } from "next/server";
import { AuthenticationError, AuthorizationError, requireAdmin } from "@/lib/serverAuth";
import { insforge } from "@/lib/insforge";

export async function POST(request: Request) {
  try {
    await requireAdmin(request);
  } catch (error) {
    const status = error instanceof AuthenticationError ? 401 : 403;
    const message = error instanceof AuthorizationError || error instanceof AuthenticationError
      ? error.message
      : "Admin authorization failed.";
    return NextResponse.json({ success: false, error: message }, { status });
  }

  if (Number(request.headers.get("content-length") || 0) > 10_000) {
    return NextResponse.json({ success: false, error: "Request body is too large." }, { status: 413 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON body." }, { status: 400 });
  }

  const data = body as Record<string, unknown>;
  const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
  const password = typeof data.password === "string" ? data.password : "";
  const username = typeof data.username === "string" ? data.username.trim() : "";
  
  if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 8 || username.length < 2 || username.length > 80) {
    return NextResponse.json(
      { success: false, error: "A valid email, username, and password of at least 8 characters are required." },
      { status: 400 },
    );
  }

  let createdUid: string | null = null;
  try {
    // Create the auth user and admin profile row.
    const { data: authData, error: authError } = await insforge.auth.signUp({
      email,
      password,
      name: username
    });

    if (authError || !authData?.user) throw authError || new Error("User creation failed");
    createdUid = authData.user.id;

    // The user's row in public.users should be inserted as well.
    const { error: dbError } = await insforge.database.from("users").insert([{
      id: createdUid,
      email: email,
      username: username,
      role: "admin",
    }]);

    if (dbError) throw dbError;

    return NextResponse.json({ success: true, uid: createdUid }, { status: 201 });
  } catch (error) {
    if (createdUid) await insforge.database.from("users").delete().eq("id", createdUid);
    console.error("Admin account creation failed:", error);
    return NextResponse.json({ success: false, error: "Unable to create administrator account." }, { status: 500 });
  }
}
