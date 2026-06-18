import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { SessionProvider } from "@/contexts/SessionContext";
import { OrdersProvider } from "@/contexts/OrdersContext";
import { ProductsProvider } from "@/contexts/ProductsContext";
import { FinanceProvider } from "@/contexts/FinanceContext";
import { SettingsProvider } from "@/contexts/SettingsContext";
import { PrinterProvider } from "@/contexts/PrinterContext";
import PrintManager from "@/components/print/PrintManager";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "GestorJet - SaaS Food Service",
  description: "Ecossistema operacional completo para restaurantes e delivery",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className={`${inter.className} overflow-hidden`}>
        <ThemeProvider attribute="class" defaultTheme="dark" forcedTheme="dark" disableTransitionOnChange>
          <SessionProvider>
            <SettingsProvider>
              <PrinterProvider>
                <ProductsProvider>
                  <OrdersProvider>
                    <FinanceProvider>
                      {children}
                      <PrintManager />
                    </FinanceProvider>
                  </OrdersProvider>
                </ProductsProvider>
              </PrinterProvider>
            </SettingsProvider>
          </SessionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
