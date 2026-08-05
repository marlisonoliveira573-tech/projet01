import { prisma } from '@/lib/prisma';
import { evolutionAdapter } from './evolution-adapter';
import { SendMessageOptions } from './types';

const formatPhoneNumber = (phone: string) => {
  const digits = phone.replace(/\D/g, '');
  if (!digits.startsWith('55') && digits.length >= 10 && digits.length <= 11) {
    return `55${digits}`;
  }
  return digits;
};

export const messageService = {
  sendText: async (tenantId: string, to: string, text: string, options?: SendMessageOptions) => {
    const instanceName = `gestorjet-${tenantId}`;
    const formattedNumber = formatPhoneNumber(to);
    
    try {
      const response = await evolutionAdapter.sendText(instanceName, {
        number: formattedNumber,
        text,
        options,
      });

      await prisma.whatsappLog.create({
        data: {
          tenantId,
          level: 'info',
          source: 'message-service',
          message: `Sent text message to ${formattedNumber}`,
        },
      });

      return response;
    } catch (error) {
      await prisma.whatsappLog.create({
        data: {
          tenantId,
          level: 'error',
          source: 'message-service',
          message: `Failed to send text message to ${formattedNumber}`,
          metadata: JSON.stringify({ error: (error as Error).message }),
        },
      });
      throw error;
    }
  },

  sendMedia: async (
    tenantId: string, 
    to: string, 
    media: string, 
    mediatype: 'image' | 'video' | 'document' | 'audio', 
    caption?: string, 
    fileName?: string
  ) => {
    const instanceName = `gestorjet-${tenantId}`;
    const formattedNumber = formatPhoneNumber(to);
    
    try {
      const response = await evolutionAdapter.sendMedia(instanceName, {
        number: formattedNumber,
        media,
        mediatype,
        caption,
        fileName,
      });

      await prisma.whatsappLog.create({
        data: {
          tenantId,
          level: 'info',
          source: 'message-service',
          message: `Sent media message (${mediatype}) to ${formattedNumber}`,
        },
      });

      return response;
    } catch (error) {
      await prisma.whatsappLog.create({
        data: {
          tenantId,
          level: 'error',
          source: 'message-service',
          message: `Failed to send media message to ${formattedNumber}`,
          metadata: JSON.stringify({ error: (error as Error).message }),
        },
      });
      throw error;
    }
  },

  sendAudio: async (tenantId: string, to: string, audioBase64: string) => {
    const instanceName = `gestorjet-${tenantId}`;
    const formattedNumber = formatPhoneNumber(to);
    
    try {
      const response = await evolutionAdapter.sendAudio(instanceName, {
        number: formattedNumber,
        audio: audioBase64,
      });

      await prisma.whatsappLog.create({
        data: {
          tenantId,
          level: 'info',
          source: 'message-service',
          message: `Sent audio message to ${formattedNumber}`,
        },
      });

      return response;
    } catch (error) {
      await prisma.whatsappLog.create({
        data: {
          tenantId,
          level: 'error',
          source: 'message-service',
          message: `Failed to send audio message to ${formattedNumber}`,
          metadata: JSON.stringify({ error: (error as Error).message }),
        },
      });
      throw error;
    }
  },
};
