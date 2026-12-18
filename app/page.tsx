import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SearchForm } from "@/components/search-form";
import { PhoneCard } from "@/components/phone-card";
import { getPhones } from "@/lib/phones";

export const revalidate = 300;

const QUICK_SEARCHES = [
  { label: "Realme", href: "/phones?q=realme" },
  { label: "Galaxy", href: "/phones?q=galaxy" },
  { label: "iPhone", href: "/phones?q=iphone" },
  { label: "Pixel", href: "/phones?q=pixel" },
  { label: "OnePlus", href: "/phones?q=oneplus" },
  { label: "Redmi", href: "/phones?q=redmi" },
];

export default async function HomePage() {
  const phones = await getPhones({ sort: "recent", limit: 8 });
  return (
    <>
      <section className="hero">
        <div className="shell hero-grid">
          <div>
            <div className="eyebrow">Smartphone Spec Index</div>
            <h1>Compare real phone specs, side by side.</h1>
            <p>
              51,500+ devices indexed with Spec Scores, hardware differences, and source attribution.
            </p>
            <SearchForm />
          </div>

          <div className="hero-aside">
            <div className="eyebrow" style={{ marginBottom: 10 }}>Quick Index</div>
            <div className="quick-pick-list">
              {QUICK_SEARCHES.map((item) => (
                <Link key={item.label} href={item.href} className="quick-pick-chip">
                  {item.label}
                </Link>
              ))}
            </div>
            <div style={{ marginTop: 16, paddingTop: 14, borderTop: "1px solid var(--line)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span className="muted" style={{ fontSize: 12 }}>Side-by-side matrix</span>
              <Link href="/compare" style={{ color: "var(--blue)", fontSize: 12, fontWeight: 700 }}>
                Open Compare <ArrowRight size={13} style={{ display: "inline", verticalAlign: "text-bottom" }} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="shell section">
        <div className="section-head">
          <div>
            <div className="eyebrow">Catalogue</div>
            <h2>Recently indexed phones</h2>
          </div>
          <Link href="/phones" style={{ color: "var(--blue)", fontSize: 13, fontWeight: 700 }}>
            Browse all <ArrowRight size={14} style={{ display: "inline", verticalAlign: "text-bottom" }} />
          </Link>
        </div>

        {phones.length ? (
          <div className="grid-phones">
            {phones.slice(0, 8).map((phone) => (
              <PhoneCard key={phone.id} phone={phone} />
            ))}
          </div>
        ) : (
          <div className="notice">
            Catalogue is empty. Run <code>npm run import:techapi</code> to populate devices.
          </div>
        )}
      </section>
    </>
  );
}
