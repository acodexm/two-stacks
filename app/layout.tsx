import type { Metadata, Viewport } from "next";
import "@fontsource-variable/nunito";
import "@fontsource/calistoga/latin.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Two Stacks",
  description:
    "Play one card on each stack. Keep the gaps small and finish closest to zero. A card game for 2–6 players, solo or with friends.",
  icons: { icon: "/favicon.svg" },
  referrer: "no-referrer",
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#063d32",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
