import type { Metadata } from "next";
import {
  Fragment_Mono,
  Inter,
  Noto_Sans_Devanagari,
} from "next/font/google";
import { StoreProvider } from "@/context/StoreContext";
import { BrandedSplashOverlay } from "@/components/ui/BrandedSplashScreen";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const notoSansDevanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-devanagari",
  display: "swap",
});

const fragmentMono = Fragment_Mono({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-fragment-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Apna Bazaar — Neighbourhood Grocery Marketplace",
  description:
    "Discover nearby kirana stores, compare basket prices, and order daily essentials across trusted local shops.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${notoSansDevanagari.variable} ${fragmentMono.variable} h-full antialiased`}
    >
      <body className="botanical-canvas text-on-background font-body min-h-screen flex flex-col">
        <StoreProvider>
          {children}
          <BrandedSplashOverlay />
        </StoreProvider>
      </body>
    </html>
  );
}
