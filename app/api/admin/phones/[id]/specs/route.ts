import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser } from "@/lib/admin-auth";
import { jsonError } from "@/lib/api-utils";

const specsPatchSchema = z.object({
  starting_price: z.number().min(0).nullable().optional(),
  currency: z.enum(["INR", "USD", "EUR", "GBP"]).optional(),
  ram_gb: z.number().int().min(1).max(64).nullable().optional(),
  storage_gb: z.number().int().min(4).max(4096).nullable().optional(),
  battery_mah: z.number().int().min(500).max(30000).nullable().optional(),
  display_size: z.number().min(2).max(15).nullable().optional(),
  refresh_rate: z.number().int().min(30).max(240).nullable().optional(),
  chipset: z.string().trim().max(120).nullable().optional(),
  os: z.string().trim().max(80).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminUser();
  if (!auth.ok) {
    return jsonError(auth.error, auth.status);
  }

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = specsPatchSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid spec update payload", 400);
  }

  const updates = parsed.data;
  if (Object.keys(updates).length === 0) {
    return jsonError("No fields provided", 400);
  }

  const { data, error } = await auth.supabase
    .from("phones")
    .update(updates)
    .eq("id", id)
    .select("id, slug, starting_price, currency, ram_gb, storage_gb, battery_mah, display_size, refresh_rate, chipset, os")
    .single();

  if (error || !data) {
    return jsonError("Failed to update phone specs", 500);
  }

  await auth.supabase.from("admin_audit_log").insert({
    actor_user_id: auth.user.id,
    action: "update_phone_specs",
    target_table: "phones",
    target_id: id,
    diff_json: updates,
  });

  return NextResponse.json({ phone: data });
}
