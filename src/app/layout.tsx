import type { Metadata } from "next";
import { CurrencyProvider } from "@/components/marketplace/CurrencyProvider";
import { ThemeProvider } from "@/components/marketplace/ThemeProvider";
import { SiteHeader } from "@/components/marketplace/SiteHeader";
import { SiteFooter } from "@/components/marketplace/SiteFooter";
import "./globals.css";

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
      className="dark"
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Cairo:wght@600;700;800;900&family=Vazirmatn:wght@300;400;500;600;700;800;900&display=swap"
        />
      </head>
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
