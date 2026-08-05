import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import "leaflet/dist/leaflet.css";
import { SessionProvider } from "@/contexts/SessionContext";
import { OrdersProvider } from "@/contexts/OrdersContext";
import { CouriersProvider } from "@/contexts/CouriersContext";
import { ProductsProvider } from "@/contexts/ProductsContext";
import { CategoriesProvider } from "@/contexts/CategoriesContext";
import { FinanceProvider } from "@/contexts/FinanceContext";
import { SettingsProvider } from "@/contexts/SettingsContext";
import { PrinterProvider } from "@/contexts/PrinterContext";
import PrintManager from "@/components/print/PrintManager";
import { Toaster } from "react-hot-toast";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "GestorJet - SaaS Food Service",
  description: "Ecossistema operacional completo para restaurantes e delivery",
  manifest: "/courier-manifest.json",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className="dark" suppressHydrationWarning>
      <body className={`${inter.className}`}>
        <SessionProvider>
          <SettingsProvider>
            <PrinterProvider>
              <CategoriesProvider>
                <ProductsProvider>
                  <OrdersProvider>
                    <FinanceProvider>
                      <CouriersProvider>
                        {children}
                        <PrintManager />
                        <Toaster position="top-right" />
                      </CouriersProvider>
                    </FinanceProvider>
                  </OrdersProvider>
                </ProductsProvider>
              </CategoriesProvider>
            </PrinterProvider>
          </SettingsProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
