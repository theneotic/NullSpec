# Data provider matrix

| Provider | Role | Auth | Default status | Notes |
|---|---|---|---|---|
| TechAPI | Bulk smartphone catalogue | None advertised | Enabled | CC BY-SA 4.0; validate live manifest and mapping |
| CARDMARK | Benchmarks | API key | Optional | Confirm current endpoints, quota and attribution |
| MobileAPI.dev | Specification enrichment | API key | Optional | Confirm current plan and commercial rights |
| Frankfurter | FX reference rates | None | Enabled adapter | Daily reference rates; not checkout rates |
| Amazon Creators API | Retail prices/product offers | Partner credentials | Not enabled | Requires eligibility and regional terms |
| Flipkart Affiliate API | Retail prices/product offers | Affiliate credentials | Not enabled | Marketplace-specific affiliate rules |

Never embed provider secrets in browser code. Cache responses and persist normalized data. Keep each provider behind a separate adapter.
