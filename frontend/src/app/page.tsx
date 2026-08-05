"use client";

import { motion, AnimatePresence, animate, useInView } from "framer-motion";
import { ArrowRight, CheckCircle2, ChevronRight, Menu, X, MonitorPlay, Smartphone, Motorbike, LineChart, MessageCircle, Link as LinkIcon, ShieldCheck, MapPin, Headset, Landmark, LayoutList } from "lucide-react";
import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { createLead } from "@/app/actions";

// Array de imagens do Unsplash para o mosaico (imagens focadas em restaurantes/comida/entregadores)
const MOSAIC_IMAGES = [
  "https://images.unsplash.com/photo-1556910103-1c02745aae4d?q=80&w=800&auto=format&fit=crop", // Cozinha
  "https://images.unsplash.com/photo-1621252179027-94459d278660?q=80&w=800&auto=format&fit=crop", // Entregador
  "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?q=80&w=800&auto=format&fit=crop", // Hamburger
  "", // placeholder
  "https://images.unsplash.com/photo-1513104890138-7c749659a591?q=80&w=800&auto=format&fit=crop", // Pizza
  "", // placeholder
  "https://images.unsplash.com/photo-1583394838336-acd977736f90?q=80&w=800&auto=format&fit=crop", // Chef
  "https://images.unsplash.com/photo-1600565193348-f74bd3c7ccdf?q=80&w=800&auto=format&fit=crop", // Restaurante 
];

function AnimatedCounter({ from, to, duration = 2 }: { from: number, to: number, duration?: number }) {
  const nodeRef = useRef<HTMLSpanElement>(null);
  const inView = useInView(nodeRef, { once: true, margin: "-100px" });
  
  useEffect(() => {
    if (inView && nodeRef.current) {
      const controls = animate(from, to, {
        duration,
        onUpdate(value) {
          if (nodeRef.current) {
            nodeRef.current.textContent = Math.round(value).toString();
          }
        },
      });
      return () => controls.stop();
    }
  }, [from, to, duration, inView]);

  return <span ref={nodeRef}>{from}</span>;
}

