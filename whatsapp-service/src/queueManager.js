// src/queueManager.js
const { MessageMedia } = require('whatsapp-web.js');

class QueueManager {
  constructor() {
    this.queues = {}; // tenantId -> Array de mensagens
    this.processing = {}; // tenantId -> boolean
    this.delayMs = 4000; // 4 segundos entre mensagens
  }

  enqueue(tenantId, client, number, message, mediaData = null) {
    if (!this.queues[tenantId]) {
      this.queues[tenantId] = [];
    }

    this.queues[tenantId].push({ client, number, message, mediaData });
    console.log(`[Queue] Mensagem enfileirada para tenant ${tenantId}. Fila atual: ${this.queues[tenantId].length}`);

    this.processQueue(tenantId);
  }

  async processQueue(tenantId) {
    if (this.processing[tenantId]) return;
    if (this.queues[tenantId].length === 0) return;

    this.processing[tenantId] = true;

    try {
      while (this.queues[tenantId].length > 0) {
        const task = this.queues[tenantId][0]; // Pega o primeiro
        try {
          let serializedId = null;

          if (task.number.includes('@')) {
            serializedId = task.number;
          } else {
            const contactId = await task.client.getNumberId(task.number);
            if (contactId) {
              serializedId = contactId._serialized;
            }
          }

          if (serializedId) {
            if (task.mediaData) {
              const media = new MessageMedia(task.mediaData.mimetype, task.mediaData.data, task.mediaData.filename);
              await task.client.sendMessage(serializedId, media, { caption: task.message });
            } else {
              await task.client.sendMessage(serializedId, task.message);
            }
            console.log(`[Queue] Mensagem enviada para ${task.number} (Tenant ${tenantId})`);
          } else {
            console.error(`[Queue] Número não possui WhatsApp: ${task.number}`);
          }
        } catch (error) {
          console.error(`[Queue] Erro crítico ao enviar mensagem para ${task.number}:`, error.message);
        } finally {
          // Garante que a tarefa seja removida independente de sucesso ou falha
          this.queues[tenantId].shift();

          // Delay anti-spam dinâmico: se houver mais tarefas, espera 2s a 4s
          if (this.queues[tenantId].length > 0) {
            const dynamicDelay = this.delayMs + (Math.random() * 1000); // Adiciona jitter
            await new Promise(resolve => setTimeout(resolve, dynamicDelay));
          }
        }
      }
    } catch (fatalError) {
      console.error(`[Queue] Falha fatal no loop de processamento para ${tenantId}:`, fatalError);
    } finally {
      // OBRIGATÓRIO: Libera o lock da fila para não travar mensagens futuras
      this.processing[tenantId] = false;
      
      // Se novas mensagens chegaram enquanto finalizava
      if (this.queues[tenantId].length > 0) {
        this.processQueue(tenantId);
      }
    }
  }
}

const queueManager = new QueueManager();
module.exports = queueManager;
