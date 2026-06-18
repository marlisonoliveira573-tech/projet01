"use client";

import { createContext, useContext, useState, ReactNode, useCallback, useEffect } from "react";

// Web Serial API types for TypeScript
interface SerialPort {
  getInfo: () => { usbVendorId?: number; usbProductId?: number };
  open: (options: { baudRate: number }) => Promise<void>;
  close: () => Promise<void>;
  writable: WritableStream<Uint8Array>;
  readable: ReadableStream<Uint8Array>;
}

declare global {
  interface Navigator {
    serial: {
      getPorts: () => Promise<SerialPort[]>;
      requestPort: (options?: { filters: any[] }) => Promise<SerialPort>;
      addEventListener: (type: string, listener: (e: any) => void) => void;
      removeEventListener: (type: string, listener: (e: any) => void) => void;
    };
  }
}

interface PrinterContextType {
  port: SerialPort | null;
  printerName: string;
  isConnected: boolean;
  isSupported: boolean;
  connectPrinter: () => Promise<boolean>;
  disconnectPrinter: () => Promise<void>;
  writeToPrinter: (data: Uint8Array) => Promise<boolean>;
}

const PrinterContext = createContext<PrinterContextType | undefined>(undefined);

export function PrinterProvider({ children }: { children: ReactNode }) {
  const [port, setPort] = useState<SerialPort | null>(null);
  const [printerName, setPrinterName] = useState<string>("Nenhuma impressora conectada");
  const [isConnected, setIsConnected] = useState(false);
  const [isSupported, setIsSupported] = useState(true);

  // Verifica suporte à API Web Serial
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.serial) {
      setIsSupported(false);
      setPrinterName("Navegador não suporta conexão USB direta");
    }
  }, []);

  const connectToPort = useCallback(async (selectedPort: SerialPort) => {
    try {
      await selectedPort.open({ baudRate: 9600 });
      setPort(selectedPort);
      setIsConnected(true);
      
      const info = selectedPort.getInfo();
      setPrinterName(`Impressora Térmica (VID: ${info.usbVendorId || 'Desconhecido'})`);
    } catch (err) {
      console.error("Erro ao abrir a porta serial:", err);
      setIsConnected(false);
      setPrinterName("Falha ao abrir conexão USB");
      throw err;
    }
  }, []);

  // Tenta auto-conectar na porta já autorizada anteriormente
  useEffect(() => {
    if (!isSupported || typeof navigator === 'undefined' || !navigator.serial) return;

    const autoConnect = async () => {
      try {
        const ports = await navigator.serial.getPorts();
        if (ports.length > 0) {
          const autoPort = ports[0];
          await connectToPort(autoPort);
        }
      } catch (err) {
        console.error("Erro ao auto-conectar impressora:", err);
      }
    };

    autoConnect();

    const handleDisconnect = (e: any) => {
      if (e.target === port || !port) {
        setPort(null);
        setIsConnected(false);
        setPrinterName("Impressora Desconectada do USB");
      }
    };

    const handleConnect = async (e: any) => {
      try {
        // Tentativa de reconexão automática quando o cabo é plugado de volta
        await connectToPort(e.target);
      } catch (err) {
        console.error("Falha na auto-reconexão USB", err);
      }
    };

    navigator.serial.addEventListener('disconnect', handleDisconnect);
    navigator.serial.addEventListener('connect', handleConnect);
    
    return () => {
      if (navigator.serial) {
        navigator.serial.removeEventListener('disconnect', handleDisconnect);
        navigator.serial.removeEventListener('connect', handleConnect);
      }
    };
  }, [isSupported, port, connectToPort]);

  const connectPrinter = useCallback(async (): Promise<boolean> => {
    if (!isSupported) {
      alert("Seu navegador não suporta conexão USB direta (Web Serial API). Use o Google Chrome ou Edge no computador.");
      return false;
    }

    try {
      const selectedPort = await navigator.serial.requestPort();
      await connectToPort(selectedPort);
      return true;
    } catch (err: any) {
      // O usuário fechou a janela ou clicou em Cancelar
      if (err.name === 'NotFoundError') {
        console.log("Seleção de porta USB cancelada pelo usuário.");
        return false;
      }
      console.error("Falha ao selecionar impressora:", err);
      alert("Houve um erro ao tentar conectar com a porta USB.");
      return false;
    }
  }, [isSupported, connectToPort]);

  const disconnectPrinter = useCallback(async () => {
    if (port) {
      try {
        await port.close();
      } catch (e) {
        console.error(e);
      }
    }
    setPort(null);
    setIsConnected(false);
    setPrinterName("Nenhuma impressora conectada");
  }, [port]);

  const writeToPrinter = useCallback(async (data: Uint8Array): Promise<boolean> => {
    if (!port || !port.writable) {
      console.warn("Nenhuma impressora ativa para imprimir.");
      return false;
    }

    if (port.writable.locked) {
      console.warn("A porta da impressora já está em uso (locked).");
      return false;
    }

    const writer = port.writable.getWriter();
    try {
      const writePromise = writer.write(data);
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error("Timeout ao comunicar com a impressora (sem papel ou travada)")), 8000)
      );
      
      await Promise.race([writePromise, timeoutPromise]);
      writer.releaseLock();
      return true;
    } catch (err) {
      console.error("Erro ao escrever na impressora:", err);
      try { writer.releaseLock(); } catch(e) {}
      return false;
    }
  }, [port]);

  return (
    <PrinterContext.Provider value={{ port, printerName, isConnected, isSupported, connectPrinter, disconnectPrinter, writeToPrinter }}>
      {children}
    </PrinterContext.Provider>
  );
}

export function usePrinter() {
  const ctx = useContext(PrinterContext);
  if (!ctx) throw new Error("usePrinter must be used within PrinterProvider");
  return ctx;
}
