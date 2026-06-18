# 📋 Documentação Completa — GestorJet

> **Ecossistema Operacional Completo para Restaurantes e Delivery**
> Versão: 0.1.0 | Última Atualização: Junho/2026

---

## 📑 Índice

1. Visão Geral
2. Stack Tecnológica
3. Arquitetura do Sistema
4. Banco de Dados
5. Autenticação e Controle de Acesso
6. Módulos e Funcionalidades
7. Server Actions e API Routes
8. Contextos de Estado Global
9. Design e UX
10. Credenciais de Teste
11. Resumo Quantitativo

---

## 1. Visão Geral

O **GestorJet** é uma plataforma SaaS multi-tenant completa para gestão de restaurantes. Ele permite que um **Super Administrador** (dono da plataforma) gerencie múltiplos restaurantes, enquanto cada **Gestor de Restaurante** tem acesso ao seu próprio painel com controle total sobre cardápio, pedidos, finanças, cozinha e atendimento ao cliente.

O sistema opera em modelo **SaaS com planos de assinatura** (FREE, BASIC, PRO, ENTERPRISE) e é totalmente voltado para o mercado brasileiro, com interface 100% em português (pt-BR), moeda BRL (R$) e integração com PIX.

### Perfis de Usuário

| Perfil | Descrição | Acesso |
|---|---|---|
| **Super Administrador** | Dono da plataforma. Gerencia contas, planos e assinaturas. | `/superadmin` |
| **Gestor / Gerente** | Dono do restaurante. Dashboard, Pedidos, Produtos, Salão, Finanças, KDS, Configurações. | `/` |
| **Caixa (Cashier)** | Operador do PDV (Ponto de Venda). | `/` |
| **Cozinheiro (Kitchen)** | Visualiza pedidos no KDS. | `/kds` |
| **Garçom (Waiter)** | Atendimento de salão. | `/` |
| **Cliente** | Cardápio público, pedidos e rastreamento em tempo real. | `/[slug]` |

---

## 2. Stack Tecnológica

### Frontend

| Tecnologia | Versão | Finalidade |
|---|---|---|
| **Next.js** | 16.2.6 | Framework React com App Router e Server Actions |
| **React** | 19.2.4 | Biblioteca de interfaces reativas |
| **TypeScript** | 5.x | Tipagem estática e segurança de código |
| **Tailwind CSS** | 4.x | Framework de utilitários CSS |
| **Framer Motion** | 12.40.0 | Animações e transições fluidas |
| **Lucide React** | 1.16.0 | Ícones SVG profissionais |
| **Recharts** | 3.8.1 | Gráficos (AreaChart, BarChart, PieChart) |
| **next-themes** | 0.4.6 | Gerenciamento de tema dark/light |
| **clsx** | 2.1.1 | Classes CSS condicionais |
| **tailwind-merge** | 3.6.0 | Resolução de classes Tailwind conflitantes |

### Backend

| Tecnologia | Versão | Finalidade |
|---|---|---|
| **Next.js Server Actions** | 16.2.6 | Funções de servidor (sem API REST separada) |
| **Prisma ORM** | 5.20.0 | ORM para banco de dados |
| **SQLite** | — | Banco de dados local (dev.db) |

### Ferramentas de Desenvolvimento

| Ferramenta | Finalidade |
|---|---|
| **PostCSS** | Processamento CSS |
| **ts-node** | Execução de seed TypeScript |
| **Prisma Studio** | Interface visual do banco |
| **ESLint** | Linting de código |
| **Google Fonts (Inter)** | Tipografia profissional |

---

## 3. Arquitetura do Sistema

### Padrão Arquitetural

Arquitetura **monolítica fullstack** com:

- **App Router (Next.js 16)** — Roteamento baseado em arquivos
- **Server Actions** — 22 funções de servidor diretas (sem API REST)
- **React Context API** — 6 contextos para estado global
- **Multi-Tenancy** — Isolamento por tenantId em todas as queries
- **WebUSB / Web Serial** — Impressão térmica direta pelo navegador
- **Polling 3s** — Atualização automática de pedidos em tempo real
- **localStorage cross-tab** — Cliente envia pedido → Gerente recebe notificação sonora

