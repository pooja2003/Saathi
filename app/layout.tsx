import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Saathi",
  description: "AI business partner inside Paytm for Business",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#002E6E",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // Browser extensions (ColorZilla, Grammarly, password managers) inject
    // attributes onto <body> before React hydrates, which React then reports as
    // a mismatch. Suppressing it here covers attributes on this element only,
    // so a genuine mismatch in our own markup still surfaces.
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
