import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftRight } from "lucide-react";
import { getPhoneBySlug } from "@/lib/phones";
import { buildComparisonMatrix, computeSpecScore } from "@/lib/comparison";
import { safeHttpUrl } from "@/lib/url";

export const revalidate = 300;

export default async function PhonePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const phone: any = await getPhoneBySlug(slug);
  if (!phone) notFound();

  const specs = phone.specifications ?? {};
  const images = Array.isArray(phone.phone_images)
    ? [...phone.phone_images].sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    : [];
  const primaryImage = images[0]?.image_url ?? null;
  const variants = Array.isArray(phone.phone_variants) ? phone.phone_variants : [];
  const brandName = Array.isArray(phone.brand) ? phone.brand[0]?.name ?? "Unknown" : phone.brand?.name ?? "Unknown";
  const specScore = computeSpecScore({ ...phone, variants });
  const { sections } = buildComparisonMatrix([
    {
      id: phone.id,
      slug: phone.slug,
      name: phone.name,
      brand: brandName,
      model_number: phone.model_number ?? null,
      launch_date: phone.launch_date ?? null,
      chipset: phone.chipset ?? null,
      display_size_inches: phone.display_size_inches ?? null,
      battery_capacity_mah: phone.battery_capacity_mah ?? null,
      starting_price: phone.starting_price ?? null,
      price_currency: phone.price_currency ?? null,
      operating_system: phone.operating_system ?? null,
      verification_status: phone.verification_status ?? null,
      updated_at: phone.updated_at ?? null,
      specifications: specs,
      variants,
      benchmarks: [],
      images,
      spec_score: specScore,
    },
  ]);
  const populatedSections = sections
    .map((s) => ({ ...s, rows: s.rows.filter((r) => !r.allEmpty) }))
    .filter((s) => s.rows.length > 0);
  const priceLabel =
    phone.starting_price != null
      ? phone.price_currency
        ? `${phone.price_currency} ${Number(phone.starting_price).toLocaleString()}`
        : `${Number(phone.starting_price).toLocaleString()} (currency unknown)`
      : "Not available";

  return (
    <div className="shell">
      <div
        className="page-title"
        style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}
      >
        <div>
          <div className="eyebrow">{phone.brand?.name ?? "Smartphone"} / Device profile</div>
          <h1>{phone.name}</h1>
          <p>
            Verification: {phone.verification_status ?? "unverified"} · Last updated:{" "}
            {phone.updated_at ? new Date(phone.updated_at).toLocaleDateString() : "Not recorded"}
          </p>
        </div>
        <Link
          href={`/compare?phones=${encodeURIComponent(phone.slug)}`}
          className="primary-btn"
          style={{ display: "inline-flex", alignItems: "center", gap: 7 }}
        >
          <ArrowLeftRight size={14} /> Compare this phone
        </Link>
      </div>

      <div className="compare-panel" style={{ marginBottom: 35 }}>
        <div style={{ display: "grid", gridTemplateColumns: "minmax(180px, 1fr) 2fr", gap: 25 }}>
          <div className="phone-art" style={{ height: 260 }}>
            {primaryImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={primaryImage}
                alt={phone.name}
                width={260}
                height={260}
                decoding="async"
                style={{ maxHeight: "100%", maxWidth: "100%", objectFit: "contain" }}
              />
            ) : (
              <div className="device" style={{ transform: "scale(1.55)" }} />
            )}
          </div>
          <div>
            <h2 style={{ marginTop: 0 }}>Technical specifications</h2>
            <table className="compare-table">
              <tbody>
                <tr>
                  <td>Launch date</td>
                  <td>{phone.launch_date ?? "Not available"}</td>
                </tr>
                <tr>
                  <td>Operating system</td>
                  <td>{phone.operating_system ?? "Not available"}</td>
                </tr>
                <tr>
                  <td>Chipset</td>
                  <td>{phone.chipset ?? "Not available"}</td>
                </tr>
                <tr>
                  <td>Display</td>
                  <td>{phone.display_size_inches ? `${phone.display_size_inches} inches` : "Not available"}</td>
                </tr>
                <tr>
                  <td>Battery</td>
                  <td>{phone.battery_capacity_mah ? `${phone.battery_capacity_mah.toLocaleString()} mAh` : "Not available"}</td>
                </tr>
                <tr>
                  <td>Starting price</td>
                  <td>{priceLabel}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {populatedSections.length > 0 && (
          <div style={{ marginTop: 24, marginBottom: 24 }}>
            {populatedSections.map((sec) => (
              <div key={sec.title} style={{ marginBottom: 20 }}>
                <h3 style={{ marginBottom: 8 }}>{sec.title}</h3>
                <table className="compare-table">
                  <tbody>
                    {sec.rows.map((row) => (
                      <tr key={row.key}>
                        <td style={{ width: "34%" }}>{row.label}</td>
                        <td>{row.cells[0]?.display ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        )}

        {variants.length > 0 ? (
          <>
            <h3>Variants</h3>
            <table className="compare-table" style={{ marginBottom: 24 }}>
              <thead>
                <tr>
                  <th>Model</th>
                  <th>Region</th>
                  <th>RAM</th>
                  <th>Storage</th>
                  <th>Color</th>
                </tr>
              </thead>
              <tbody>
                {variants.map((v: any) => (
                  <tr key={v.id}>
                    <td>{v.model_number ?? "—"}</td>
                    <td>{v.region ?? "—"}</td>
                    <td>{v.ram_gb ? `${v.ram_gb} GB` : "—"}</td>
                    <td>{v.storage_gb ? `${v.storage_gb} GB` : "—"}</td>
                    <td>{v.color ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : null}

        <h3>Data sources &amp; attribution</h3>
        {(phone.phone_sources ?? []).length > 0 ? (
          (phone.phone_sources ?? []).map((source: any, i: number) => {
            const lic = source.source_license ?? phone.source_license;
            return (
              <p key={i} className="muted" style={{ fontSize: 12 }}>
                {source.provider}
                {lic ? (
                  <>
                    {" "}
                    (
                    {lic === "CC BY-SA 4.0" ? (
                      <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline" }}>
                        {lic}
                      </a>
                    ) : (
                      lic
                    )}
                    )
                  </>
                ) : null}{" "}
                · {source.verification_status}
                {(() => {
                  const safeUrl = safeHttpUrl(source.source_url);
                  return safeUrl ? (
                    <>
                      {" "}
                      ·{" "}
                      <a href={safeUrl} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline" }}>
                        Source
                      </a>
                    </>
                  ) : null;
                })()}
              </p>
            );
          })
        ) : phone.source_license ? (
          <p className="muted" style={{ fontSize: 12 }}>
            License:{" "}
            {phone.source_license === "CC BY-SA 4.0" ? (
              <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline" }}>
                CC BY-SA 4.0
              </a>
            ) : (
              phone.source_license
            )}
          </p>
        ) : (
          <p className="muted" style={{ fontSize: 12 }}>No source attribution recorded.</p>
        )}

        <details style={{ marginTop: 18 }}>
          <summary style={{ cursor: "pointer", fontWeight: 700, fontSize: 13 }}>
            View raw imported specifications JSON
          </summary>
          <pre style={{ overflowX: "auto", background: "#f7f8fb", borderRadius: 10, padding: 16, fontSize: 11, marginTop: 10 }}>
            {JSON.stringify(specs, null, 2)}
          </pre>
        </details>
      </div>
    </div>
  );
}
