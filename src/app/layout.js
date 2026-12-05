import {
  Geist,
  Geist_Mono,
  Playfair_Display,
  Inter,
  Montserrat,
} from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import "../assets/css/styles.scss";
import PageTracker from "../components/PageTracker";

const inter = Inter({ subsets: ["latin"] });
import { futura } from "./font";
import Header from "../components/header";
import CartDrawer from "../components/cart-drawer";
import CheckoutDrawer from "../components/checkout-drawer";
import ReduxProvider from "../store/provider";
import PopupProvider from "../components/loginpopup/PopupProvider";
import OfferPopupProvider from "../components/offer-popup/OfferPopupProvider";
import LayoutWrapper from "../components/LayoutWrapper";
import AuthLoader from "../components/AuthLoader";
import ChatwootSync from "../components/ChatwootSync";
import Footer from "../components/footer";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Analytics } from "@vercel/analytics/react";
import CartSync from "../components/shopping-cart/cartsync";
import MetaPixel from "../components/MetaPixel";
import MetaPageTracker from "../components/MetaPageTracker";
import AutoPushPrompt from "../components/AutoPushPrompt";
import { GoogleTagManager } from "@next/third-parties/google";
import MicrosoftClarity from "../components/MicrosoftClarity";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  ),
  title: {
    default: "Dhirago | Luxury Indian Menswear",
    template: "%s ",
  },
  description:
    "Dhirago is a luxury Indian menswear brand from Udaipur. Shop handcrafted shirts, jackets, and timeless garments with natural fabrics and thoughtful craft.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Dhirago",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/android-chrome-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    shortcut: "/favicon.ico",
  },
  alternates: {
    canonical: "/",
  },
  robots: (() => {
    const allowIndexing = process.env.NEXT_PUBLIC_ALLOW_INDEXING === "true";
    return {
      index: allowIndexing,
      follow: allowIndexing,
      googleBot: {
        index: allowIndexing,
        follow: allowIndexing,
      },
    };
  })(),
  verification: {
    google: "VAG1hHNGSz3usCxHr8pXpFnc5DY42snyTnwXp2A2PiY",
  },
    other: {
    "p:domain_verify": "d150942f3295ffc9c70aa454d969eabc",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className={`${futura.variable} `}>
        {/* Sitewide Organization / Brand / WebSite JSON-LD lives on the homepage only */}
        <GoogleTagManager gtmId="GTM-5TDSXPBS" />

        <div className="app-main">
          <MetaPixel />

          <ReduxProvider>
            <AuthLoader />
            <PopupProvider>
              <OfferPopupProvider>
                <Header />
                <CartDrawer />
                <CheckoutDrawer />
                <AutoPushPrompt />

                <LayoutWrapper>
                  <CartSync />
                  <ChatwootSync />
                  <Suspense fallback={null}>
                    <PageTracker />
                  </Suspense>
                  <Suspense fallback={null}>
                    <MetaPageTracker />
                  </Suspense>
                  <MicrosoftClarity />
                  {children}
                  <Analytics />
                  <SpeedInsights />
                </LayoutWrapper>

                <Footer />
              </OfferPopupProvider>
            </PopupProvider>
          </ReduxProvider>
        </div>
      </body>
    </html>
  );
}
