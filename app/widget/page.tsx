import { Suspense } from "react";
import type { Metadata } from "next";
import { IcueWidgetClient } from "@/components/widget/icue-widget-client";
import "./widget.css";

export const metadata: Metadata = {
  title: "iCUE Widget",
  description:
    "A touch scoreboard, live rink and fantasy stats for XENEON EDGE and second screens.",
};

export default function WidgetPage() {
  return (
    <main className="console">
      <Suspense
        fallback={
          <div role="status" className="idle">
            Loading scores…
          </div>
        }
      >
        <IcueWidgetClient />
      </Suspense>
    </main>
  );
}
