"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeftRight,
  Check,
  Copy,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import { buildComparisonMatrix } from "@/lib/comparison";
import { safeHttpUrl } from "@/lib/url";
import { PhoneSelector } from "@/components/phone-selector";
import type { ComparisonPhone, PhoneSummary } from "@/types/phone";

const MAX_DEVICES = 4;

export function CompareWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialSlugs = useMemo(() => {
    return Array.from(
      new Set(
        (searchParams.get("phones") ?? "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      )
    ).slice(0, MAX_DEVICES);
  }, [searchParams]);

  const [slugs, setSlugs] = useState<string[]>(initialSlugs);
  const [phones, setPhones] = useState<ComparisonPhone[]>([]);
  const [missingSlugs, setMissingSlugs] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [suggestions, setSuggestions] = useState<PhoneSummary[]>([]);
  const [highlightDiffs, setHighlightDiffs] = useState(true);
  const [onlyDiffs, setOnlyDiffs] = useState(false);
  const [showEmptyRows, setShowEmptyRows] = useState(false);
  const [copied, setCopied] = useState(false);

  // Keep state synced if URL changes via browser navigation
  useEffect(() => {
    setSlugs(initialSlugs);
  }, [initialSlugs.join(",")]);

  // Push updated slugs into the URL so comparisons are shareable
  function updateSlugs(next: string[]) {
    const deduped = Array.from(new Set(next)).slice(0, MAX_DEVICES);
    setSlugs(deduped);
    const params = new URLSearchParams(searchParams.toString());
    if (deduped.length) params.set("phones", deduped.join(","));
    else params.delete("phones");
    const qs = params.toString();
    router.replace(qs ? `/compare?${qs}` : "/compare", { scroll: false });
  }

  function addPhone(slug: string) {
    if (slugs.includes(slug) || slugs.length >= MAX_DEVICES) return;
    updateSlugs([...slugs, slug]);
  }

  function removePhone(slug: string) {
    updateSlugs(slugs.filter((s) => s !== slug));
  }

  function swapFirstTwo() {
    if (slugs.length < 2) return;
    const copy = [...slugs];
    [copy[0], copy[1]] = [copy[1], copy[0]];
    updateSlugs(copy);
  }

  async function copyShareLink() {
    if (typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  // Fetch full comparison records whenever selected slugs change
  useEffect(() => {
    if (slugs.length === 0) {
      setPhones([]);
      setMissingSlugs([]);
      setError(null);
      return;
    }

    const controller = new AbortController();
    async function loadComparison() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/v1/compare?phones=${encodeURIComponent(slugs.join(","))}`,
          { signal: controller.signal }
        );
        const payload = await res.json();
        if (!res.ok) {
          setError(payload.error || "Unable to load comparison data.");
          setPhones([]);
        } else {
          const list = Array.isArray(payload.phones) ? payload.phones : Array.isArray(payload.data) ? payload.data : [];
          const missing = Array.isArray(payload.missing_slugs)
            ? payload.missing_slugs
            : Array.isArray(payload.missing)
              ? payload.missing
              : [];
          setPhones(list);
          setMissingSlugs(missing);
        }
      } catch (err: any) {
        if (err?.name !== "AbortError") {
          setError("Comparison request failed.");
        }
      } finally {
        setLoading(false);
      }
    }

    loadComparison();
    return () => controller.abort();
  }, [slugs.join(",")]);

  // Fetch quick-pick suggestions when fewer than 2 phones are selected
  useEffect(() => {
    if (slugs.length >= 2) return;
    const controller = new AbortController();
    const excludeParam = slugs.length ? `&exclude=${encodeURIComponent(slugs.join(","))}` : "";
    fetch(`/api/v1/phones?limit=6${excludeParam}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : { items: [] }))
      .then((payload) => {
        const list = Array.isArray(payload.items) ? payload.items : Array.isArray(payload.data) ? payload.data : [];
        setSuggestions(list);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [slugs.join(",")]);

  const { sections, winCounts } = useMemo(() => buildComparisonMatrix(phones), [phones]);

  const visibleSections = useMemo(() => {
    return sections
      .map((section) => ({
        ...section,
        rows: section.rows.filter((row) => {
          if (!showEmptyRows && row.allEmpty) return false;
          if (onlyDiffs && phones.length >= 2 && !row.hasDifference) return false;
          return true;
        }),
      }))
      .filter((section) => section.rows.length > 0);
  }, [sections, showEmptyRows, onlyDiffs, phones.length]);

  const openSlots = Math.max(0, Math.min(MAX_DEVICES - phones.length, phones.length < 2 ? 2 - phones.length : 1));

  return (
    <div className="shell">
      <div className="page-title">
        <div className="eyebrow">Live comparison engine</div>
        <h1>Compare smartphones</h1>
        <p>
          Search your live catalogue, compare up to {MAX_DEVICES} devices side by side, and spot spec winners automatically.
        </p>
      </div>

      {/* Top Selector & Slot Grid */}
      <div className="compare-panel" style={{ marginBottom: 22 }}>
        <div className="compare-toolbar">
          <div style={{ flex: "1 1 280px", maxWidth: 440 }}>
            <PhoneSelector
              excludeSlugs={slugs}
              onSelect={addPhone}
              placeholder={
                slugs.length >= MAX_DEVICES
                  ? `Maximum ${MAX_DEVICES} devices selected`
                  : "Add a phone to compare (e.g. Galaxy, Pixel, iPhone)..."
              }
            />
          </div>

          <div className="compare-actions">
            {slugs.length >= 2 && (
              <button type="button" className="secondary-btn" onClick={swapFirstTwo} title="Swap first two devices">
                <ArrowLeftRight size={14} style={{ marginRight: 6 }} />
                Swap
              </button>
            )}
            {slugs.length > 0 && (
              <>
                <button type="button" className="secondary-btn" onClick={copyShareLink}>
                  {copied ? <Check size={14} style={{ marginRight: 6 }} /> : <Copy size={14} style={{ marginRight: 6 }} />}
                  {copied ? "Link copied" : "Share"}
                </button>
                <button type="button" className="secondary-btn" onClick={() => updateSlugs([])}>
                  <RotateCcw size={14} style={{ marginRight: 6 }} />
                  Clear
                </button>
              </>
            )}
          </div>
        </div>

        {error && (
          <div className="notice" style={{ marginTop: 16 }}>
            {error}
          </div>
        )}

        {missingSlugs.length > 0 && (
          <div className="notice" style={{ marginTop: 16 }}>
            Could not find in database:
            {missingSlugs.map((slug) => (
              <span key={slug} className="missing-slug-chip">
                <code>{slug}</code>
                <button
                  type="button"
                  aria-label={`Remove missing slug ${slug}`}
                  onClick={() => removePhone(slug)}
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Selected Device Slots */}
        <div className="compare-slots">
          {phones.map((phone, idx) => (
            <div key={phone.id} className="compare-slot-card">
              <button
                type="button"
                className="slot-remove-btn"
                aria-label={`Remove ${phone.name}`}
                onClick={() => removePhone(phone.slug)}
              >
                <X size={14} />
              </button>

              <div className="slot-thumb">
                {(() => {
                  const safeImg = safeHttpUrl(phone.images[0]?.image_url, { httpsOnly: true });
                  return safeImg ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={safeImg}
                      alt={phone.name}
                      width={160}
                      height={160}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="device" style={{ transform: "scale(0.68)" }} />
                  );
                })()}
              </div>

              <div className="phone-brand">{phone.brand}</div>
              <Link href={`/phones/${phone.slug}`} className="slot-title">
                {phone.name}
              </Link>

              <div className="slot-meta">
                {phone.starting_price != null
                  ? phone.price_currency
                    ? `${phone.price_currency} ${phone.starting_price.toLocaleString()}`
                    : `${phone.starting_price.toLocaleString()} (currency unknown)`
                  : "Price pending"}
              </div>

              <div className="slot-badges">
                {typeof phone.spec_score === "number" && (
                  <span className="pill pill-win" title="Weighted Spec Score (0-100)">
                    {phone.spec_score}/100 Spec Score
                  </span>
                )}
                <span className={`pill pill-${phone.verification_status ?? "unverified"}`}>
                  {phone.verification_status ?? "unverified"}
                </span>
                {phones.length >= 2 && winCounts[idx] > 0 && (
                  <span className="pill pill-win">
                    <Trophy size={11} style={{ marginRight: 4 }} />
                    {winCounts[idx]} {winCounts[idx] === 1 ? "lead" : "leads"}
                  </span>
                )}
              </div>
            </div>
          ))}

          {Array.from({ length: openSlots }).map((_, idx) => (
            <div key={`empty-${idx}`} className="compare-slot-empty">
              <div className="slot-empty-icon">
                <Plus size={18} />
              </div>
              <strong>Add device {phones.length + idx + 1}</strong>
              <span className="muted" style={{ fontSize: 12, marginBottom: 12 }}>
                Search your Supabase catalogue
              </span>
              <PhoneSelector
                excludeSlugs={slugs}
                onSelect={addPhone}
                placeholder="Search device..."
                compact
              />
            </div>
          ))}
        </div>

        {/* Quick suggestions when < 2 devices selected */}
        {slugs.length < 2 && suggestions.length > 0 && (
          <div className="quick-picks">
            <span className="muted" style={{ fontSize: 12, fontWeight: 700 }}>
              Quick add from catalogue:
            </span>
            <div className="quick-pick-list">
              {suggestions.map((phone) => (
                <button
                  key={phone.id}
                  type="button"
                  className="quick-pick-chip"
                  onClick={() => addPhone(phone.slug)}
                >
                  <Plus size={12} /> {phone.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Specification Comparison Table */}
      <div className="compare-panel" style={{ marginBottom: 45 }}>
        <div className="compare-controls">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Sparkles size={16} color="#3457e5" />
            <h2 style={{ margin: 0, fontSize: 18 }}>Side-by-side specifications</h2>
            {loading && <Loader2 size={15} className="spin muted" />}
          </div>

          <div className="toggle-group">
            <label className="toggle-pill">
              <input
                type="checkbox"
                checked={highlightDiffs}
                onChange={(e) => setHighlightDiffs(e.target.checked)}
              />
              Highlight differences
            </label>
            <label className="toggle-pill">
              <input
                type="checkbox"
                checked={onlyDiffs}
                onChange={(e) => setOnlyDiffs(e.target.checked)}
                disabled={phones.length < 2}
              />
              Differences only
            </label>
            <label className="toggle-pill">
              <input
                type="checkbox"
                checked={showEmptyRows}
                onChange={(e) => setShowEmptyRows(e.target.checked)}
              />
              Show empty specs
            </label>
          </div>
        </div>

        {phones.length >= 2 && (
          <div
            className="notice"
            style={{
              marginBottom: 16,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 10,
            }}
          >
            {(() => {
              let bestIdx = 0;
              for (let i = 1; i < phones.length; i++) {
                const aScore = (phones[i].spec_score ?? 0) * 100 + (winCounts[i] ?? 0);
                const bScore = (phones[bestIdx].spec_score ?? 0) * 100 + (winCounts[bestIdx] ?? 0);
                if (aScore > bScore) bestIdx = i;
              }
              const leader = phones[bestIdx];
              return (
                <>
                  <span>
                    <Trophy size={14} style={{ marginRight: 6, verticalAlign: "text-bottom" }} />
                    <strong>Overall Leader: {leader.name}</strong>
                    {typeof leader.spec_score === "number" ? ` (${leader.spec_score}/100 Spec Score)` : ""} — leads in{" "}
                    {winCounts[bestIdx]} spec {winCounts[bestIdx] === 1 ? "category" : "categories"}.
                  </span>
                </>
              );
            })()}
          </div>
        )}

        {phones.length === 0 ? (
          <div className="compare-empty-state">
            <ArrowLeftRight size={28} color="#98a2b3" />
            <h3>Select at least two phones to compare</h3>
            <p className="muted">
              Use the search bar above to pick devices from your imported catalogue. Numeric specs like battery capacity,
              refresh rate, RAM, storage, and price are automatically scored.
            </p>
          </div>
        ) : visibleSections.length === 0 ? (
          <div className="compare-empty-state">
            <h3>No differing specifications found</h3>
            <p className="muted">
              Turn off &ldquo;Differences only&rdquo; or enable &ldquo;Show empty specs&rdquo; to inspect all fields.
            </p>
          </div>
        ) : (
          <div className="compare-table-wrap">
            <table className="compare-table compare-matrix">
              <thead style={{ position: "sticky", top: 0, zIndex: 5 }}>
                <tr>
                  <th className="sticky-col">Specification</th>
                  {phones.map((phone) => (
                    <th key={phone.id}>
                      <div>{phone.name}</div>
                      {typeof phone.spec_score === "number" && (
                        <div className="muted" style={{ fontSize: 11, fontWeight: 600 }}>
                          {phone.spec_score}/100 Spec Score
                        </div>
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visibleSections.map((section) => (
                  <SectionRows
                    key={section.title}
                    title={section.title}
                    rows={section.rows}
                    colSpan={phones.length + 1}
                    highlightDiffs={highlightDiffs}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}

        <p className="muted" style={{ fontSize: 11, marginTop: 16, marginBottom: 0 }}>
          Live API endpoint:{" "}
          <code>
            /api/v1/compare?phones={slugs.length ? slugs.join(",") : "slug-a,slug-b"}
          </code>
        </p>
      </div>
    </div>
  );
}

function SectionRows({
  title,
  rows,
  colSpan,
  highlightDiffs,
}: {
  title: string;
  rows: ReturnType<typeof buildComparisonMatrix>["sections"][number]["rows"];
  colSpan: number;
  highlightDiffs: boolean;
}) {
  return (
    <>
      <tr className="spec-group-row">
        <td colSpan={colSpan}>{title}</td>
      </tr>
      {rows.map((row) => (
        <tr
          key={row.key}
          className={highlightDiffs && row.hasDifference ? "spec-row-diff" : undefined}
        >
          <td className="sticky-col">
            <div className="spec-label-wrap">
              <span>{row.label}</span>
              {highlightDiffs && row.hasDifference && <span className="diff-dot" title="Values differ" />}
            </div>
          </td>
          {row.cells.map((cell, idx) => (
            <td
              key={`${row.key}-${idx}`}
              className={cell.isWinner ? "spec-cell-winner" : cell.isEmpty ? "muted" : undefined}
            >
              <div className="spec-cell-inner">
                <span>{cell.display}</span>
                {cell.isWinner && <span className="win-tag">Best</span>}
              </div>
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