### Provider Nesting (Layout Global)

```
ThemeProvider (dark mode forçado)
  └── SessionProvider (autenticação + roles)
       └── SettingsProvider (configurações do restaurante)
            └── PrinterProvider (conexão USB impressora)
                 └── ProductsProvider (catálogo)
                      └── OrdersProvider (pedidos + polling 3s)
                           └── FinanceProvider (dados financeiros + DRE)
                                └── {children}
                                └── <PrintManager /> (listener de impressão)
```

### Estrutura de Diretórios

```
frontend/
├── prisma/
│   ├── schema.prisma          # 9 modelos do banco de dados
│   ├── seed.ts                # Dados iniciais
│   └── dev.db                 # Banco SQLite
├── public/
│   ├── logo.png               # Logo oficial
│   └── uploads/               # Imagens de produtos
├── src/
│   ├── app/
│   │   ├── page.tsx           # Login do Restaurante
│   │   ├── layout.tsx         # Layout global (7 Providers)
│   │   ├── actions.ts         # 22 Server Actions (413 linhas)
│   │   ├── superadmin/        # Login do SuperAdmin
│   │   ├── [slug]/            # Cardápio público (rota dinâmica)
│   │   ├── orders/            # Rastreamento de pedidos
│   │   ├── kds/               # Kitchen Display System
│   │   ├── pos/               # Ponto de Venda
│   │   ├── finance/           # Financeiro + DRE (627 linhas)
│   │   ├── printer/           # Spooler de Impressão
│   │   └── api/webhooks/      # Webhook iFood
│   ├── components/
│   │   ├── print/PrintManager.tsx   # Listener ESC/POS
│   │   └── views/
│   │       ├── CustomerView.tsx     # Cardápio digital (955 linhas)
│   │       ├── KitchenView.tsx      # KDS Kanban
│   │       ├── ManagerShell.tsx     # Shell do gerente
│   │       ├── SuperAdminShell.tsx  # Shell do admin
│   │       ├── manager/            # 6 sub-views do gerente
│   │       └── superadmin/         # 2 sub-views do admin
│   ├── contexts/              # 6 Contexts de estado global
│   └── lib/
│       ├── prisma.ts          # Singleton Prisma Client
│       ├── utils.ts           # cn() — merge de classes
│       └── escpos.ts          # Gerador de buffer ESC/POS
```

---

## 4. Banco de Dados

### 9 Modelos Prisma (SQLite)

| Modelo | Descrição |
|---|---|
| **SuperAdmin** | Dono da plataforma. Email único, senha, nome. |
| **Tenant** | Conta de restaurante. Slug único, plano, status, link habilitável. |
| **User** | Funcionários. Roles: MANAGER, CASHIER, KITCHEN, WAITER. |
| **Product** | Catálogo. Categorias: Pratos Principais, Bebidas, Sobremesas, Adicionais. |
| **Order** | Pedidos. Origens: SALON, DELIVERY_APP, DELIVERY_UNIT, TAKEAWAY, QR_CODE, TOTEM. |
| **OrderItem** | Itens individuais de cada pedido (nome, quantidade, preço). |
| **Settings** | Config por tenant: logo, banner, endereço, PIX, banco, impressora, flags. |
| **Neighborhood** | Bairros com taxas de entrega individuais. |
| **DailySchedule** | Horário de funcionamento por dia da semana. |

### Ciclo de Vida do Pedido

```
PENDING → PREPARING → READY → COMPLETED
```

### Origens de Pedido

| Origem | Descrição |
|---|---|
| SALON | Pedido do salão (mesa) |
| DELIVERY_APP | Via app externo (iFood, Rappi) |
| DELIVERY_UNIT | Delivery próprio do restaurante |
| TAKEAWAY | Retirada no balcão |
| QR_CODE | Via cardápio digital |
| TOTEM | Via totem de autoatendimento |

---

## 5. Autenticação e Controle de Acesso

### Fluxo de Login

1. Usuário informa email + senha
2. Server Action verifyLogin() busca primeiro na tabela Tenant (login do dono)
3. Se não encontra, busca na tabela User (login de funcionário)
4. Verifica status do tenant (ACTIVE/SUSPENDED/INACTIVE)
5. Compara senha e retorna { role, tenantId }
6. Frontend atualiza SessionContext e redireciona para a view correta

