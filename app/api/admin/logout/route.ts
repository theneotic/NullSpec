import { NextRequest, NextResponse } from "next/server";
import { createSessionSupabase } from "@/lib/supabase/ssr-server";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createSessionSupabase();
    await supabase.auth.signOut();
  } catch {}
  return NextResponse.redirect(new URL("/", request.url), { status: 303 });
}
