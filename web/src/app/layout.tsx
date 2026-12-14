import type { Metadata } from "next";
import { Inter_Tight, JetBrains_Mono, Noto_Nastaliq_Urdu } from "next/font/google";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { GridBackground } from "@/components/GridBackground";
import { ClosingCta } from "@/components/ClosingCta";
import { VigilProvider } from "@/lib/store";

const inter = Inter_Tight({ variable: "--font-inter-tight", subsets: ["latin"], display: "swap" });
const mono = JetBrains_Mono({ variable: "--font-jetbrains-mono", subsets: ["latin"], display: "swap" });
const urdu = Noto_Nastaliq_Urdu({ variable: "--font-noto-urdu", subsets: ["arabic"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL("https://vigil-factory.vercel.app"),
  title: "Vigil, an AI maintenance engineer",
  description:
    "Vigil predicts machine failures 24 hours ahead, answers in Urdu or English, and writes the work order for you.",
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/apple-icon", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "Vigil — AI maintenance engineer for Pakistani factories",
    description:
      "Vigil predicts machine failures 24 hours ahead, answers in Urdu or English, and writes the work order for you.",
    url: "https://vigil-factory.vercel.app",
    siteName: "Vigil",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Vigil — AI maintenance engineer for Pakistani factories",
    description:
      "Vigil predicts machine failures 24 hours ahead, answers in Urdu or English, and writes the work order for you.",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${mono.variable} ${urdu.variable}`}>
      <body suppressHydrationWarning className="relative min-h-screen overflow-x-hidden">
        <GridBackground />
        <VigilProvider>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2"
          >
            Skip to content
          </a>
          <Nav />
          <main id="main" className="mx-auto w-full max-w-[1180px] px-4 pb-8 pt-6 sm:px-6">
            {children}
          </main>
          <ClosingCta />
        </VigilProvider>
      </body>
    </html>
  );
}