### Permissões por Role

| Funcionalidade | Manager | Cashier | Kitchen | Waiter | SuperAdmin |
|---|:---:|:---:|:---:|:---:|:---:|
| Dashboard (Recharts) | ✅ | ❌ | ❌ | ❌ | ✅ |
| Pedidos (Kanban) | ✅ | ✅ | ✅ | ✅ | ❌ |
| Produtos (CRUD) | ✅ | ❌ | ❌ | ❌ | ❌ |
| Salão / POS | ✅ | ✅ | ❌ | ✅ | ❌ |
| Finanças / DRE | ✅ | ❌ | ❌ | ❌ | ❌ |
| KDS (Cozinha) | ✅ | ❌ | ✅ | ❌ | ❌ |
| Configurações (8 abas) | ✅ | ❌ | ❌ | ❌ | ❌ |
| Gerenciar Contas | ❌ | ❌ | ❌ | ❌ | ✅ |
| Impressão Térmica | ✅ | ✅ | ❌ | ❌ | ❌ |

---

## 6. Módulos e Funcionalidades

### 📊 Módulo 1 — Dashboard do Restaurante
- 4 KPIs: Faturamento Hoje, Pedidos Hoje, Ticket Médio, Itens por Pedido
- Recharts AreaChart: Receita por hora do dia
- Top Produtos: Ranking dos mais vendidos com quantidade e valor total
- Cards com animação escalonada (staggered) e estilo glass-card

### 📦 Módulo 2 — Gerenciamento de Pedidos (Kanban)
- 3 colunas: NOVOS → EM PREPARO → PRONTOS/ENTREGA
- Filtro por origem (Salão, Delivery, Retirada)
- Badges coloridos por origem (6 cores distintas)
- Indicador de urgência (>25 min): borda vermelha + ícone pulsante
- Painel de detalhes lateral (400px slide-in)
- Ações: Avançar status, Editar, Reimprimir na térmica

### 🍽️ Módulo 3 — Catálogo de Produtos (CRUD)
- Layout split: Formulário (esquerda) + Lista (direita)
- Upload com compressão client-side (WebP, max 600px)
- Filtro por categoria + busca por nome
- Toggle ativo/inativo, editar, excluir com confirmação
- Toast notifications para feedback visual

### 🪑 Módulo 4 — Salão / POS (Ponto de Venda)
- Grid de produtos + Carrinho lateral
- Toggle tipo: Local / Retirada / Delivery
- Para delivery: seletor de bairro com taxa, endereço, telefone
- Modo edição de pedido existente
- Auto-impressão (se habilitado nas configurações)
- Cálculo dinâmico de taxa de entrega por bairro

### 💰 Módulo 5 — Dashboard Financeiro + DRE
- 3 Abas: Visão Geral, Fluxo de Caixa, DRE Dinâmico
- KPIs: Receita, Despesas, Lucro Líquido, Total Pedidos
- Recharts BarChart: Receita vs Despesas semanal
- Recharts PieChart: Despesas por categoria
- DRE Completo: Receita Bruta → Deduções → Impostos (4%) → Receita Líquida → CMV → Margem de Contribuição → Despesas Fixas → Lucro Líquido
- Transações manuais + Reset protegido por senha

### 🖥️ Módulo 6 — Kitchen Display System (KDS)
- Kanban 3 colunas: Pendentes → Preparando → Prontos
- Tela cheia otimizada para monitores de cozinha
- Timer por pedido (minutos decorridos)
- Urgência: borda vermelha + AlertCircle pulsante (>15 min)
- Avanço de status com botão único
- Polling automático a cada 3 segundos

### 🖨️ Módulo 7 — Impressão Térmica (ESC/POS via WebUSB)
- Conexão direta com impressora USB via navegador (WebUSB API)
- Buffer binário ESC/POS para impressoras térmicas 80mm
- Auto-print ao receber novo pedido (configurável)
- Dados impressos: Nº pedido, itens, preços, cliente, endereço, total, pagamento
- Detecção de suporte do navegador, Connect/Disconnect

