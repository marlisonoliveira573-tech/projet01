import { prisma } from '@/lib/prisma';

export const queueService = {
  enqueueMessage: async (
    tenantId: string,
    recipientId: string | null,
    phone: string,
    messageText: string,
    campaignId?: string,
    imageUrl?: string,
    scheduledAt?: Date
  ) => {
    return prisma.messageQueue.create({
      data: {
        tenantId,
        recipientId,
        campaignId,
        phone,
        messageText,
        imageUrl,
        scheduledAt: scheduledAt || new Date(),
        status: 'pending',
        attempts: 0,
        maxAttempts: 3,
      },
    });
  },

  getPendingMessages: async (limit: number = 50) => {
    return prisma.messageQueue.findMany({
      where: {
        status: { in: ['pending', 'retrying'] },
        scheduledAt: { lte: new Date() },
        attempts: { lt: 3 }, // max attempts
      },
      take: limit,
      orderBy: { scheduledAt: 'asc' },
    });
  },

  markAsProcessing: async (id: string) => {
    return prisma.messageQueue.update({
      where: { id },
      data: { status: 'processing' },
    });
  },

  markAsSent: async (id: string) => {
    return prisma.messageQueue.update({
      where: { id },
      data: { 
        status: 'sent', 
        processedAt: new Date(),
      },
    });
  },

  markAsFailed: async (id: string, errorMsg: string) => {
    const msg = await prisma.messageQueue.findUnique({ where: { id } });
    if (!msg) return;

    const newAttempts = msg.attempts + 1;
    const isExhausted = newAttempts >= msg.maxAttempts;

    return prisma.messageQueue.update({
      where: { id },
      data: { 
        status: isExhausted ? 'failed' : 'retrying',
        attempts: newAttempts,
        error: errorMsg,
        processedAt: isExhausted ? new Date() : null,
      },
    });
  },
};
