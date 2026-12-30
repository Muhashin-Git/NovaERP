import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { MotionProvider } from "@/providers/MotionProvider";
import { PwaProvider } from "@/providers/PwaProvider";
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

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f7fc" },
    { media: "(prefers-color-scheme: dark)", color: "#061612" },
  ],
};

export const metadata: Metadata = {
  applicationName: "NovaERP",
  title: "NovaERP | AI & Omnichannel Commerce OS",
  description:
    "Unified enterprise platform with AI Copilot, Invoice OCR 3-Way Match, Offline-First PWA POS, Omnichannel Connectors & Vendor Portal.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "NovaERP",
  },
  formatDetection: {
    telephone: false,
  },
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
            <PwaProvider>
              <ToastProvider>
                <PwaRegistrar />
                {children}
              </ToastProvider>
            </PwaProvider>
          </ThemeProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
