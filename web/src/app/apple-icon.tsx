import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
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
          background: "#FFFFFF",
        }}
      >
        <svg width="150" height="150" viewBox="0 0 26 26" fill="none">
          <rect x="2" y="2" width="22" height="22" rx="7" fill="#A7F374" stroke="#1F201C" strokeWidth="2" />
          <path d="M8 13h3l2-4 2 8 2-4h1" stroke="#1F201C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    ),
    size,
  );
}
