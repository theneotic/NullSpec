import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser } from "@/lib/admin-auth";
import { jsonError } from "@/lib/api-utils";

const verifySchema = z.object({
  verification_status: z.enum(["verified", "reported", "unverified"]).optional(),
  is_published: z.boolean().optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminUser();
  if (!auth.ok) {
    return jsonError(auth.error, auth.status);
  }

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid payload", 400);
  }

  const updates: Record<string, unknown> = {};
  if (parsed.data.verification_status !== undefined) {
    updates.verification_status = parsed.data.verification_status;
    if (parsed.data.verification_status === "verified") {
      updates.verified_at = new Date().toISOString();
    }
  }
  if (parsed.data.is_published !== undefined) {
    updates.is_published = parsed.data.is_published;
    if (parsed.data.is_published) {
      updates.published_at = new Date().toISOString();
    }
  }

  if (Object.keys(updates).length === 0) {
    return jsonError("No fields to update", 400);
  }

  const { data, error } = await auth.supabase
    .from("phones")
    .update(updates)
    .eq("id", id)
    .select("id, slug, verification_status, is_published, verified_at, published_at")
    .single();

  if (error || !data) {
    return jsonError("Failed to update phone verification", 500);
  }

  await auth.supabase.from("admin_audit_log").insert({
    actor_user_id: auth.user.id,
    action: "verify_or_publish_phone",
    target_table: "phones",
    target_id: id,
    diff_json: updates,
  });

  return NextResponse.json({ phone: data });
}
