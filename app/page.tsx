import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SearchForm } from "@/components/search-form";
import { PhoneCard } from "@/components/phone-card";
import { getPhones } from "@/lib/phones";

export const revalidate = 300;

const QUICK_SEARCHES = [
  { label: "Realme", href: "/phones?q=realme" },
  { label: "Samsung Galaxy", href: "/phones?q=galaxy" },
  { label: "iPhone", href: "/phones?q=iphone" },
  { label: "Pixel", href: "/phones?q=pixel" },
  { label: "OnePlus", href: "/phones?q=oneplus" },
  { label: "Xiaomi / Redmi", href: "/phones?q=redmi" },
];

export default async function HomePage() {
  const phones = await getPhones({ sort: "recent", limit: 8 });
  return (
    <>
      <section className="hero">
        <div className="shell">
          <div className="eyebrow">Smartphone Spec Index</div>
          <h1>Compare real phone specs, side by side.</h1>
          <p>
            51,500+ devices indexed with Spec Scores, hardware differences, and source attribution. No fluff.
          </p>
          <SearchForm />
          <div className="quick-pick-list" style={{ marginTop: 14 }}>
            {QUICK_SEARCHES.map((item) => (
              <Link key={item.label} href={item.href} className="quick-pick-chip">
                {item.label}
              </Link>
            ))}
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
