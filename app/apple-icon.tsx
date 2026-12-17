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
        background: "#101015",
      }}
    >
      <div
        style={{
          width: 138,
          height: 95,
          display: "flex",
          background: "#beabff",
          borderRadius: "50%",
          transform: "rotate(-22deg)",
        }}
      >
        <div
          style={{
            width: 138,
            height: 65,
            background: "#beabff",
            border: "7px solid #101015",
            borderRadius: "50%",
          }}
        />
      </div>
    </div>,
    size,
  );
}
