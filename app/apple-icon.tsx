import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        width: 180,
        height: 180,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#0a1422",
      }}
    >
      <div
        style={{
          width: 138,
          height: 95,
          display: "flex",
          background: "#c1ff50",
          borderRadius: "50%",
          transform: "rotate(-22deg)",
        }}
      >
        <div
          style={{
            width: 138,
            height: 65,
            background: "#c1ff50",
            border: "7px solid #0a1422",
            borderRadius: "50%",
          }}
        />
      </div>
    </div>,
    size,
  );
}
