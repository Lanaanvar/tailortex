import type { Metadata } from "next";
import { Geist } from "next/font/google";

import AuthGate from "@/components/auth/AuthGate";
import "./globals.css";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
});

export const metadata: Metadata = {
  title: "TailorTeX | Resume Workspace",
  description: "An AI-powered LaTeX resume tailoring workspace.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${geist.className} antialiased`}>
        <AuthGate>{children}</AuthGate>
      </body>
    </html>
  );
}