export default function GestorJetCommercialLanding() {
  const [mounted, setMounted] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  
  // Form State
  const [formStep, setFormStep] = useState(1);
  const [leadEmail, setLeadEmail] = useState("");
  const [leadName, setLeadName] = useState("");
  const [leadPhone, setLeadPhone] = useState("");
  const [leadStoreName, setLeadStoreName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const router = useRouter();

  useEffect(() => {
    setMounted(true);
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formStep === 1) {
      if (!leadEmail) return;
      setFormStep(2);
      return;
    }

    if (formStep === 2) {
      if (!leadName || !leadPhone || !leadStoreName) {
        toast.error("Preencha todos os campos obrigatórios.");
        return;
      }
      setIsSubmitting(true);
      
      const loadingToast = toast.loading("Registrando...");
      const res = await createLead({
        email: leadEmail,
        name: leadName,
        phone: leadPhone,
        storeName: leadStoreName
      });
      
      if (res.success) {
        toast.dismiss(loadingToast);
        setFormStep(3); // Success step
      } else {
        toast.error(res.error, { id: loadingToast });
      }
      setIsSubmitting(false);
    }
  };

  if (!mounted) return null;

  return (
    <div className="min-h-screen bg-[#020202] text-zinc-100 font-sans selection:bg-blue-600/30">
      
      {/* ─── NAVBAR (Estilo iFood Parceiros) ─── */}
      <nav className={`fixed top-0 w-full z-50 transition-all duration-200 border-b ${isScrolled ? "bg-white border-zinc-200 shadow-sm py-3" : "bg-white border-zinc-200 py-4"}`}>
        <div className="max-w-[1400px] mx-auto px-4 md:px-8 flex items-center justify-between">
          
          <div className="flex items-center gap-6">
            {/* Logo */}
            <div className="flex items-center gap-2">
              <img src="/logo.png" alt="GestorJet" className="w-10 h-10 object-contain" />
              <span className="text-2xl font-bold tracking-tight">
                <span className="text-blue-600">Gestor</span><span className="text-zinc-600">Jet</span>
              </span>
            </div>
            {/* Pin / Location (Opcional, imitando iFood) */}
            <div className="hidden lg:flex items-center gap-2 text-xs text-zinc-600 border-l border-zinc-300 pl-6 cursor-pointer hover:text-blue-600 transition-colors">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"
                style={{ animation: 'bouncePin 1.5s ease-in-out infinite' }}>
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <span>
                <strong className="text-blue-600 block">Sua cidade</strong>
                Condições exclusivas
              </span>
              <ChevronRight size={14} />
            </div>
          </div>
          
          <div className="hidden lg:flex items-center gap-8 text-sm font-semibold text-zinc-600">
            <a href="#solucoes" className="hover:text-blue-600 transition-colors">Nossas Soluções</a>
            <a href="#beneficios" className="hover:text-white transition-colors flex items-center gap-1">Como funciona <ChevronRight size={14} className="rotate-90"/></a>
            <a href="#" className="hover:text-blue-600 transition-colors flex items-center gap-1">Ajuda <ChevronRight size={14} className="rotate-90"/></a>
          </div>

          <div className="flex items-center gap-3">
            <Link 
              href="/acesso"
              className="hidden md:block text-sm font-bold text-blue-600 hover:text-blue-700 transition-colors px-6 py-2.5 border border-blue-600 rounded-full hover:bg-blue-50"
            >
              Entrar no Portal
            </Link>
            <Link 
              href="/acesso"
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-full text-sm font-bold transition-all"
            >
              Cadastrar
            </Link>
          </div>

        </div>
      </nav>

      {/* ─── HERO SECTION (Estilo 1:1 iFood) ─── */}
      <section className="relative mt-[80px] h-auto min-h-[600px] md:h-[calc(100vh-80px)] w-full overflow-hidden flex items-center bg-[#111]">
        
        {/* Background Image (Fornecida pelo Usuário) */}
        <div className="absolute inset-0 bg-[url('/hero-bg.png')] bg-cover bg-center z-0" />
        
        {/* Escurecimento proporcional e suave sobre toda a imagem para garantir leitura */}
        <div className="absolute inset-0 z-[5] bg-black/60" />
        
        {/* Leve sombra apenas atrás do texto na esquerda, sem invadir o resto da imagem */}
        <div className="absolute inset-0 z-[5] bg-gradient-to-r from-black/60 to-transparent w-1/2" />

        {/* Foreground Content */}
        <div className="max-w-[1400px] mx-auto w-full px-6 relative z-10 grid grid-cols-1 md:grid-cols-12 items-center h-full pt-10 pb-10 md:pt-0 md:pb-0 gap-6 md:gap-10">
          
          {/* Lado Esquerdo - Título Forte */}
          <div className="md:col-span-7 pr-4 md:pr-0 md:-ml-4 lg:-ml-6">
            <h1 
              className="text-[2.8rem] md:text-6xl lg:text-[3.8rem] xl:text-[4.5rem] 2xl:text-[5.2rem] font-medium tracking-tight text-white leading-[1.05] mb-6 drop-shadow-lg"
              style={{ fontFamily: '"Poppins", sans-serif' }}
            >
              <span className="whitespace-nowrap">Conecte sua loja a</span> <br className="hidden lg:block" /><span className="whitespace-nowrap">milhões de clientes</span>
            </h1>
            <p 
              className="text-2xl md:text-[1.75rem] text-zinc-200 font-normal max-w-xl drop-shadow-md leading-snug"
              style={{ fontFamily: '"Poppins", sans-serif' }}
            >
              De sistema e de delivery a gente entende, venha para o GestorJet!
            </p>
          </div>

          {/* Lado Direito - Card Formulário */}
          <div className="md:col-span-5 flex justify-center md:justify-start md:pl-4 lg:pl-10 xl:pl-4">
            <div className="bg-white rounded-lg px-8 py-4 shadow-xl text-zinc-950 w-full max-w-[450px]" style={{ fontFamily: '"Poppins", sans-serif' }}>
              {formStep === 3 ? (
                <div className="py-6">
                  <div className="flex items-center gap-4 mb-6 pb-6 border-b border-zinc-100">
                    <div className="w-14 h-14 bg-[#00266e]/10 rounded-lg flex items-center justify-center shrink-0">
                      <CheckCircle2 size={32} className="text-[#00266e]" strokeWidth={2} />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-zinc-900 tracking-tight">Cadastro Concluído</h2>
                      <p className="text-sm font-medium text-zinc-500 mt-1">Solicitação recebida com sucesso</p>
                    </div>
                  </div>
                  
                  <div className="space-y-4 text-zinc-600 font-medium text-[15px] leading-relaxed">
                    <p>
                      Você acaba de dar o primeiro passo para transformar a gestão e escalar os lucros do seu negócio. Nossos especialistas já receberam sua solicitação.
                    </p>
                    <p>
                      Para garantirmos que o <strong>GestorJet</strong> seja perfeitamente adaptado à sua operação, fique de olho no seu WhatsApp: em poucos minutos faremos contato para liberar o seu acesso à plataforma.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <h2 className="text-[1.6rem] font-semibold mb-1 text-zinc-900 leading-tight">Cadastre seu restaurante no GestorJet</h2>
                  <p className="text-zinc-500 mb-3 font-medium text-[13.5px]">
                    {formStep === 1 ? "Entre e tenha o controle da sua operação!" : "Falta pouco! Preencha os dados abaixo."}
                  </p>
                  
                  <form onSubmit={handleLeadSubmit} className="space-y-3">
                    {formStep === 1 && (
                      <div>
                        <label className="text-[13.5px] font-semibold text-zinc-900 mb-1 block">E-mail*</label>
                        <input 
                          type="email" required
                          value={leadEmail} onChange={(e) => setLeadEmail(e.target.value)}
                          placeholder="email@email.com.br"
                          className="w-full border border-zinc-300 rounded-md px-3.5 py-2 text-[14.5px] font-normal text-zinc-800 outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-all placeholder:text-zinc-400"
                        />
                      </div>
                    )}

                    {formStep === 2 && (
                      <div className="space-y-3">
                        <div>
                          <label className="text-sm font-bold text-zinc-700 mb-1.5 block">Nome*</label>
                          <input 
                            type="text" required
                            value={leadName} onChange={(e) => setLeadName(e.target.value)}
                            placeholder="Seu nome"
                            className="w-full border border-zinc-300 rounded-lg px-4 py-2.5 text-base font-medium outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-all"
                          />
                        </div>
                        <div>
                          <label className="text-sm font-bold text-zinc-700 mb-1.5 block">Telefone / WhatsApp*</label>
                          <input 
                            type="text" required
                            value={leadPhone} onChange={(e) => setLeadPhone(e.target.value)}
                            placeholder="(11) 99999-9999"
                            className="w-full border border-zinc-300 rounded-lg px-4 py-2.5 text-base font-medium outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-all"
                          />
                        </div>
                        <div>
                          <label className="text-sm font-bold text-zinc-700 mb-1.5 block">Nome do estabelecimento*</label>
                          <input 
                            type="text" required
                            value={leadStoreName} onChange={(e) => setLeadStoreName(e.target.value)}
                            placeholder="Nome do seu restaurante ou pizzaria"
                            className="w-full border border-zinc-300 rounded-lg px-4 py-2.5 text-base font-medium outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-all"
                          />
                        </div>
                      </div>
                    )}

                    <button type="submit" disabled={isSubmitting} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold text-[15px] py-2.5 rounded-md transition-colors shadow-sm disabled:opacity-50 mt-1">
                      {isSubmitting ? "Aguarde..." : (formStep === 1 ? "Cadastrar agora" : "Concluir Cadastro")}
                    </button>
                  </form>
                  
                  <p className="text-[11px] text-zinc-500 mt-4 leading-relaxed text-center">
                    Ao continuar, você concorda em receber comunicações do GestorJet. Confira nossa <a href="#" className="underline hover:text-zinc-800">Declaração de Privacidade</a>.
                  </p>
                </>
              )}
            </div>
          </div>

        </div>
      </section>
      {/* ─── ESTATÍSTICAS E VANTAGENS (Estilo Referência B2B) ─── */}
      <section className="bg-white py-24 md:py-32 relative overflow-hidden text-center border-b border-zinc-200">
        
        {/* Decorative Blocks - Left */}
        <div className="hidden lg:block absolute left-0 top-[25%] w-24 h-24 bg-[#F5F5F5] rounded-[24px] -translate-x-1/2" />
        <div className="hidden lg:block absolute left-8 bottom-[15%] w-32 h-32 bg-blue-800 rounded-[24px] z-10" />
        <div className="hidden lg:block absolute left-24 bottom-[10%] w-28 h-28 bg-blue-600 rounded-[24px]" />
        
        {/* Decorative Blocks - Right */}
        <div className="hidden lg:block absolute right-16 top-[35%] w-20 h-20 bg-[#F5F5F5] rounded-[24px]" />
        <div className="hidden lg:block absolute right-0 bottom-[20%] w-32 h-32 bg-blue-600 rounded-[24px] translate-x-1/4" />
        <div className="hidden lg:block absolute right-12 bottom-[10%] w-28 h-28 bg-blue-900 rounded-[24px]" />
        <div className="hidden lg:block absolute right-[15%] bottom-[5%] w-24 h-24 bg-[#F5F5F5] rounded-[24px]" />

        <div className="max-w-7xl mx-auto px-6 relative z-10">
          
          {/* Numbers Row */}
          <div className="flex flex-col md:flex-row justify-center items-center gap-12 md:gap-24 mb-32">
            <div className="flex items-center justify-center gap-4">
              <span className="text-6xl md:text-[5.5rem] font-medium text-blue-800 tracking-tighter"><AnimatedCounter from={100} to={0} duration={2.5} /><span className="text-5xl">%</span></span>
              <span className="text-xs md:text-sm text-zinc-600 font-bold text-left leading-tight max-w-[100px]">de taxas<br/>escondidas</span>
            </div>
            <div className="flex items-center justify-center gap-4">
              <span className="text-6xl md:text-[5.5rem] font-medium text-blue-600 tracking-tighter"><AnimatedCounter from={0} to={100} duration={2.5} /><span className="text-5xl">%</span></span>
              <span className="text-xs md:text-sm text-zinc-600 font-bold text-left leading-tight max-w-[100px]">de gestão<br/>integrada</span>
            </div>
            <div className="flex items-center justify-center gap-4">
              <span className="text-6xl md:text-[5.5rem] font-medium text-amber-500 tracking-tighter"><AnimatedCounter from={1} to={24} duration={2.5} /><span className="text-5xl">h</span></span>
              <span className="text-xs md:text-sm text-zinc-600 font-bold text-left leading-tight max-w-[100px]">de suporte<br/>especializado</span>
            </div>
          </div>

          {/* Vantagens Title */}
          <h2 className="text-3xl md:text-4xl font-bold text-zinc-800 mb-20 tracking-tight">
            Vantagens de ser uma loja parceira
          </h2>

          {/* Vantagens Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 md:gap-16 text-left mb-24">
            
            {/* Item 1 */}
            <div>
              <div className="mb-6 text-blue-600 bg-blue-50 w-16 h-16 rounded-2xl flex items-center justify-center">
                <Smartphone className="w-8 h-8 stroke-[1.5]" />
              </div>
              <h3 className="text-lg font-bold text-zinc-900 mb-3">Cardápio Digital</h3>
              <p className="text-zinc-500 text-[15px] leading-relaxed font-medium">
                Receba pedidos diretamente no WhatsApp e PDV sem pagar comissões. Link personalizado para sua loja em segundos.
              </p>
            </div>

            {/* Item 2 */}
            <div>
              <div className="mb-6 text-blue-600 bg-blue-50 w-16 h-16 rounded-2xl flex items-center justify-center">
                <MonitorPlay className="w-8 h-8 stroke-[1.5]" />
              </div>
              <h3 className="text-lg font-bold text-zinc-900 mb-3">Frente de Caixa (PDV)</h3>
              <p className="text-zinc-500 text-[15px] leading-relaxed font-medium">
                Gerencie vendas no balcão e salão com velocidade. Controle de mesas, comandas, impressão e fechamento ágil.
              </p>
            </div>

            {/* Item 3 */}
            <div>
              <div className="mb-6 text-blue-600 bg-blue-50 w-16 h-16 rounded-2xl flex items-center justify-center">
                <LayoutList className="w-8 h-8 stroke-[1.5]" />
              </div>
              <h3 className="text-lg font-bold text-zinc-900 mb-3">Monitor de Preparo</h3>
              <p className="text-zinc-500 text-[15px] leading-relaxed font-medium">
                A cozinha recebe os pedidos instantaneamente em uma tela inteligente que organiza filas, prioridades e tempo de preparo.
              </p>
            </div>

            {/* Item 4 */}
            <div>
              <div className="mb-6 text-blue-600 bg-blue-50 w-16 h-16 rounded-2xl flex items-center justify-center">
                <Motorbike className="w-8 h-8 stroke-[1.5]" />
              </div>
              <h3 className="text-lg font-bold text-zinc-900 mb-3">App do Entregador</h3>
              <p className="text-zinc-500 text-[15px] leading-relaxed font-medium">
                Seus motoboys recebem as rotas em tempo real. Rastreamento por GPS, confirmação de entrega e despacho inteligente.
              </p>
            </div>

          </div>

          {/* CTA Button */}
          <Link 
            href="/acesso"
            className="inline-block bg-blue-600 hover:bg-blue-700 text-white font-bold px-10 py-4 rounded-xl transition-colors shadow-lg hover:shadow-blue-600/30"
          >
            Cadastrar minha loja no GestorJet
          </Link>
          
        </div>
      </section>

      {/* ─── PLANOS ─── */}
      <section className="bg-[#003799] py-24 px-6 text-white">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-center mb-16 tracking-tight">Conheça nossos planos</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12 items-stretch">
            
            {/* Plano Básico */}
            <div className="bg-white text-zinc-900 rounded-3xl p-8 md:p-10 shadow-2xl flex flex-col h-full">
              <div className="flex justify-between items-center mb-8 border-b border-zinc-200 pb-8">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center">
                    <Smartphone size={24} />
                  </div>
                  <h3 className="text-2xl font-bold">Essencial</h3>
                </div>
              </div>
              
              <div className="mb-8">
                <div className="flex items-baseline gap-1">
                  <span className="text-sm font-bold text-zinc-500">R$</span>
                  <span className="text-5xl font-black tracking-tighter">69,99</span>
                  <span className="text-zinc-500 font-bold">/mês</span>
                </div>
                <p className="text-sm text-zinc-500 mt-2 font-medium">Todas as ferramentas para você começar a vender.</p>
              </div>

              <div className="space-y-3 mb-10 flex-1">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="text-green-500 shrink-0 mt-0.5" size={18} />
                  <span className="text-sm font-medium text-zinc-600">Cardápio Digital (Receba sem taxas)</span>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="text-green-500 shrink-0 mt-0.5" size={18} />
                  <span className="text-sm font-medium text-zinc-600">Frente de Caixa (PDV) intuitivo</span>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="text-green-500 shrink-0 mt-0.5" size={18} />
                  <span className="text-sm font-medium text-zinc-600">Monitor de Preparo (KDS) para cozinha</span>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="text-green-500 shrink-0 mt-0.5" size={18} />
                  <span className="text-sm font-medium text-zinc-600">App do Entregador com rotas por GPS</span>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="text-green-500 shrink-0 mt-0.5" size={18} />
                  <span className="text-sm font-medium text-zinc-600">Gestão de Mesas e Comandas</span>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="text-green-500 shrink-0 mt-0.5" size={18} />
                  <span className="text-sm font-medium text-zinc-600">Relatórios financeiros em tempo real</span>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="text-green-500 shrink-0 mt-0.5" size={18} />
                  <span className="text-sm font-medium text-zinc-600">Cadastro ilimitado de produtos e adicionais</span>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="text-blue-600 shrink-0 mt-0.5" size={18} />
                  <span className="text-sm font-bold text-zinc-800">Bot de aviso de status de pedido no WhatsApp</span>
                </div>
              </div>
              
              <Link href="/acesso" className="w-full block text-center bg-zinc-100 text-zinc-800 hover:bg-zinc-200 font-bold py-4 rounded-xl transition-colors mt-auto">
                Assinar Plano Essencial
              </Link>
            </div>

            {/* Plano Avançado */}
            <div className="bg-white text-zinc-900 rounded-3xl p-8 md:p-10 shadow-2xl flex flex-col h-full relative border-2 border-blue-600 scale-105 z-10 hidden sm:flex">
              <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-blue-600 text-white px-5 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest shadow-lg">
                Mais Escolhido
              </div>

              <div className="flex justify-between items-center mb-8 border-b border-zinc-200 pb-8">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-blue-600 text-white rounded-xl flex items-center justify-center shadow-lg shadow-blue-600/30">
                    <MonitorPlay size={24} />
                  </div>
                  <h3 className="text-2xl font-bold">Pro</h3>
                </div>
              </div>
              
              <div className="mb-8">
                <div className="flex items-baseline gap-1">
                  <span className="text-sm font-bold text-zinc-500">R$</span>
                  <span className="text-5xl font-black tracking-tighter text-blue-600">169,00</span>
                  <span className="text-zinc-500 font-bold">/mês</span>
                </div>
                <p className="text-sm text-zinc-500 mt-2 font-medium">Automação avançada para escalar as vendas.</p>
              </div>

              <div className="space-y-3 mb-10 flex-1">
                <div className="flex items-start gap-3 pb-2 border-b border-zinc-100 mb-2">
                  <CheckCircle2 className="text-blue-600 shrink-0 mt-0.5" size={18} />
                  <span className="text-sm font-bold text-zinc-800">Tudo do Plano Essencial, mais:</span>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="text-green-500 shrink-0 mt-0.5" size={18} />
                  <span className="text-sm font-medium text-zinc-600">Campanhas de marketing em massa</span>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="text-green-500 shrink-0 mt-0.5" size={18} />
                  <span className="text-sm font-medium text-zinc-600">Bot de atendimento automático com IA</span>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="text-green-500 shrink-0 mt-0.5" size={18} />
                  <span className="text-sm font-medium text-zinc-600">Recuperador de vendas (Carrinho abandonado)</span>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="text-green-500 shrink-0 mt-0.5" size={18} />
                  <span className="text-sm font-medium text-zinc-600">Módulo de Cupons de Desconto e Fidelidade</span>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="text-green-500 shrink-0 mt-0.5" size={18} />
                  <span className="text-sm font-medium text-zinc-600">Pesquisa de Satisfação (NPS) automática</span>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="text-green-500 shrink-0 mt-0.5" size={18} />
                  <span className="text-sm font-medium text-zinc-600">Impressão inteligente (Multi-impressoras)</span>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="text-green-500 shrink-0 mt-0.5" size={18} />
                  <span className="text-sm font-medium text-zinc-600">Suporte técnico VIP prioritário</span>
                </div>
              </div>
              
              <Link href="/acesso" className="w-full block text-center bg-blue-600 text-white hover:bg-blue-700 font-bold py-4 rounded-xl transition-colors shadow-lg shadow-blue-600/30 mt-auto">
                Assinar Plano Pro
              </Link>
            </div>
            
            {/* Mobile Plano Avançado (without scale) */}
            <div className="bg-white text-zinc-900 rounded-3xl p-8 md:p-10 shadow-2xl flex flex-col h-full relative border-2 border-blue-600 sm:hidden">
              <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-blue-600 text-white px-5 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest shadow-lg">
                Mais Escolhido
              </div>

              <div className="flex justify-between items-center mb-8 border-b border-zinc-200 pb-8">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-blue-600 text-white rounded-xl flex items-center justify-center shadow-lg shadow-blue-600/30">
                    <MonitorPlay size={24} />
                  </div>
                  <h3 className="text-2xl font-bold">Pro</h3>
                </div>
              </div>
              
              <div className="mb-8">
                <div className="flex items-baseline gap-1">
                  <span className="text-sm font-bold text-zinc-500">R$</span>
                  <span className="text-5xl font-black tracking-tighter text-blue-600">169,00</span>
                  <span className="text-zinc-500 font-bold">/mês</span>
                </div>
                <p className="text-sm text-zinc-500 mt-2 font-medium">Automação avançada para escalar as vendas.</p>
              </div>

              <div className="space-y-3 mb-10 flex-1">
                <div className="flex items-start gap-3 pb-2 border-b border-zinc-100 mb-2">
                  <CheckCircle2 className="text-blue-600 shrink-0 mt-0.5" size={18} />
                  <span className="text-sm font-bold text-zinc-800">Tudo do Plano Essencial, mais:</span>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="text-green-500 shrink-0 mt-0.5" size={18} />
                  <span className="text-sm font-medium text-zinc-600">Campanhas de marketing em massa</span>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="text-green-500 shrink-0 mt-0.5" size={18} />
                  <span className="text-sm font-medium text-zinc-600">Bot de atendimento automático com IA</span>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="text-green-500 shrink-0 mt-0.5" size={18} />
                  <span className="text-sm font-medium text-zinc-600">Recuperador de vendas (Carrinho abandonado)</span>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="text-green-500 shrink-0 mt-0.5" size={18} />
                  <span className="text-sm font-medium text-zinc-600">Módulo de Cupons de Desconto e Fidelidade</span>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="text-green-500 shrink-0 mt-0.5" size={18} />
                  <span className="text-sm font-medium text-zinc-600">Pesquisa de Satisfação (NPS) automática</span>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="text-green-500 shrink-0 mt-0.5" size={18} />
                  <span className="text-sm font-medium text-zinc-600">Impressão inteligente (Multi-impressoras)</span>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="text-green-500 shrink-0 mt-0.5" size={18} />
                  <span className="text-sm font-medium text-zinc-600">Suporte técnico VIP prioritário</span>
                </div>
              </div>
              
              <Link href="/acesso" className="w-full block text-center bg-blue-600 text-white hover:bg-blue-700 font-bold py-4 rounded-xl transition-colors shadow-lg shadow-blue-600/30 mt-auto">
                Assinar Plano Pro
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ─── DEPOIMENTOS (SOCIAL PROOF) ─── */}
      <section className="bg-[#00266e] py-24 px-6 text-white">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-center mb-16 tracking-tight max-w-2xl mx-auto">
            O que nossos parceiros estão falando sobre vender com o GestorJet
          </h2>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            
            {/* Depoimento 1 */}
            <div className="bg-white text-zinc-900 rounded-lg overflow-hidden shadow-2xl flex flex-col">
              <div className="h-64 w-full bg-zinc-200 relative overflow-hidden">
                <img src="https://images.unsplash.com/photo-1583394838336-acd977736f90?q=80&w=800&auto=format&fit=crop" alt="RM Refeições" className="object-cover w-full h-full" />
              </div>
              <div className="p-8 flex-1 flex flex-col">
                <h3 className="text-xl font-bold mb-4 leading-snug">"O GestorJet nos ajudou a triplicar a quantidade de pedidos"</h3>
                <p className="text-zinc-600 text-sm leading-relaxed flex-1">
                  "As ferramentas do GestorJet ajudaram a RM Refeições a crescer e alcançar novos públicos. Hoje vendemos muito mais e não pagamos taxas absurdas por cada pedido!"
                </p>
                <div className="mt-6 pt-6 border-t border-zinc-200">
                  <span className="text-xs font-bold text-zinc-500">— Roberto da RM Refeições</span>
                </div>
              </div>
            </div>

            {/* Depoimento 2 */}
            <div className="bg-white text-zinc-900 rounded-lg overflow-hidden shadow-2xl flex flex-col">
              <div className="h-64 w-full bg-zinc-200 relative overflow-hidden">
                <img src="https://images.unsplash.com/photo-1600565193348-f74bd3c7ccdf?q=80&w=800&auto=format&fit=crop" alt="Pizzaria Bella Napoli" className="object-cover w-full h-full" />
              </div>
              <div className="p-8 flex-1 flex flex-col">
                <h3 className="text-xl font-bold mb-4 leading-snug">"O sistema ajudou a minha pizzaria a lucrar significativamente."</h3>
                <p className="text-zinc-600 text-sm leading-relaxed flex-1">
                  "Eu uso muito o Cardápio Digital com o WhatsApp. A maioria dos clientes agradece porque o pedido é feito rápido e chega sem erros. É um processo bastante ágil."
                </p>
                <div className="mt-6 pt-6 border-t border-zinc-200">
                  <span className="text-xs font-bold text-zinc-500">— Juliana da Pizzaria Bella Napoli</span>
                </div>
              </div>
            </div>

            {/* Depoimento 3 */}
            <div className="bg-white text-zinc-900 rounded-lg overflow-hidden shadow-2xl flex flex-col">
              <div className="h-64 w-full bg-zinc-200 relative overflow-hidden">
                <img src="https://images.unsplash.com/photo-1577219491135-ce391730fb2c?q=80&w=800&auto=format&fit=crop" alt="Lanche do Patrão" className="object-cover w-full h-full" />
              </div>
              <div className="p-8 flex-1 flex flex-col">
                <h3 className="text-xl font-bold mb-4 leading-snug">"Proporcionou um crescimento operacional incrível em nossa lanchonete!"</h3>
                <p className="text-zinc-600 text-sm leading-relaxed flex-1">
                  "Hoje somos referência no bairro. O KDS na cozinha e o App do Entregador acabaram com os atrasos, e muitos clientes elogiam a rapidez do nosso delivery."
                </p>
                <div className="mt-6 pt-6 border-t border-zinc-200">
                  <span className="text-xs font-bold text-zinc-500">— Marcos do Lanche do Patrão</span>
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* ─── FOOTER ─── */}
      <footer className="border-t border-white/10 bg-[#000000] py-16 px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-12 mb-12">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2 mb-6">
              <img src="/logo.png" alt="GestorJet" className="w-8 h-8 object-contain" />
              <span className="text-xl font-bold tracking-tight text-white">
                Gestor<span className="text-blue-500">Jet</span>
              </span>
            </div>
            <p className="text-zinc-500 text-sm max-w-sm">
              O sistema inteligente que unifica o PDV, o cardápio digital e a logística de entregas para escalar restaurantes e pizzarias.
            </p>
          </div>
          <div>
            <h5 className="text-white font-bold mb-4 uppercase tracking-wider text-xs">Produto</h5>
            <ul className="space-y-3 text-sm text-zinc-500">
              <li><a href="#" className="hover:text-blue-400 transition-colors">Cardápio Digital</a></li>
              <li><a href="#" className="hover:text-blue-400 transition-colors">PDV e Gestão</a></li>
              <li><a href="#" className="hover:text-blue-400 transition-colors">App do Entregador</a></li>
              <li><a href="#" className="hover:text-blue-400 transition-colors">Monitor KDS</a></li>
            </ul>
          </div>
          <div>
            <h5 className="text-white font-bold mb-4 uppercase tracking-wider text-xs">Empresa</h5>
            <ul className="space-y-3 text-sm text-zinc-500">
              <li><a href="#" className="hover:text-blue-400 transition-colors">Sobre Nós</a></li>
              <li><a href="#" className="hover:text-blue-400 transition-colors">Contato</a></li>
              <li><a href="#" className="hover:text-blue-400 transition-colors">Termos de Uso</a></li>
              <li><a href="#" className="hover:text-blue-400 transition-colors">Privacidade</a></li>
            </ul>
          </div>
        </div>
        <div className="max-w-7xl mx-auto border-t border-white/5 pt-8 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-zinc-600 font-medium">
          <p>© {new Date().getFullYear()} GestorJet. Todos os direitos reservados.</p>
          <p>Feito para quem entende de comida.</p>
        </div>
      </footer>

      {/* Floating WhatsApp Button */}
      <a 
        href="https://wa.me/5599999999999" 
        target="_blank" 
        rel="noreferrer"
        className="fixed bottom-6 right-6 z-50 bg-[#25D366] text-white p-4 rounded-full shadow-2xl hover:scale-110 active:scale-95 transition-all flex items-center justify-center group"
      >
        <MessageCircle size={28} className="fill-current" />
        <span className="absolute right-full mr-4 bg-white text-zinc-950 font-bold px-3 py-1.5 rounded-lg text-xs opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none shadow-xl">
          Fale com Vendas
        </span>
      </a>

    </div>
  );
}
