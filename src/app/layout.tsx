import { ThemeProvider } from "@/components/providers/theme-provider";
import { StoreProvider } from "@/components/providers/store-provider";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import "blobatar/motion.css";
import type { Metadata } from "next";
import { Newsreader, Space_Grotesk } from "next/font/google";
import { Navbar } from "@/components/common/navbar";
import { Footer } from "@/components/common/footer";
import { ViewTransitions } from "next-view-transitions";
import { siteName, siteOrigin } from "@/lib/siteMetadata";
import { jsonLdScript, organizationJsonLd, websiteJsonLd } from "@/lib/seo/jsonld";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
});

/**
 * One reading serif for post bodies only. UI and display stay in Space Grotesk,
 * so the editorial pages feel different without a second visual language.
 */
const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  applicationName: siteName,
  title: { default: siteName, template: "%s | " + siteName },
  description:
    "A community home for r/BangaloreBikes and motorcycle riders of every brand in Bengaluru.",
  keywords: [
    "bangalore bikes",
    "bengaluru motorcycle community",
    "bangalore bike rides",
    "weekend rides from bangalore",
    "karnataka motorcycle touring",
    "motorcycle maintenance bangalore",
  ],
  authors: [{ name: siteName, url: siteOrigin }],
  creator: siteName,
  publisher: siteName,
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
          className={`${spaceGrotesk.className} ${spaceGrotesk.variable} ${newsreader.variable} antialiased`}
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
        </body>
      </html>
    </ViewTransitions>
  );
}
