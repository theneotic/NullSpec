export type VerificationStatus = "verified" | "reported" | "unverified";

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
};

export type PhoneVariant = {
  ram_gb: number | null;
  storage_gb: number | null;
  region: string | null;
  color: string | null;
};

export type PhoneBenchmark = {
  benchmark_name: string;
  score: number;
};

export type PhoneImage = {
  image_url: string;
  sort_order: number;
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
};
