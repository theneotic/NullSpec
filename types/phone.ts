export type VerificationStatus = "verified" | "reported" | "unverified";
export type CurrencyCode = "INR" | "USD" | "EUR" | "GBP";

export type PhoneSummary = {
  id: string;
  slug: string;
  name: string;
  brand: string;
  chipset: string | null;
  display_size: number | null;
  battery_mah: number | null;
  starting_price: number | null;
  currency: string | null;
  verification_status: VerificationStatus | null;
  image_url?: string | null;
  ram_gb?: number | null;
  storage_gb?: number | null;
  spec_score?: number;
  is_published?: boolean;
  verified_at?: string | null;
};

export type PhoneVariant = {
  id?: string;
  ram_gb: number | null;
  storage_gb: number | null;
  region: string | null;
  color: string | null;
};

export type PhoneBenchmark = {
  benchmark_name: string;
  score: number;
  suite_version?: string | null;
  measured_at?: string | null;
};

export type PhoneImage = {
  image_url: string;
  sort_order: number;
  license?: string | null;
  attribution?: string | null;
};

export type PhonePrice = {
  id?: string;
  retailer_name: string;
  retailer_id?: string | null;
  region_code: string;
  currency: string;
  price: number;
  affiliate_url: string | null;
  checked_at: string;
  is_stale?: boolean;
  variant_id?: string | null;
};

export type PriceHistoryPoint = {
  price: number;
  currency: string;
  recorded_at: string;
  retailer_name?: string | null;
  region_code?: string | null;
};

export type PhoneRecord = PhoneSummary & {
  launch_date: string | null;
  operating_system: string | null;
  specifications: Record<string, unknown>;
  source_url: string | null;
};

export type ComparisonPhone = {
  id: string;
  slug: string;
  name: string;
  brand: string;
  model_number: string | null;
  launch_date: string | null;
  chipset: string | null;
  display_size_inches: number | null;
  battery_capacity_mah: number | null;
  starting_price: number | null;
  price_currency: string | null;
  operating_system: string | null;
  verification_status: VerificationStatus | null;
  updated_at: string | null;
  specifications: Record<string, unknown>;
  variants: PhoneVariant[];
  benchmarks: PhoneBenchmark[];
  images: PhoneImage[];
  spec_score?: number;
};
