import Link from "next/link";

export default function NotFound() {
  return (
    <div className="shell" style={{ paddingTop: 60, paddingBottom: 80 }}>
      <div className="compare-panel" style={{ maxWidth: 560, marginInline: "auto", textAlign: "center" }}>
        <div className="eyebrow">404 · Not found</div>
        <h1 style={{ margin: "10px 0 8px" }}>Page not found</h1>
        <p className="muted" style={{ fontSize: 14, marginBottom: 22 }}>
          That device or page doesn&apos;t exist in the catalogue yet.
        </p>
        <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
          <Link href="/" className="primary-btn">Back to home</Link>
          <Link href="/compare" className="secondary-btn">Open comparison</Link>
        </div>
      </div>
    </div>
  );
}
