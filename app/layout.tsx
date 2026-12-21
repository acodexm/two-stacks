import type { Metadata, Viewport } from "next";
import "@fontsource-variable/nunito";
import "@fontsource/calistoga";
import { labels } from "@/i18n/messages";
import "./globals.css";

export const metadata: Metadata = {
  title: "Two Stacks",
  description: labels.en.description,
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
