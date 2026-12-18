import { getPhones } from "@/lib/phones";
import { PhoneCard } from "@/components/phone-card";

export const revalidate = 120;

export default async function PhonesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; brand?: string; sort?: string }>;
}) {
  const { q, brand, sort } = await searchParams;
  const validSort =
    sort === "recent" || sort === "price_asc" || sort === "price_desc" || sort === "battery_desc"
      ? sort
      : "name";
  const phones = await getPhones({ query: q, brandSlug: brand, sort: validSort });
  const heading = q
    ? `Search: ${q}`
    : brand
      ? `Brand: ${brand}`
      : "Explore smartphones";

  return (
    <div className="shell">
      <div className="page-title">
        <div className="eyebrow">Device catalogue</div>
        <h1>{heading}</h1>
        <p>Browse imported devices, Spec Scores, and source-backed specifications.</p>
      </div>

      <form
        method="GET"
        action="/phones"
        className="compare-panel"
        style={{
          marginBottom: 24,
          display: "flex",
          gap: 12,
          flexWrap: "wrap",
          alignItems: "center",
          padding: "14px 16px",
        }}
      >
        {brand ? <input type="hidden" name="brand" value={brand} /> : null}
        <input
          type="search"
          name="q"
          defaultValue={q ?? ""}
          placeholder="Search model or chipset (e.g. Realme, Galaxy, Pixel)..."
          style={{ flex: "1 1 240px", minWidth: 200 }}
        />
        <select name="sort" defaultValue={validSort} aria-label="Sort phones">
          <option value="name">Sort: A–Z</option>
          <option value="recent">Sort: Newest</option>
          <option value="battery_desc">Sort: Largest Battery</option>
          <option value="price_asc">Sort: Price Low to High</option>
          <option value="price_desc">Sort: Price High to Low</option>
        </select>
        <button type="submit" className="primary-btn">
          Apply
        </button>
      </form>

      {phones.length ? (
        <div className="grid-phones" style={{ paddingBottom: 45 }}>
          {phones.map((phone) => (
            <PhoneCard key={phone.id} phone={phone} />
          ))}
        </div>
      ) : (
        <div className="notice">No matching phones found, or the database has not been imported yet.</div>
      )}
    </div>
  );
}
