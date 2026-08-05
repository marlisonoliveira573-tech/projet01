import { prisma } from '@/lib/prisma';
import { WebhookEvent } from './types';

export const webhookHandler = {
  handleEvent: async (payload: WebhookEvent) => {
    const { event, instance, data } = payload;
    const instanceName = payload.instance || (payload as any).instanceName || payload.data?.instance;
    if (!instanceName) {
      console.warn("No instance name found in webhook payload:", payload.event);
      return;
    }
    // Extract tenantId from instance name: 'gestorjet-{tenantId}'
    const tenantId = instanceName.replace('gestorjet-', '');

    try {
      switch (event) {
        case 'qrcode.updated':
          await handleQrCodeUpdated(tenantId, instance, data);
          break;
        case 'connection.update':
          await handleConnectionUpdate(tenantId, instance, data);
          break;
        case 'messages.upsert':
          await handleMessagesUpsert(tenantId, data);
          break;
        case 'messages.update':
          await handleMessagesUpdate(tenantId, data);
          break;
        case 'messages.set':
          await handleMessagesSet(tenantId, data);
          break;
        case 'chats.set':
          await handleChatsSet(tenantId, data);
          break;
        case 'contacts.set':
          await handleContactsSet(tenantId, data);
          break;
        case 'chats.upsert':
          await handleChatsUpsert(tenantId, data);
          break;
        case 'contacts.upsert':
          await handleContactsUpsert(tenantId, data);
          break;
        case 'send.message':
          await handleSendMessage(tenantId, data);
          break;
        default:
          console.warn(`Unhandled webhook event: ${event}`);
      }
    } catch (error) {
      await prisma.whatsappLog.create({
        data: {
          tenantId,
          level: 'error',
          source: 'webhook-handler',
          message: `Error handling webhook event ${event}`,
          metadata: JSON.stringify({ error: (error as Error).message, payload }),
        },
      });
    }
  },
};

async function handleQrCodeUpdated(tenantId: string, instanceName: string, data: any) {
  if (data?.qrcode?.base64) {
    await prisma.whatsappSession.updateMany({
      where: { tenantId, instanceName },
      data: { 
        qrCode: data.qrcode.base64,
        status: 'connecting',
        updatedAt: new Date(),
      },
    });
  }
}

async function handleConnectionUpdate(tenantId: string, instanceName: string, data: any) {
  const state = data?.state;
  if (state) {
    const updateData: any = { 
      status: state,
      updatedAt: new Date(),
    };
    
    if (state === 'open') {
      updateData.qrCode = null;
    } else if (state === 'close') {
      updateData.qrCode = null;
    }

    await prisma.whatsappSession.updateMany({
      where: { tenantId, instanceName },
      data: updateData,
    });
  }
}

async function handleMessagesUpsert(tenantId: string, data: any) {
  // Assuming a single message per event usually
  const msg = data.messages?.[0];
  if (!msg || !msg.message) return;

  const jid = msg.key.remoteJid;
  if (jid === 'status@broadcast') return;

  const body = msg.message.conversation || 
               msg.message.extendedTextMessage?.text || 
               msg.message.imageMessage?.caption || '';

  const chatId = `${tenantId}_${jid}`;

  // Upsert Contact
  await prisma.whatsappContact.upsert({
    where: { 
      tenantId_jid: { tenantId, jid } 
    },
    update: {
      pushName: msg.pushName || undefined,
    },
    create: {
      tenantId,
      jid,
      pushName: msg.pushName,
      isGroup: jid.includes('@g.us'),
    },
  });

  // Upsert Chat
  await prisma.whatsappChat.upsert({
    where: { 
      tenantId_jid: { tenantId, jid } 
    },
    update: {
      timestamp: msg.messageTimestamp ? parseInt(msg.messageTimestamp, 10) : null,
      unreadCount: msg.key.fromMe ? 0 : { increment: 1 },
    },
    create: {
      id: chatId,
      tenantId,
      jid,
      timestamp: msg.messageTimestamp ? parseInt(msg.messageTimestamp, 10) : null,
      unreadCount: msg.key.fromMe ? 0 : 1,
    },
  });

  // Create Message
  try {
    await prisma.whatsappMessage.create({
      data: {
        tenantId,
        chatId,
        messageId: msg.key.id,
        body,
        type: msg.message ? Object.keys(msg.message)[0] : 'text',
        fromMe: msg.key?.fromMe || false,
        timestamp: msg.messageTimestamp ? parseInt(msg.messageTimestamp, 10) : null,
        ack: msg.status || 0,
      },
    });
  } catch (err) {
    console.error("Error creating message:", err);
  }
}

async function handleMessagesUpdate(tenantId: string, data: any) {
  const updates = Array.isArray(data) ? data : [data];
  
  for (const update of updates) {
    if (update.key?.id && update.update?.status !== undefined) {
      await prisma.whatsappMessage.updateMany({
        where: { 
          tenantId,
          messageId: update.key.id 
        },
        data: {
          ack: update.update.status,
        },
      });
    }
  }
}

async function handleSendMessage(tenantId: string, data: any) {
  // Usually handle custom sending logging if needed
}

async function handleMessagesSet(tenantId: string, data: any) {
  const messages = Array.isArray(data) ? data : (data?.messages || []);
  for (const msg of messages) {
    await handleMessagesUpsert(tenantId, { messages: [msg] });
  }
}

async function handleChatsSet(tenantId: string, data: any) {
  const chats = Array.isArray(data) ? data : (data?.chats || []);
  for (const chat of chats) {
    const jid = chat.id || chat.remoteJid;
    if (!jid || jid === 'status@broadcast') continue;
    
    const chatId = `${tenantId}_${jid}`;
    await prisma.whatsappChat.upsert({
      where: { tenantId_jid: { tenantId, jid } },
      update: {
        timestamp: chat.conversationTimestamp ? parseInt(chat.conversationTimestamp, 10) : null,
        unreadCount: chat.unreadCount || 0,
      },
      create: {
        id: chatId,
        tenantId,
        jid,
        timestamp: chat.conversationTimestamp ? parseInt(chat.conversationTimestamp, 10) : null,
        unreadCount: chat.unreadCount || 0,
      },
    });
  }
}

async function handleChatsUpsert(tenantId: string, data: any) {
  const chats = Array.isArray(data) ? data : [data];
  for (const chat of chats) {
    const jid = chat.id || chat.remoteJid;
    if (!jid) continue;
    await handleChatsSet(tenantId, { chats: [{ ...chat, id: jid }] });
  }
}

async function handleContactsSet(tenantId: string, data: any) {
  const contacts = Array.isArray(data) ? data : (data?.contacts || []);
  for (const contact of contacts) {
    const jid = contact.id || contact.remoteJid;
    if (!jid || jid === 'status@broadcast') continue;

    await prisma.whatsappContact.upsert({
      where: { tenantId_jid: { tenantId, jid } },
      update: {
        pushName: contact.name || contact.notify || contact.pushName || undefined,
      },
      create: {
        tenantId,
        jid,
        pushName: contact.name || contact.notify || contact.pushName,
        isGroup: jid.includes('@g.us'),
      },
    });
  }
}

async function handleContactsUpsert(tenantId: string, data: any) {
  const contacts = Array.isArray(data) ? data : [data];
  for (const contact of contacts) {
    const jid = contact.id || contact.remoteJid;
    if (!jid) continue;
    await handleContactsSet(tenantId, { contacts: [{ ...contact, id: jid }] });
  }
}
