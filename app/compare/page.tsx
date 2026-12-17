import { Suspense } from "react";
import { CompareWorkspace } from "@/components/compare-workspace";

export const metadata = {
  title: "Compare Smartphones — NullSpec",
  description: "Side-by-side smartphone specification comparison with automatic difference and winner highlighting.",
};

export default function ComparePage() {
  return (
    <Suspense
      fallback={
        <div className="shell">
          <div className="page-title">
            <div className="eyebrow">Live comparison engine</div>
            <h1>Compare smartphones</h1>
            <p>Loading comparison workspace...</p>
          </div>
        </div>
      }
    >
      <CompareWorkspace />
    </Suspense>
  );
}
