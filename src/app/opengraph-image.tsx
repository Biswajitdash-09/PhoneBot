import { ImageResponse } from "next/og";
import { designTokens } from "@/lib/design-tokens";

export const alt = "PhoneBot: free AI chat inside a USSD menu";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The picture shown when a PhoneBot link is shared. */
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          width: "100%",
          height: "100%",
          padding: 96,
          background: designTokens.color.bg,
          color: designTokens.color.inkInverse,
        }}
      >
        <div style={{ fontSize: 40, color: designTokens.color.accent }}>PhoneBot</div>
        <div style={{ fontSize: 88, lineHeight: 1.1, marginTop: 24 }}>Free AI chat inside a USSD menu</div>
        <div style={{ fontSize: 36, marginTop: 40 }}>Dial a code, pick a number, read a short answer.</div>
      </div>
    ),
    size,
  );
}
