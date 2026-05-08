import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Scan Now",
  description: "Create, customize, and share QR codes that open your restaurant menu instantly. No apps. No hassle.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
