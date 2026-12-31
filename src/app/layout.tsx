import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { product } from "@config";
import { env } from "@/server/env";
import "./style.css";

export const generateMetadata = (): Metadata => ({
  metadataBase: new URL(env.appUrl),
  title: { default: `${product.name}: the wedding day, re-planned when it runs late`, template: `%s | ${product.name}` },
  description: "Say how late it is. Trainbearer works out the rest of the wedding day and gives every supplier their own new times by link.",
  openGraph: { siteName: product.name, type: "website", images: [{ url: "/share.png", width: 1200, height: 630, alt: "A wedding day drawn as a length of blue cloth, gathered where time was taken in" }] },
  twitter: { card: "summary_large_image" },
  appleWebApp: { title: product.name },
  icons: { icon: "/icon.svg", apple: "/icon-192.png" },
});
/** The public address is known when the server runs, not when it is built. */
export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#1D3BB3", width: "device-width", initialScale: 1 };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head><link rel="preload" href="/mona-sans.woff2" as="font" type="font/woff2" crossOrigin="anonymous" /></head>
      <body>{children}</body>
    </html>
  );
}
