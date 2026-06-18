"use client";

import { useEffect, useState } from "react";
import { useOrders } from "@/contexts/OrdersContext";
import { useSettings } from "@/contexts/SettingsContext";
import { usePrinter } from "@/contexts/PrinterContext";
import { generateReceiptBuffer } from "@/lib/escpos";

export default function PrintManager() {
  const { orderToPrint, clearPrint, addOrder, triggerPrint } = useOrders();
  const { settings } = useSettings();
  const { writeToPrinter, isConnected } = usePrinter();
  const [isPrinting, setIsPrinting] = useState(false);

  // Efeito para disparar a janela de impressão quando houver um pedido
  useEffect(() => {
    if (orderToPrint && !isPrinting && isConnected) {
      setIsPrinting(true);
      
      const printDirectly = async () => {
        try {
          const buffer = generateReceiptBuffer(orderToPrint, settings);
          await writeToPrinter(buffer);
        } catch (err) {
          console.error("Erro na impressão ESC/POS:", err);
        } finally {
          clearPrint();
          setIsPrinting(false);
        }
      };

      printDirectly();
    }
  }, [orderToPrint, isPrinting, clearPrint, settings, writeToPrinter, isConnected]);

  // Não precisamos mais renderizar o ThermalReceipt na tela
  return null;
}
