// src/sessionManager.js
const { Client, LocalAuth } = require('whatsapp-web.js');
const fs = require('fs');

const getBrowserPath = () => {
  const paths = [
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
  ];
  for (let p of paths) {
      if (fs.existsSync(p)) return p;
  }
  return null; // fallback para o padrão do puppeteer
};

const WEBHOOK_URL = 'http://localhost:3000/api/whatsapp/status';

class SessionManager {
  constructor() {
    this.sessions = {}; // tenantId -> Client
    this.statuses = {}; // tenantId -> { status, qr, number }
  }

  clearSession(tenantId) {
    delete this.sessions[tenantId];
    this.statuses[tenantId] = { status: 'DISCONNECTED', qr: null, number: null };
    const authDir = `./.wwebjs_auth/session-${tenantId}`;
    
    // Tentativa agressiva de limpar a sessão caso arquivos estejam bloqueados (file in use)
    const tryDelete = (attempts = 0) => {
      if (!fs.existsSync(authDir)) return;
      try {
        fs.rmSync(authDir, { recursive: true, force: true });
        console.log(`[Session] Cache deletado com sucesso para ${tenantId}`);
      } catch (e) {
        if (attempts < 5) {
          setTimeout(() => tryDelete(attempts + 1), 1000);
        } else {
          console.error(`[Session] Falha persistente ao limpar cache de ${tenantId}.`);
        }
      }
    };
    tryDelete();
  }

  async notifyWebhook(tenantId, status, number = null, qr = null) {
    this.statuses[tenantId] = { status, qr, number };
    try {
      await fetch(WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId, status, number, qr })
      });
      console.log(`[Webhook] Tenant ${tenantId} -> ${status}`);
    } catch (e) {
      console.error(`[Webhook] Failed to notify Next.js for tenant ${tenantId}:`, e.message);
    }
  }

  startSession(tenantId) {
    if (this.sessions[tenantId]) {
      console.log(`[Session] Tenant ${tenantId} já tem uma sessão ativa.`);
      return;
    }

    console.log(`[Session] Iniciando client para Tenant ${tenantId}`);
    
    // Alerta o DB que está conectando
    this.notifyWebhook(tenantId, 'CONNECTING');

    const client = new Client({
      authStrategy: new LocalAuth({ clientId: tenantId }),
      webVersionCache: { type: 'none' },
      puppeteer: {
        headless: true,
        executablePath: getBrowserPath() || undefined,
        args: [
          '--no-sandbox', 
          '--disable-setuid-sandbox', 
          '--disable-extensions',
          '--disable-dev-shm-usage',
          '--disable-gpu',
          '--disable-accelerated-2d-canvas',
          '--no-first-run',
          '--no-zygote',
          '--disable-background-timer-throttling',
          '--disable-backgrounding-occluded-windows',
          '--disable-renderer-backgrounding',
          '--disable-features=CalculateNativeWinOcclusion'
        ]
      }
    });

    client.on('qr', (qr) => {
      console.log(`[Session] QR Code gerado para ${tenantId}`);
      this.notifyWebhook(tenantId, 'QR_READY', null, qr);
    });

    client.on('authenticated', () => {
      console.log(`[Session] Cliente AUTENTICADO para ${tenantId} (Sincronizando histórico...)`);
      // Volta o status para CONNECTING para que a tela do usuário esconda o QR e exiba a rodinha girando
      this.notifyWebhook(tenantId, 'CONNECTING', null, null);
    });

    client.on('ready', () => {
      console.log(`[Session] Cliente PRONTO para ${tenantId}`);
      const number = client.info.wid.user;
      this.notifyWebhook(tenantId, 'CONNECTED', number, null);
    });

    client.on('message', async (msg) => {
      // Aqui interceptamos mensagens recebidas
      // Pode ser expandido para notificar o frontend via WebSocket ou Webhook
      console.log(`[Message] Nova mensagem de ${msg.from} para ${tenantId}`);
    });

    client.on('message_ack', (msg, ack) => {
      // Interceptamos as confirmações de leitura/envio
      console.log(`[Ack] Mensagem ${msg.id.id} atualizou status para ${ack} no tenant ${tenantId}`);
    });

    client.on('disconnected', (reason) => {
      console.log(`[Session] Cliente DESCONECTADO para ${tenantId}: ${reason}`);
      this.notifyWebhook(tenantId, 'DISCONNECTED');
      this.clearSession(tenantId);
    });

    client.on('auth_failure', (msg) => {
      console.error(`[Session] Falha de auth para ${tenantId}:`, msg);
      this.notifyWebhook(tenantId, 'DISCONNECTED', null, null);
      this.clearSession(tenantId);
    });

    this.sessions[tenantId] = client;
    client.initialize().catch(err => {
      console.error(`[Session] Falha ao iniciar cliente para ${tenantId}:`, err);
      this.notifyWebhook(tenantId, 'DISCONNECTED');
      this.clearSession(tenantId);
    });
  }

  getStatus(tenantId) {
    return this.statuses[tenantId] || { status: 'DISCONNECTED', qr: null, number: null };
  }

  getSession(tenantId) {
    return this.sessions[tenantId];
  }

  async logoutSession(tenantId) {
    const client = this.sessions[tenantId];
    if (client) {
      console.log(`[Session] Deslogando sessão do tenant ${tenantId}...`);
      try {
        // Usa Promise.race para evitar travamento infinito no logout se o chrome caiu
        await Promise.race([
          client.logout(),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Logout Timeout')), 3000))
        ]);
      } catch (e) {
        console.warn(`[Session] Aviso ao fazer logout:`, e.message);
      }
      
      try {
        await Promise.race([
          client.destroy(),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Destroy Timeout')), 3000))
        ]);
      } catch (e) {
        console.warn(`[Session] Aviso ao destruir cliente:`, e.message);
      }
    }
    
    // Notifica primeiro
    this.notifyWebhook(tenantId, 'DISCONNECTED', null, null);
    // Limpa depois, pois o clearSession faz retry async
    this.clearSession(tenantId);
  }
}

const sessionManager = new SessionManager();
module.exports = sessionManager;
