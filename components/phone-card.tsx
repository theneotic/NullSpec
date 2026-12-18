import Link from "next/link";
import { ArrowLeftRight } from "lucide-react";
import type { PhoneSummary } from "@/types/phone";

export function PhoneCard({ phone }: { phone: PhoneSummary }) {
  const priceLabel =
    phone.starting_price != null
      ? phone.currency
        ? `${phone.currency} ${phone.starting_price.toLocaleString()}`
        : `${phone.starting_price.toLocaleString()} (currency unknown)`
      : "Price unavailable";

  return (
    <div className="phone-card">
      <Link href={`/phones/${phone.slug}`} style={{ display: "block" }}>
        <div className="phone-art" aria-hidden={!phone.image_url}>
          {phone.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={phone.image_url}
              alt={phone.name}
              width={160}
              height={140}
              loading="lazy"
              decoding="async"
              style={{ maxHeight: "100%", maxWidth: "100%", objectFit: "contain" }}
            />
          ) : (
            <div className="device" />
          )}
        </div>
        <div className="phone-brand">{phone.brand}</div>
        <h3>{phone.name}</h3>
        <div className="phone-spec">
          {phone.chipset ?? "Specifications being verified"}
          <br />
          {phone.display_size ? `${phone.display_size}" display` : "Display details pending"} ·{" "}
          {phone.battery_mah ? `${phone.battery_mah.toLocaleString()} mAh` : "Battery details pending"}
        </div>
        <div className="phone-price">{priceLabel}</div>
      </Link>
      <div className="phone-card-footer">
        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
          {typeof phone.spec_score === "number" && (
            <span className="pill pill-win">{phone.spec_score}/100 Spec</span>
          )}
          <span className="pill">{phone.verification_status ?? "Unverified"}</span>
        </div>
        <Link href={`/compare?phones=${encodeURIComponent(phone.slug)}`} className="card-compare-link">
          <ArrowLeftRight size={12} /> Compare
        </Link>
      </div>
    </div>
  );
}
