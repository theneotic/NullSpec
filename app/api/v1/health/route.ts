import { NextResponse } from "next/server";
import { createPublicSupabase } from "@/lib/supabase/server";

export async function GET() {
  const hasUrl = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const hasAnon = Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  if (!hasUrl || !hasAnon) {
    return NextResponse.json(
      { ok: false, db: "unconfigured", env: { supabaseUrl: hasUrl, supabaseAnonKey: hasAnon } },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const supabase = createPublicSupabase();
    const { error } = await supabase.from("brands").select("id", { head: true, count: "exact" });
    if (error) {
      return NextResponse.json(
        { ok: false, db: "error" },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      { ok: true, db: "connected", timestamp: new Date().toISOString() },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { ok: false, db: "unreachable" },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
