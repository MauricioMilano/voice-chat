import type { Metadata } from "next";
import { Inter, Manrope } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Voice Interface for AI",
  description: "A voice interface for discovering and interacting with AI tools and agents",
};

import { Toaster } from "@/components/ui/sonner";
import { SettingsProvider } from "@/hooks/use-settings";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${inter.variable} ${manrope.variable} font-sans antialiased bg-canvas text-ink`}
      >
        <SettingsProvider>
          {children}
          <Toaster position="top-center" />
        </SettingsProvider>
      </body>
    </html>
  );
}
