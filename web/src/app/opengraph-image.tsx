import { ImageResponse } from "next/og";

export const alt = "Vigil — AI maintenance engineer for Pakistani factories";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 84px",
          background: "#FAFAF8",
          color: "#1F201C",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "24px" }}>
          <svg width="84" height="84" viewBox="0 0 26 26" fill="none">
            <rect x="2" y="2" width="22" height="22" rx="7" fill="#A7F374" stroke="#1F201C" strokeWidth="2" />
            <path d="M8 13h3l2-4 2 8 2-4h1" stroke="#1F201C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span style={{ fontSize: "58px", fontWeight: 700, letterSpacing: "-0.03em" }}>vigil</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div style={{ fontSize: "54px", fontWeight: 600, lineHeight: 1.12, letterSpacing: "-0.03em" }}>
            AI maintenance engineer for Pakistani factories.
          </div>
          <div style={{ fontSize: "28px", color: "#62645E", lineHeight: 1.35 }}>
            Predicts failures 24 hours ahead, guides repairs in Urdu or English, and creates work orders automatically.
          </div>
        </div>

        <div style={{ display: "flex", gap: "16px" }}>
          <div
            style={{
              background: "#A7F374",
              border: "2px solid #1F201C",
              borderRadius: "999px",
              padding: "10px 24px",
              fontSize: "22px",
              fontWeight: 600,
            }}
          >
            24h Failure Prediction
          </div>
          <div
            style={{
              background: "#FFFFFF",
              border: "2px solid #E7E8E3",
              borderRadius: "999px",
              padding: "10px 24px",
              fontSize: "22px",
              fontWeight: 500,
            }}
          >
            Urdu & English Voice RAG
          </div>
          <div
            style={{
              background: "#FFFFFF",
              border: "2px solid #E7E8E3",
              borderRadius: "999px",
              padding: "10px 24px",
              fontSize: "22px",
              fontWeight: 500,
            }}
          >
            Auto Work Orders & Alerts
          </div>
        </div>
      </div>
    ),
    size,
  );
}
