import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-mono",
});

function resolveMetadataBase(): URL {
  const raw = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (raw) {
    try {
      return new URL(raw);
    } catch {
      // Ignore invalid URL and use localhost fallback
    }
  }
  return new URL("http://localhost:3000");
}

export const viewport: Viewport = {
  themeColor: "#09090b",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: {
    default: "DevSpeak — Technical English Training for Software Engineers",
    template: "%s | DevSpeak",
  },
  description:
    "CEFR-adaptive (A1–C2) English communication simulator, 3-tier async writing lab, guided oral drills, and SM-2 spaced-repetition Error Vault built for software engineers in global teams.",
  applicationName: "DevSpeak",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "DevSpeak",
  },
  keywords: [
    "technical english for software engineers",
    "CEFR english simulator",
    "daily standup practice",
    "PR review english",
    "spaced repetition SM-2",
    "remote engineering communication",
  ],
  openGraph: {
    type: "website",
    siteName: "DevSpeak",
    title: "DevSpeak — Technical English Training for Software Engineers",
    description:
      "Practice Daily Standups, PR Code Defense, 3-tier Async Rewrites, and active SM-2 Error Vault drills calibrated from CEFR A1 to C2.",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "DevSpeak — Technical English for Global Engineering Teams",
    description:
      "CEFR-adaptive (A1–C2) remote work simulator, async writing lab, and semantic SM-2 Error Vault.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`dark ${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
