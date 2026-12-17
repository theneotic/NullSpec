import Link from "next/link";
import { ArrowRight, ShieldCheck, GitCompareArrows, Globe2 } from "lucide-react";
import { SearchForm } from "@/components/search-form";
import { PhoneCard } from "@/components/phone-card";
import { getPhones } from "@/lib/phones";

export const revalidate = 300;

export default async function HomePage() {
  const phones = await getPhones({ sort: "recent", limit: 8 });
  return (
    <>
      <section className="hero">
        <div className="shell">
          <div className="eyebrow">Independent smartphone intelligence</div>
          <h1>Find the phone that<br /><span style={{ color: "#3457e5" }}>fits your world.</span></h1>
          <p>Compare detailed specifications, explore performance and make smarter buying decisions across global markets.</p>
          <SearchForm />
          <div style={{ display: "flex", gap: 18, flexWrap: "wrap", marginTop: 19, color: "#667085", fontSize: 11, fontWeight: 700 }}>
            <span>✓ Detailed specifications</span><span>✓ Side-by-side comparisons</span><span>✓ Source transparency</span>
          </div>
        </div>
      </section>

      <section className="shell section">
        <div className="section-head">
          <div><div className="eyebrow">Explore devices</div><h2>Recently added smartphones</h2></div>
          <Link href="/phones" style={{ color: "#3457e5", fontSize: 13, fontWeight: 700 }}>View all phones <ArrowRight size={14} style={{ display: "inline" }} /></Link>
        </div>
        {phones.length ? <div className="grid-phones">{phones.slice(0, 8).map(phone => <PhoneCard key={phone.id} phone={phone} />)}</div> : (
          <div className="notice">Your phone catalogue is ready for import. Configure Supabase, apply the migrations, then run <code>npm run import:techapi</code>. Until then, the live catalogue is empty.</div>
        )}
        <div className="feature-strip">
          <div className="feature"><GitCompareArrows size={22} color="#3457e5" /><strong>Compare without the clutter</strong><span>See the differences that matter across display, camera, battery and performance.</span></div>
          <div className="feature"><ShieldCheck size={22} color="#16a36a" /><strong>Know where data comes from</strong><span>Source and verification status are stored with imported specifications.</span></div>
          <div className="feature"><Globe2 size={22} color="#7c54d8" /><strong>Built for global markets</strong><span>Regional variants, retailer offers and currencies can be tracked independently.</span></div>
        </div>
      </section>
    </>
  );
}
