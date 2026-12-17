"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function SearchForm() {
  const [query, setQuery] = useState("");
  const router = useRouter();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (query.trim()) router.push(`/phones?q=${encodeURIComponent(query.trim())}`);
  }

  return (
    <form className="searchbox" onSubmit={submit}>
      <Search size={19} color="#98a2b3" />
      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search iPhone, Samsung, Pixel, OnePlus..." aria-label="Search smartphones" />
      <button className="primary-btn" type="submit">Search phones</button>
    </form>
  );
}
