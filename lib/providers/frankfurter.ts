export async function getRates(base = "USD", quotes?: string[]) {
  const url = new URL("https://api.frankfurter.dev/v2/rates");
  url.searchParams.set("base", base);
  if (quotes?.length) url.searchParams.set("quotes", quotes.join(","));
  const response = await fetch(url, { next: { revalidate: 21600 } });
  if (!response.ok) throw new Error(`Frankfurter returned ${response.status}`);
  return response.json();
}
