import { getPhones } from "@/lib/phones";
import { PhoneCard } from "@/components/phone-card";

export const revalidate = 120;

export default async function PhonesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; brand?: string }>;
}) {
  const { q, brand } = await searchParams;
  const phones = await getPhones({ query: q, brandSlug: brand });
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
        <p>Browse imported devices and their source-backed specifications.</p>
      </div>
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
