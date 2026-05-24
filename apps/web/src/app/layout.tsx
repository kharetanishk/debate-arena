import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Debate Arena",
  description: "Live voice-based AI debate simulator",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
