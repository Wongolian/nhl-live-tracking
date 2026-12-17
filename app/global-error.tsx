"use client";
export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          background: "#171620",
          color: "#fff",
          fontFamily: "system-ui",
          padding: "10vw",
        }}
      >
        <strong style={{ color: "#beabff" }}>Overtime</strong>
        <h1>Unable to load Overtime</h1>
        <button style={{ padding: 14 }} onClick={reset}>
          Try again
        </button>
      </body>
    </html>
  );
}
