import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="footer">
      <div className="shell" style={{ display: "flex", justifyContent: "space-between", gap: 30, flexWrap: "wrap" }}>
        <div>
          <div className="logo" style={{ color: "white" }}>Compare<span style={{ color: "#91a5ff" }}>Lab</span></div>
          <p>Independent smartphone research and comparison.<br />Specifications should always be checked against their cited sources.</p>
        </div>
        <div style={{ display: "flex", gap: 22, fontSize: 12 }}>
          <Link href="/phones">Phones</Link>
          <Link href="/compare">Compare</Link>
          <Link href="/admin">Admin</Link>
          <Link href="/about">About</Link>
        </div>
      </div>
      <div className="shell"><p>Product names and trademarks belong to their respective owners. Prices and availability may vary by country and retailer.</p></div>
    </footer>
  );
}
