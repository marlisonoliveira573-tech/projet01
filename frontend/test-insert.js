const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function run() {
  const payloadStr = `{"isLatest":false,"progress":100,"event":"messages.set","instance":"gestorjet-aa4a15ab-7a7f-4836-9d67-da3269241714","data":[{"key":{"remoteJid":"120363426049114027@g.us","fromMe":true,"id":"3EB0F9A3A63CFB2329333E"},"pushName":"Você","status":"READ","message":{"messageContextInfo":{},"conversation":"teste"},"contextInfo":null,"messageType":"conversation","messageTimestamp":1785625245,"instanceId":"13407ca5-8282-4fe0-bf74-d9128618b1d5","source":"web"}],"destination":"http://localhost:3000/api/whatsapp/webhooks/evolution","date_time":"2026-08-01T20:06:31.544Z","sender":"559284813463@s.whatsapp.net","server_url":"http://localhost:8080","apikey":"C0573680-9C31-47BD-9762-A5E149ECB67D"}`;
  const payload = JSON.parse(payloadStr);
  
  const data = payload.data;
  const msg = data[0];
  const tenantId = 'aa4a15ab-7a7f-4836-9d67-da3269241714';
  const jid = msg.key.remoteJid;
  const chatId = tenantId + '_' + jid;
  
  console.log('upserting chat', chatId);
  try {
    await prisma.whatsappChat.upsert({
      where: { tenantId_jid: { tenantId, jid } },
      update: { timestamp: BigInt(msg.messageTimestamp), unreadCount: 1 },
      create: { id: chatId, tenantId, jid, timestamp: BigInt(msg.messageTimestamp), unreadCount: 1 }
    });
    console.log('created chat');
  } catch (err) {
    console.error('Error upserting chat:', err);
  }

  try {
    await prisma.whatsappMessage.create({
      data: {
        tenantId,
        chatId,
        messageId: msg.key.id,
        body: msg.message.conversation,
        type: 'text',
        fromMe: msg.key.fromMe,
        timestamp: BigInt(msg.messageTimestamp),
        ack: 0
      }
    });
    console.log('created message');
  } catch (err) {
    console.error('Error creating message:', err);
  }
}

run().catch(console.error);
