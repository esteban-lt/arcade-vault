import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

const SUCCESS_PATH = "/games";
const FAILURE_PATH = "/auth?error=oauth";

// Google and GitHub send the player back here (through Supabase) with a one-time `code`.
// Exchanging it for a session (PKCE) writes the session cookies before redirecting.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");

  // A cancelled consent screen arrives with `error` instead of `code`.
  if (!code || searchParams.has("error")) {
    return NextResponse.redirect(new URL(FAILURE_PATH, origin));
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  return NextResponse.redirect(new URL(error ? FAILURE_PATH : SUCCESS_PATH, origin));
}
