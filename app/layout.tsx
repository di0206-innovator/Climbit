import type { Metadata } from "next";
import localFont from "next/font/local";
import { ClerkProvider } from "@clerk/nextjs";
import Header from "../components/Header";
import Providers from "../components/Providers";
import { Analytics } from "@vercel/analytics/react";
import { WebVitals } from "../components/WebVitals";
import "./globals.css";
import { headers } from "next/headers";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const viewport = {
  themeColor: "#00CC66",
};

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://climbit.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Climbit | Personalised Carbon Awareness Decision Engine",
  description: "Understand your carbon footprint, identify high-impact lifestyle habits, and discover the single best climate action to take next based on ROI, cost, and effort.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Climbit",
  },
  openGraph: {
    title: "Climbit | AI Climate Decision Engine",
    description: "Discover the single highest-ROI climate action tailored for your lifestyle.",
    url: siteUrl,
    images: ["/dashboard.png"],
    siteName: "Climbit",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Climbit",
    description: "The AI Climate Decision Engine.",
    images: ["/dashboard.png"],
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Reading the nonce also makes pages render per request, which a nonce-based CSP needs
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <ClerkProvider nonce={nonce}>
          <Providers>
            <Header />
            {children}
          </Providers>
          <Analytics />
          <WebVitals />
        </ClerkProvider>
      </body>
    </html>
  );
}
