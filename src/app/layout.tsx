import type { Metadata } from "next";
import { Cairo, Vazirmatn } from "next/font/google";
import { CurrencyProvider } from "@/components/marketplace/CurrencyProvider";
import { ThemeProvider } from "@/components/marketplace/ThemeProvider";
import { SiteHeader } from "@/components/marketplace/SiteHeader";
import { SiteFooter } from "@/components/marketplace/SiteFooter";
import "./globals.css";

const vazirmatn = Vazirmatn({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  variable: "--font-vazirmatn",
  display: "swap",
});

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["600", "700", "800", "900"],
  variable: "--font-cairo",
  display: "swap",
});

export const metadata: Metadata = {
  title: "تَمّ — سوق الخدمات المصغرة العراقي",
  description:
    "منصة عراقية لبيع وشراء الخدمات الرقمية المصغرة بحماية الضمان المالي والدفع عبر زين كاش وكي كارد.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="ar"
      dir="rtl"
      suppressHydrationWarning
      className={`${vazirmatn.variable} ${cairo.variable} dark`}
    >
      <body className="min-h-screen flex flex-col font-sans antialiased">
        <ThemeProvider>
          <CurrencyProvider>
            <SiteHeader />
            <main className="flex-1 pb-20 lg:pb-0">{children}</main>
            <SiteFooter />
          </CurrencyProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
