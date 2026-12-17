import { createPublicSupabase } from "@/lib/supabase/server";
import Link from "next/link";

export const revalidate = 600;

export default async function BrandsPage() {
  let brands: any[] = [];
  try {
    const { data } = await createPublicSupabase()
      .from("brands")
      .select("id,name,slug")
      .order("name")
      .limit(200);
    brands = data ?? [];
  } catch {}
  return (
    <div className="shell">
      <div className="page-title">
        <div className="eyebrow">Manufacturers</div>
        <h1>Explore brands</h1>
        <p>Browse the global smartphone catalogue by manufacturer.</p>
      </div>
      {brands.length ? (
        <div className="grid-phones" style={{ paddingBottom: 45 }}>
          {brands.map((b) => (
            <Link className="phone-card" href={`/phones?brand=${b.slug}`} key={b.id}>
              <span className="pill">Brand</span>
              <h3>{b.name}</h3>
              <span className="muted" style={{ fontSize: 12 }}>
                Explore devices →
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="notice">Brand data will appear after the TechAPI import has been run.</div>
      )}
    </div>
  );
}
