import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser } from "@/lib/admin-auth";
import { jsonError } from "@/lib/api-utils";
import { safeHttpUrl } from "@/lib/url";

const priceInputSchema = z.object({
  phone_id: z.string().uuid(),
  retailer_name: z.string().trim().min(1).max(80),
  retailer_id: z.string().trim().max(60).optional(),
  region_code: z.string().trim().min(2).max(5).default("IN"),
  currency: z.enum(["INR", "USD", "EUR", "GBP"]).default("INR"),
  price: z.number().positive(),
  affiliate_url: z.string().trim().max(500).nullable().optional(),
  variant_id: z.string().uuid().nullable().optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireAdminUser();
  if (!auth.ok) {
    return jsonError(auth.error, auth.status);
  }

  const body = await req.json().catch(() => null);
  const parsed = priceInputSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid price payload", 400);
  }

  const now = new Date().toISOString();
  const safeUrl = parsed.data.affiliate_url
    ? safeHttpUrl(parsed.data.affiliate_url)
    : null;

  const { data: priceRow, error } = await auth.supabase
    .from("prices")
    .insert({
      phone_id: parsed.data.phone_id,
      retailer_name: parsed.data.retailer_name,
      retailer_id: parsed.data.retailer_id ?? parsed.data.retailer_name.toLowerCase().replace(/\s+/g, "-"),
      region_code: parsed.data.region_code.toUpperCase(),
      currency: parsed.data.currency,
      price: parsed.data.price,
      affiliate_url: safeUrl,
      variant_id: parsed.data.variant_id ?? null,
      checked_at: now,
      is_stale: false,
    })
    .select("*")
    .single();

  if (error || !priceRow) {
    return jsonError("Failed to record price", 500);
  }

  await auth.supabase.from("price_history").insert({
    phone_id: parsed.data.phone_id,
    retailer_id: priceRow.retailer_id,
    region_code: priceRow.region_code,
    variant_id: priceRow.variant_id,
    currency: priceRow.currency,
    price: priceRow.price,
    recorded_at: now,
  });

  await auth.supabase.from("admin_audit_log").insert({
    actor_user_id: auth.user.id,
    action: "record_retailer_price",
    target_table: "prices",
    target_id: priceRow.id,
    diff_json: {
      phone_id: parsed.data.phone_id,
      retailer_name: parsed.data.retailer_name,
      price: parsed.data.price,
      currency: parsed.data.currency,
    },
  });

  return NextResponse.json({ price: priceRow }, { status: 201 });
}
