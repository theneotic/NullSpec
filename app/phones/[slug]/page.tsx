import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftRight } from "lucide-react";
import { getPhoneBySlug } from "@/lib/phones";
import { safeHttpUrl } from "@/lib/url";

export const revalidate = 300;

export default async function PhonePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const phone: any = await getPhoneBySlug(slug);
  if (!phone) notFound();

  const specs = phone.specifications ?? {};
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
            <div className="device" style={{ transform: "scale(1.55)" }} />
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
