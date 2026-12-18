"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Plus, Search } from "lucide-react";
import type { PhoneSummary } from "@/types/phone";

const MAX_RESULTS = 8;
const selectorCache = new Map<string, PhoneSummary[]>();

type PhoneSelectorProps = {
  excludeSlugs: string[];
  onSelect: (slug: string) => void;
  placeholder?: string;
  compact?: boolean;
};

export function PhoneSelector({
  excludeSlugs,
  onSelect,
  placeholder = "Search phone or chipset...",
  compact = false,
}: PhoneSelectorProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PhoneSummary[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    if (!open) return;

    const trimmed = query.trim();
    const cacheKey = `${trimmed.toLowerCase()}|${excludeSlugs.join(",")}`;
    const cached = selectorCache.get(cacheKey);
    if (cached) {
      setResults(cached);
      setActiveIndex(0);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ limit: String(MAX_RESULTS) });
        if (trimmed) params.set("q", trimmed);
        if (excludeSlugs.length) params.set("exclude", excludeSlugs.join(","));

        const res = await fetch(`/api/v1/phones?${params.toString()}`, {
          signal: controller.signal,
        });
        const payload = await res.json();
        if (!res.ok) {
          setError(payload.error || "Unable to search catalogue");
          setResults([]);
        } else {
          const list = Array.isArray(payload.items) ? payload.items : Array.isArray(payload.data) ? payload.data : [];
          if (selectorCache.size > 100) selectorCache.clear();
          selectorCache.set(cacheKey, list);
          setResults(list);
          setActiveIndex(0);
        }
      } catch (err: any) {
        if (err?.name !== "AbortError") {
          setError("Search request failed");
        }
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, open, excludeSlugs.join(",")]);

  function handleSelect(slug: string) {
    onSelect(slug);
    setQuery("");
    setOpen(false);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || results.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const target = results[activeIndex];
      if (target) handleSelect(target.slug);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div ref={containerRef} className={`selector-wrap ${compact ? "selector-compact" : ""}`}>
      <div className="selector-input-box">
        <Search size={15} className="muted" />
        <input
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label="Search smartphones to compare"
          aria-expanded={open}
          autoComplete="off"
        />
        {loading && <Loader2 size={14} className="spin muted" />}
      </div>

      {open && (
        <div className="selector-dropdown" role="listbox">
          {error ? (
            <div className="selector-empty">{error}</div>
          ) : results.length === 0 ? (
            <div className="selector-empty">
              {loading
                ? "Searching catalogue..."
                : query.trim()
                  ? `No devices match "${query.trim()}"`
                  : "No imported phones found yet. Run npm run import:techapi."}
            </div>
          ) : (
            results.map((phone, idx) => {
              const variantLabel =
                phone.ram_gb || phone.storage_gb
                  ? [phone.ram_gb ? `${phone.ram_gb}GB RAM` : null, phone.storage_gb ? `${phone.storage_gb}GB` : null]
                      .filter(Boolean)
                      .join(" + ")
                  : null;
              const priceText =
                phone.starting_price != null
                  ? phone.currency
                    ? `${phone.currency} ${Number(phone.starting_price).toLocaleString()}`
                    : Number(phone.starting_price).toLocaleString()
                  : null;
              return (
                <button
                  key={phone.id}
                  type="button"
                  role="option"
                  aria-selected={idx === activeIndex}
                  className={`selector-item ${idx === activeIndex ? "is-active" : ""}`}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleSelect(phone.slug)}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 11, minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        width: 36,
                        height: 44,
                        borderRadius: 5,
                        background: "var(--surface-alt)",
                        border: "1px solid var(--line)",
                        display: "grid",
                        placeItems: "center",
                        flexShrink: 0,
                        overflow: "hidden",
                      }}
                    >
                      {phone.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={phone.image_url}
                          alt={phone.name}
                          width={36}
                          height={44}
                          loading="lazy"
                          style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }}
                        />
                      ) : (
                        <div className="device" style={{ transform: "scale(0.28)" }} />
                      )}
                    </div>
                    <div className="selector-item-main">
                      <span className="selector-item-brand">{phone.brand}</span>
                      <strong>
                        {phone.name}
                        {variantLabel && !phone.name.includes("GB") ? ` (${variantLabel})` : ""}
                      </strong>
                      <span className="selector-item-meta">
                        {[
                          priceText,
                          phone.chipset,
                          phone.battery_mah ? `${phone.battery_mah} mAh` : null,
                          typeof phone.spec_score === "number" ? `${phone.spec_score}/100` : null,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "Specifications available"}
                      </span>
                    </div>
                  </div>
                  <span className="selector-add-icon" aria-hidden="true">
                    <Plus size={14} />
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
