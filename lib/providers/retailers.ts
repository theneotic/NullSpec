export type RetailerQuote = {
  retailer_id: string;
  retailer_name: string;
  region_code: string;
  currency: string;
  price: number;
  affiliate_url: string | null;
  checked_at: string;
  is_stale: boolean;
};

export interface RetailerAdapter {
  readonly id: string;
  readonly name: string;
  readonly regionCode: string;
  readonly currency: string;
  isConfigured(): boolean;
  fetchQuote(query: { slug: string; modelName: string; brand: string }): Promise<RetailerQuote | null>;
}

const STALE_THRESHOLD_MS = 72 * 60 * 60 * 1000;

export function isPriceStale(checkedAt: string | null | undefined, nowMs = Date.now()): boolean {
  if (!checkedAt) return true;
  const ts = Date.parse(checkedAt);
  if (!Number.isFinite(ts)) return true;
  return nowMs - ts > STALE_THRESHOLD_MS;
}

class AmazonIndiaAdapter implements RetailerAdapter {
  readonly id = "amazon-in";
  readonly name = "Amazon.in";
  readonly regionCode = "IN";
  readonly currency = "INR";

  isConfigured(): boolean {
    return Boolean(
      process.env.AMAZON_CREATORS_ACCESS_KEY &&
        process.env.AMAZON_CREATORS_SECRET_KEY &&
        process.env.AMAZON_PARTNER_TAG
    );
  }

  async fetchQuote(): Promise<RetailerQuote | null> {
    // Disabled until official Amazon Creators API credentials are configured.
    if (!this.isConfigured()) return null;
    return null;
  }
}

class FlipkartAdapter implements RetailerAdapter {
  readonly id = "flipkart-in";
  readonly name = "Flipkart";
  readonly regionCode = "IN";
  readonly currency = "INR";

  isConfigured(): boolean {
    return Boolean(process.env.FLIPKART_AFFILIATE_ID && process.env.FLIPKART_AFFILIATE_TOKEN);
  }

  async fetchQuote(): Promise<RetailerQuote | null> {
    // Disabled until official Flipkart Affiliate API credentials are configured.
    if (!this.isConfigured()) return null;
    return null;
  }
}

export function getEnabledRetailerAdapters(): RetailerAdapter[] {
  const all: RetailerAdapter[] = [new AmazonIndiaAdapter(), new FlipkartAdapter()];
  return all.filter((adapter) => adapter.isConfigured());
}
