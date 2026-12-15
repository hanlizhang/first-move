import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { siteUrl } from "./site-url";
import "./globals.css";

// Static Latin instance of Fraunces (opsz 32, SOFT 65, WONK 0, wght 445).
const display = localFont({
  src: "./_brand/fraunces.woff2",
  weight: "445",
  variable: "--brand-display",
  fallback: ["Georgia", "serif"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "First Move",
  applicationName: "First Move",
  description: "Start small, focus gently and notice little wins with a pixel cat by your side.",
  appleWebApp: {
    capable: true,
    title: "First Move",
    statusBarStyle: "default",
  },
  other: {
    "apple-mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#fafaf7",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${display.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
