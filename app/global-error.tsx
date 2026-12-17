"use client";
export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          background: "#091522",
          color: "#fff",
          fontFamily: "system-ui",
          padding: "10vw",
        }}
      >
        <strong style={{ color: "#c1ff50" }}>RINKSIDE</strong>
        <h1>Unable to load Rinkside</h1>
        <button style={{ padding: 14 }} onClick={reset}>
          Try again
        </button>
      </body>
    </html>
  );
}
