// server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const sessionManager = require('./src/sessionManager');
const queueManager = require('./src/queueManager');
const { formatBrazilianNumber } = require('./src/formatter');

const app = express();
app.use(cors());
app.use(express.json());

const API_KEY = process.env.WHATSAPP_API_KEY || 'gestorjet_secret_key_2026';

app.use((req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (authHeader !== `Bearer ${API_KEY}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
});

// Previne que o Node morra por erros internos do Puppeteer (ex: Execution context was destroyed)
process.on('unhandledRejection', (reason, promise) => {
  console.error('[Anti-Crash] Unhandled Rejection:', reason);
  // Não encerra o processo, apenas loga.
});
process.on('uncaughtException', (error) => {
  console.error('[Anti-Crash] Uncaught Exception:', error);
  // Deixe o processo continuar para manter outras sessões ativas
});

// Rota para iniciar uma sessão de WhatsApp para um Tenant
app.post('/api/sessions/:tenantId/start', (req, res) => {
  const { tenantId } = req.params;
  sessionManager.startSession(tenantId);
  res.json({ success: true, message: 'Session initialization started' });
});

// Rota ultra-rápida para polling de status pelo frontend (Bypassa o DB Next.js)
app.get('/api/sessions/:tenantId/status', (req, res) => {
  const { tenantId } = req.params;
  const statusInfo = sessionManager.getStatus(tenantId);
  res.json({ success: true, ...statusInfo });
});

// Rota para desconectar
app.delete('/api/sessions/:tenantId', async (req, res) => {
  const { tenantId } = req.params;
  await sessionManager.logoutSession(tenantId);
  res.json({ success: true, message: 'Session logged out' });
});

// Rota para disparar mensagem (Adiciona na Fila)
app.post('/api/send', (req, res) => {
  const { tenantId, phone, message } = req.body;
  if (!tenantId || !phone || !message) {
    return res.status(400).json({ error: 'Missing parameters' });
  }

  const client = sessionManager.getSession(tenantId);
  if (!client) {
    return res.status(404).json({ error: 'Tenant WhatsApp session not connected' });
  }

  const formattedPhone = formatBrazilianNumber(phone);
  queueManager.enqueue(tenantId, client, formattedPhone, message);

  res.json({ success: true, message: 'Enqueued' });
});

// ─── ENDPOINTS DA CENTRAL DE CONVERSAS ───

// Obter lista de conversas
app.get('/api/sessions/:tenantId/chats', async (req, res) => {
  const { tenantId } = req.params;
  const client = sessionManager.getSession(tenantId);
  if (!client) return res.status(404).json({ error: 'Sessão não conectada' });

  try {
    const chats = await client.getChats();
    // Filtramos para retornar só dados essenciais (nome, id, unreadCount, lastMessage)
    let formattedChats = chats
      .filter(c => !c.isGroup) // Vamos ocultar grupos por enquanto para focar em clientes
      .map(c => ({
        id: c.id._serialized,
        name: c.name || c.id.user,
        isGroup: c.isGroup,
        unreadCount: c.unreadCount,
        timestamp: c.timestamp,
        lastMessage: c.lastMessage ? c.lastMessage.body : ''
      }));
    
    // Sort and limit for performance. Aumentado para 150 para melhor histórico visual
    formattedChats = formattedChats.sort((a, b) => b.timestamp - a.timestamp).slice(0, 150);
    
    res.json({ success: true, chats: formattedChats });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Obter histórico de uma conversa
app.get('/api/sessions/:tenantId/chats/:chatId/messages', async (req, res) => {
  const { tenantId, chatId } = req.params;
  const client = sessionManager.getSession(tenantId);
  if (!client) return res.status(404).json({ error: 'Sessão não conectada' });

  try {
    const chat = await client.getChatById(chatId);
    if (!chat) return res.status(404).json({ error: 'Chat não encontrado' });
    
    // Marca como lido quando o lojista abre
    if (chat.unreadCount > 0) {
      await chat.sendSeen();
    }

    // Traz mais mensagens para histórico completo (aumentado para 100)
    const messages = await chat.fetchMessages({ limit: 100 });
    const formatted = messages.map(m => ({
      id: m.id._serialized,
      body: m.body,
      fromMe: m.fromMe,
      timestamp: m.timestamp,
      type: m.type,
      hasMedia: m.hasMedia,
      ack: m.ack // 1 = sent, 2 = received, 3 = read
    }));
    
    res.json({ success: true, messages: formatted });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Enviar mensagem direto pelo chat (suporta texto e mídia)
app.post('/api/sessions/:tenantId/chats/:chatId/send', async (req, res) => {
  const { tenantId, chatId } = req.params;
  const { message, media } = req.body;
  const client = sessionManager.getSession(tenantId);
  if (!client) return res.status(404).json({ error: 'Sessão não conectada' });

  try {
    // media é um objeto do tipo { data: string(base64), mimetype: string, filename: string }
    queueManager.enqueue(tenantId, client, chatId, message, media);
    res.json({ success: true, message: 'Mensagem enfileirada para envio' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ─── ROTAS DE MÍDIA E PERFIL ───

// Obter foto de perfil do contato
app.get('/api/sessions/:tenantId/chats/:chatId/pic', async (req, res) => {
  const { tenantId, chatId } = req.params;
  const client = sessionManager.getSession(tenantId);
  if (!client) return res.status(404).json({ error: 'Sessão não conectada' });

  try {
    const url = await client.getProfilePicUrl(chatId);
    res.json({ success: true, url });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Baixar mídia de uma mensagem específica
app.get('/api/sessions/:tenantId/chats/:chatId/messages/:messageId/media', async (req, res) => {
  const { tenantId, chatId, messageId } = req.params;
  const client = sessionManager.getSession(tenantId);
  if (!client) return res.status(404).json({ error: 'Sessão não conectada' });

  try {
    const chat = await client.getChatById(chatId);
    if (!chat) return res.status(404).json({ error: 'Chat não encontrado' });

    // Precisamos buscar as mensagens e encontrar a exata. 
    // É ineficiente, mas a API do whatsapp-web.js não tem getMessageById() direto sem ser pelo chat
    const messages = await chat.fetchMessages({ limit: 100 });
    const msg = messages.find(m => m.id._serialized === messageId);
    
    if (!msg || !msg.hasMedia) {
      return res.status(404).json({ error: 'Mensagem com mídia não encontrada' });
    }

    const media = await msg.downloadMedia();
    res.json({ success: true, media });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`WhatsApp Microservice running on port ${PORT}`);
});
