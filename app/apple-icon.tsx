import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};

export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0f172a",
          borderRadius: 36,
        }}
      >
        <div
          style={{
            width: 136,
            height: 96,
            borderRadius: 34,
            border: "8px solid #f8fafc",
            background: "#1e293b",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 26px",
            position: "relative",
          }}
        >
          <div style={{ width: 7, height: "100%", background: "#3b82f6" }} />
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 999,
              border: "6px solid #38bdf8",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                width: 12,
                height: 12,
                borderRadius: 999,
                background: "#ef4444",
              }}
            />
          </div>
          <div style={{ width: 7, height: "100%", background: "#3b82f6" }} />
        </div>
      </div>
    ),
    { ...size }
  );
}
