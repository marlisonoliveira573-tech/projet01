"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Printer as PrinterIcon, Wifi, WifiOff, CheckCircle2 } from "lucide-react";

interface PrintJob {
  id: string;
  orderNumber: string;
  customerName: string;
  time: string;
  status: 'printing' | 'completed' | 'failed';
}

export default function PrinterSpooler() {
  const [isConnected, setIsConnected] = useState(false);
  const [jobs, setJobs] = useState<PrintJob[]>([]);

  // Simula conexão WebSocket
  useEffect(() => {
    setTimeout(() => setIsConnected(true), 1500);

    // Simula a chegada de um pedido e impressão automática a cada 15 segundos
    const interval = setInterval(() => {
      const newJob: PrintJob = {
        id: Math.random().toString(36).substr(2, 9),
        orderNumber: `#${Math.floor(Math.random() * 1000) + 1000}`,
        customerName: "Cliente Automático",
        time: new Date().toLocaleTimeString(),
        status: 'printing'
      };

      setJobs(prev => [newJob, ...prev].slice(0, 50)); // Guarda histórico de 50

      // Dispara comando de impressão nativo (simulado)
      console.log(`[SPOOLER] Imprimindo pedido ${newJob.orderNumber} via WebSockets!`);
      // Em produção, aqui ficaria a chamada real: window.print() para Silent Print via Chrome Kiosk Mode 
      // ou comunicação com QZ Tray para impressoras não-fiscais USB.

      setTimeout(() => {
        setJobs(prev => prev.map(job => 
          job.id === newJob.id ? { ...job, status: 'completed' } : job
        ));
      }, 2000);

    }, 15000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Spooler de Impressão (Automático)</h1>
          <p className="text-muted-foreground mt-1">Este terminal deve ficar aberto em background para imprimir pedidos automaticamente.</p>
        </div>
        
        <div className={`px-4 py-2 rounded-full flex items-center gap-2 text-sm font-medium ${isConnected ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'}`}>
          {isConnected ? <Wifi size={18} /> : <WifiOff size={18} />}
          {isConnected ? "Conectado ao Servidor (WebSockets)" : "Conectando..."}
        </div>
      </div>

      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="p-6 border-b border-border/50 bg-muted/20 flex items-center gap-4">
          <div className="p-3 bg-primary/10 rounded-xl text-primary">
            <PrinterIcon size={24} />
          </div>
          <div>
            <h2 className="text-xl font-semibold">Fila de Impressão em Tempo Real</h2>
            <p className="text-sm text-muted-foreground">Nenhuma interação manual necessária. Os pedidos são impressos no momento que chegam.</p>
          </div>
        </div>

        <div className="divide-y divide-border/50">
          {jobs.length === 0 && (
            <div className="p-12 text-center text-muted-foreground">
              Aguardando novos pedidos...
            </div>
          )}
          {jobs.map((job) => (
            <motion.div 
              key={job.id}
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-4 flex items-center justify-between hover:bg-muted/10 transition-colors"
            >
              <div className="flex items-center gap-4">
                <div className={`p-2 rounded-lg ${job.status === 'completed' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-accent/10 text-accent animate-pulse'}`}>
                  <CheckCircle2 size={20} />
                </div>
                <div>
                  <p className="font-semibold">{job.orderNumber} - {job.customerName}</p>
                  <p className="text-xs text-muted-foreground">{job.time}</p>
                </div>
              </div>
              <div className="text-sm font-medium">
                {job.status === 'printing' ? (
                  <span className="text-accent animate-pulse">Imprimindo...</span>
                ) : (
                  <span className="text-emerald-500">Impresso com Sucesso</span>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
