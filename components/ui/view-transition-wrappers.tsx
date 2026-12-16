import { ViewTransition, type ReactNode } from "react";

/**
 * Reusable directional page transition wrapper for Next.js App Router pages.
 * Responds to `nav-forward` and `nav-back` transition types while keeping
 * untyped transitions (e.g., background revalidations) silent.
 */
export function DirectionalTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition
      enter={{
        "nav-forward": "nav-forward",
        "nav-back": "nav-back",
        default: "none",
      }}
      exit={{
        "nav-forward": "nav-forward",
        "nav-back": "nav-back",
        default: "none",
      }}
      default="none"
    >
      {children}
    </ViewTransition>
  );
}