### ⚙️ Módulo 8 — Configurações (8 Abas)
1. **Link e Cardápio** — Slug personalizado, toggle link público, copiar URL
2. **Horários** — Override manual (Auto/Forçar Aberto/Fechado), grade semanal
3. **Bairros** — Lista com taxas individuais, taxa padrão, auto-aceitar
4. **Endereço** — Upload logo (WebP 400px) + banner (800px), nome, endereço
5. **WhatsApp** — Número para notificações
6. **Financeiro** — Banco, agência, conta, chave PIX
7. **Impressora** — WebUSB connect, auto-print, alerta sonoro
8. **Conta e Segurança** — Alterar email e senha (requer senha atual)

### 📱 Módulo 9 — Cardápio Digital do Cliente (955 linhas)
- Header com nome da loja e badge Aberto/Fechado
- Hero banner com imagem, 8 frases rotativas (4s), selos de qualidade
- Categorias horizontais com ícones Lucide e indicador animado
- Cards de produto com imagem, badge "MAIS PEDIDO", efeitos de luz premium
- Carrinho bottom-sheet com quantidades e subtotal
- Checkout completo: nome, telefone, bairro (taxas dinâmicas), endereço, pagamento (PIX com chave copiável / Dinheiro com troco / Cartão), observações
- Confirmação com deep-link WhatsApp para notificar a loja
- "Meus Pedidos" com rastreamento 4 etapas (cores dinâmicas + animações)
- Persistência em localStorage (carrinho + dados do cliente)
- Detecção automática de timezone para horários
- Cross-tab: dispara evento localStorage para o painel do gerente (beep sonoro + auto-impressão)

### 📊 Módulo 10 — Rastreamento Externo de Pedidos
- Kanban 4 colunas com drag-and-drop
- Cores por status (âmbar/azul/verde/esmeralda)
- Detalhes do pedido e filtro por origem

### 👑 Módulo 11 — Painel do Super Administrador
- Dashboard: KPIs (Contas Ativas/Suspensas, Total Pedidos, Receita), barra de distribuição, contas recentes
- Gestão de Contas (CRUD): Tabela com busca, criar/editar/ativar/suspender/excluir tenants, skeleton loading

### 🔌 Módulo 12 — Webhook iFood (Integração Externa)
- Endpoint POST para receber pedidos de integrações externas (iFood, Rappi)
- Atualmente loga e retorna confirmação (preparado para integração futura)

---

## 7. Server Actions (22 Funções)

| # | Função | Categoria | Descrição |
|---|---|---|---|
| 1 | getDefaultTenantId() | Público | Retorna ID do primeiro tenant ativo |
| 2 | getTenantIdBySlug(slug) | Público | Resolve slug para tenant ID |
| 3 | getProducts(tenantId) | Produtos | Lista todos os produtos do tenant |
| 4 | upsertProduct(tenantId, data) | Produtos | Cria ou atualiza produto |
| 5 | deleteProduct(tenantId, id) | Produtos | Exclui produto |
| 6 | getOrders(tenantId) | Pedidos | Lista pedidos com itens |
| 7 | createOrder(tenantId, data) | Pedidos | Cria pedido com auto-incremento |
| 8 | updateOrderDetails(tenantId, id, data) | Pedidos | Atualiza pedido completo |
| 9 | updateOrderStatus(tenantId, id, status) | Pedidos | Muda status do pedido |
| 10 | deleteAllOrders(tenantId) | Pedidos | Apaga todos os pedidos do tenant |
| 11 | getSettings(tenantId) | Config | Retorna settings + neighborhoods + schedule |
| 12 | updateSettingsData(tenantId, data) | Config | Salva configurações completas |
| 13 | verifyLogin(email, password) | Auth | Login (verifica Tenant, depois User) |
| 14 | updateUserCredentials(...) | Auth | Altera email/senha |
| 15 | verifySuperAdminLogin(email, password) | Admin | Login do super administrador |
| 16 | getTenants() | Admin | Lista todos os tenants |
| 17 | createTenant(data) | Admin | Cria tenant + settings + horários |
| 18 | updateTenant(id, data) | Admin | Atualiza dados do tenant |
| 19 | deleteTenant(id) | Admin | Exclusão em cascata |
| 20 | getTenantConfig(tenantId) | Config | Retorna slug e link habilitado |
| 21 | updateTenantConfig(tenantId, slug, enabled) | Config | Atualiza slug e link toggle |
| 22 | getPlatformStats() | Admin | Métricas globais da plataforma |

