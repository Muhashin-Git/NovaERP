import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { MotionProvider } from "@/providers/MotionProvider";
import { ThemeProvider } from "@/providers/ThemeProvider";
import { ToastProvider } from "@/providers/ToastProvider";
import { PwaRegistrar } from "@/components/layout/PwaRegistrar";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "NovaERP | AI & Omnichannel Commerce OS",
  description:
    "Unified enterprise platform with AI Copilot, Invoice OCR 3-Way Match, Offline-First PWA POS, Omnichannel Connectors & Vendor Portal.",
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body
        className="font-sans selection:bg-indigo-500/20 selection:text-indigo-700 dark:selection:bg-emerald-500/30 dark:selection:text-emerald-200"
        suppressHydrationWarning
      >
        <MotionProvider>
          <ThemeProvider>
            <PwaRegistrar />
            <ToastProvider>{children}</ToastProvider>
          </ThemeProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
