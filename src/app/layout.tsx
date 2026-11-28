import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CodeRead",
  description: "Practice reading and reviewing real open-source code with an AI Socratic tutor.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="h-screen overflow-hidden font-sans">{children}</body>
    </html>
  );
}