### API Route

| Rota | Método | Descrição |
|---|---|---|
| /api/webhooks/ifood | POST | Webhook para pedidos de integrações externas |

---

## 8. Contextos de Estado Global (6)

| Context | Responsabilidade |
|---|---|
| **SessionContext** | Autenticação, roles, navegação entre views, publicTenantId |
| **SettingsContext** | Config do restaurante (18+ propriedades), salva otimistamente |
| **PrinterContext** | Conexão WebUSB, connect/disconnect, writeToPrinter() |
| **ProductsContext** | CRUD de produtos, filtro de ativos, updates otimistas |
| **OrdersContext** | Pedidos, polling 3s, notificação sonora (Web Audio), cross-tab, impressão |
| **FinanceContext** | Receitas/despesas, DRE dinâmico, clearFinance() |

---

## 9. Design e UX

### Identidade Visual

| Elemento | Detalhe |
|---|---|
| **Logo** | Hexágono em azul e cinza com "G" |
| **Nome** | Gestor (azul #2563EB) + Jet (cinza #9CA3AF) |
| **Tema** | Dark mode forçado com glassmorphism |
| **Tipografia** | Google Fonts — Inter |
| **Ícones** | Lucide React (SVGs vetoriais) |

### Paleta de Cores

| Elemento | Hex |
|---|---|
| Primária (azul) | #2563EB |
| Secundária (cinza) | #9CA3AF |
| Background | #060606 |
| Cards | #18181B |
| Bordas | #27272A |
| Sucesso | #22C55E |
| Alerta | #F59E0B |
| Erro | #EF4444 |

### Recursos Visuais Implementados

- Glassmorphism — backdrop-blur-2xl + bg-zinc-950/60 nos logins
- Micro-animações — Framer Motion em toda a UI (initial, animate, exit, layoutId)
- Bordas Corporativas — rounded-2xl containers, rounded-xl inputs
- Sidebar Colapsável — Animação spring 80px ↔ 280px
- Efeitos de Luz — Gradientes, halos blur-2xl, linhas de brilho
- Audio Feedback — Beep Ding-Dong (C6→E6) via Web Audio API
- Optimistic Updates — Atualiza UI imediatamente, reverte em erro
- Categorias Animadas — layoutId para indicador ativo fluido
- Textos Rotativos — 8 frases com AnimatePresence a cada 4 segundos
- Estados Vazios — Mensagens e ícones personalizados quando não há dados

---

## 10. Credenciais de Teste

⚠️ ATENÇÃO: Altere estas credenciais antes de publicar em produção!

### 👑 Super Administrador
- URL: http://localhost:3000/superadmin
- Email: superadmin@gestorjet.com
- Senha: GestorJet@2025

### 🏪 Gestor do Restaurante
- URL: http://localhost:3000
- Email: gerente@gestorjet.com
- Senha: MMar300200@

### 📱 Cardápio do Cliente
- URL: http://localhost:3000/demo
- Acesso: Público (sem login)

---

## 11. Resumo Quantitativo

| Métrica | Valor |
|---|---|
| Arquivos TypeScript/TSX | ~35 |
| Linhas de Código | ~5.500+ |
| Modelos do Banco (Prisma) | 9 entidades |
| Server Actions | 22 funções |
| Páginas/Rotas | 9 páginas + 1 API route |
| React Contexts | 6 provedores |
| Providers Aninhados | 7 |
| Categorias de Produto | 4 |
| Status de Pedido | 4 |
| Origens de Pedido | 6 |
| Métodos de Pagamento | 5 |
| Planos SaaS | 4 |
| Abas de Configuração | 8 |
| Gráficos (Recharts) | 3 tipos |
| Polling Interval | 3 segundos |

---

GestorJet — Ecossistema Operacional Completo para Restaurantes e Delivery.
Desenvolvido com Next.js 16 | React 19 | TypeScript 5 | Prisma 5 | SQLite | Tailwind CSS 4 | Framer Motion 12 | Recharts 3 | WebUSB
