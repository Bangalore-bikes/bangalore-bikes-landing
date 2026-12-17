import { ThemeProvider } from "@/components/providers/theme-provider";
import { StoreProvider } from "@/components/providers/store-provider";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";
import "blobatar/motion.css";
import type { Metadata } from "next";
import { Archivo, Figtree, Source_Serif_4 } from "next/font/google";
import { Navbar } from "@/components/common/navbar";
import { Footer } from "@/components/common/footer";
import { ViewTransitions } from "next-view-transitions";
import { siteName, siteOrigin } from "@/lib/siteMetadata";
import { jsonLdScript, organizationJsonLd, websiteJsonLd } from "@/lib/seo/jsonld";

const figtree = Figtree({
  subsets: ["latin"],
  variable: "--font-figtree",
});

const archivo = Archivo({
  subsets: ["latin"],
  variable: "--font-archivo",
  weight: ["500", "600", "700"],
});

/**
 * Reading serif reserved strictly for long-form Markdown article bodies (.post-body).
 */
const sourceSerif = Source_Serif_4({
  subsets: ["latin"],
  variable: "--font-source-serif",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  applicationName: siteName,
  title: { default: siteName, template: "%s | " + siteName },
  description:
    "Bangalore Bikes (r/BangaloreBikes) is Bengaluru's community for motorcycle rides, 800+ bike destinations across Karnataka, trusted garages, and route logs.",
  keywords: [
    "bangalore bikes",
    "bikes in bangalore",
    "bengaluru motorcycle community",
    "bangalore bike rides",
    "bike riding groups bangalore",
    "weekend bike rides from bangalore",
    "bike mechanics bangalore",
    "motorcycle garages bangalore",
    "karnataka motorcycle touring",
    "r/BangaloreBikes",
  ],
  authors: [{ name: siteName, url: siteOrigin }],
  creator: siteName,
  publisher: siteName,
  ...(process.env.GOOGLE_SITE_VERIFICATION || process.env.BING_SITE_VERIFICATION
    ? {
        verification: {
          ...(process.env.GOOGLE_SITE_VERIFICATION
            ? { google: process.env.GOOGLE_SITE_VERIFICATION.trim() }
            : {}),
          ...(process.env.BING_SITE_VERIFICATION
            ? { other: { "msvalidate.01": process.env.BING_SITE_VERIFICATION.trim() } }
            : {}),
        },
      }
    : {}),
  alternates: {
    types: {
      "application/rss+xml": `${siteOrigin}/rss.xml`,
    },
  },
  openGraph: {
    siteName,
    locale: "en_IN",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ViewTransitions>
      <html lang="en" suppressHydrationWarning>
        <body
          className={`${figtree.className} ${figtree.variable} ${archivo.variable} ${sourceSerif.variable} antialiased`}
        >
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: jsonLdScript([organizationJsonLd(), websiteJsonLd()]),
            }}
          />
          <StoreProvider>
            <ThemeProvider
              attribute="class"
              defaultTheme="system"
              enableSystem
              disableTransitionOnChange
            >
              <div className="min-h-svh flex flex-col">
                <a
                  href="#main-content"
                  className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-background focus:px-4 focus:py-3 focus:text-foreground focus:underline"
                >
                  Skip to content
                </a>
                <Navbar />
                <div
                  id="main-content"
                  tabIndex={-1}
                  className="mx-auto mt-16 flex w-full max-w-7xl grow flex-col px-4 sm:px-8 scroll-mt-20"
                >
                  {children}
                </div>
                <Footer />
              </div>
            </ThemeProvider>
          </StoreProvider>
          <Analytics />
          <SpeedInsights />
        </body>
      </html>
    </ViewTransitions>
  );
}
