import { queueService } from './queue-service';
import { messageService } from './message-service';
import { prisma } from '@/lib/prisma';

export const campaignWorker = {
  processQueue: async () => {
    const messages = await queueService.getPendingMessages(10); // Batch size

    if (messages.length === 0) return;

    for (const msg of messages) {
      await queueService.markAsProcessing(msg.id);

      try {
        if (msg.imageUrl) {
          await messageService.sendMedia(
            msg.tenantId, 
            msg.phone, 
            msg.imageUrl, 
            'image', 
            msg.messageText
          );
        } else {
          await messageService.sendText(
            msg.tenantId,
            msg.phone,
            msg.messageText
          );
        }

        await queueService.markAsSent(msg.id);
        
        // If it belongs to a campaign, update recipient status
        if (msg.campaignId && msg.recipientId) {
          await prisma.campaignRecipient.update({
            where: { id: msg.recipientId },
            data: { status: 'sent', sentAt: new Date() }
          });

          await prisma.campaign.update({
            where: { id: msg.campaignId },
            data: { sentCount: { increment: 1 } }
          });
        }
      } catch (error) {
        const errorMsg = (error as Error).message;
        await queueService.markAsFailed(msg.id, errorMsg);
        
        if (msg.campaignId && msg.recipientId) {
          const finalMsg = await prisma.messageQueue.findUnique({ where: { id: msg.id } });
          if (finalMsg?.status === 'failed') {
            await prisma.campaignRecipient.update({
              where: { id: msg.recipientId },
              data: { status: 'failed', error: errorMsg }
            });

            await prisma.campaign.update({
              where: { id: msg.campaignId },
              data: { failedCount: { increment: 1 } }
            });
          }
        }
      }

      // Add a small delay to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  },

  startPolling: (intervalMs = 10000) => {
    console.log(`Starting campaign worker polling every ${intervalMs}ms`);
    setInterval(() => {
      campaignWorker.processQueue().catch(console.error);
    }, intervalMs);
  }
};
