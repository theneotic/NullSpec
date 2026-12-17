import Link from "next/link";
import { Smartphone, ArrowLeftRight } from "lucide-react";
import { MobileNav } from "@/components/mobile-nav";

export function SiteHeader() {
  return (
    <header className="topbar">
      <div className="shell nav">
        <Link href="/" className="logo">
          <span className="logo-mark"><Smartphone size={19} /></span>
          Compare<span style={{ color: "#3457e5" }}>Lab</span>
        </Link>
        <nav className="navlinks" aria-label="Primary">
          <Link href="/phones">Phones</Link>
          <Link href="/compare">Compare</Link>
          <Link href="/brands">Brands</Link>
          <Link href="/about">How it works</Link>
        </nav>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Link href="/compare" className="nav-cta">
            <ArrowLeftRight size={14} style={{ display: "inline", marginRight: 6 }} />
            Compare phones
          </Link>
          <MobileNav />
        </div>
      </div>
    </header>
  );
}
