import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Render 360° viewer",
  description: "Drag-to-spin exteriors with unit hotspots, interior panoramas without WebGL, and live availability from a CRM.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans">{children}</body>
    </html>
  );
}
