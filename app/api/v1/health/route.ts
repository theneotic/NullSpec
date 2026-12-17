import { NextResponse } from "next/server";
import { createPublicSupabase } from "@/lib/supabase/server";

export async function GET() {
  const configured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
  if (!configured) {
    return NextResponse.json({ status: "degraded", database: "not_configured" }, { status: 503 });
  }
  try {
    const { error } = await createPublicSupabase().from("brands").select("id").limit(1);
    if (error) throw error;
    return NextResponse.json({
      status: "ok",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json({ status: "degraded", database: "unavailable" }, { status: 503 });
  }
}
