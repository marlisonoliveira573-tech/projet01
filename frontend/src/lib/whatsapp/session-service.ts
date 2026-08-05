import { prisma } from '@/lib/prisma';
import { evolutionAdapter } from './evolution-adapter';

export const sessionService = {
  createSession: async (tenantId: string) => {
    const instanceName = `gestorjet-${tenantId}`;
    try {
      await evolutionAdapter.createInstance({
        instanceName,
        qrcode: true,
        integration: 'WHATSAPP-BAILEYS',
        webhook: {
          url: process.env.EVOLUTION_WEBHOOK_URL || '',
          byEvents: false,
          base64: false,
          events: [
            'APPLICATION_STARTUP',
            'QRCODE_UPDATED',
            'MESSAGES_SET',
            'CHATS_SET',
            'CONTACTS_SET',
            'CHATS_UPSERT',
            'CONTACTS_UPSERT',
            'MESSAGES_UPSERT',
            'MESSAGES_UPDATE',
            'MESSAGES_DELETE',
            'SEND_MESSAGE',
            'CONNECTION_UPDATE',
            'CALL'
          ],
        },
      });

      const qrCodeResponse = await evolutionAdapter.connectInstance(instanceName);

      const session = await prisma.whatsappSession.upsert({
        where: { tenantId },
        update: {
          instanceName,
          status: 'connecting',
          qrCode: qrCodeResponse.base64,
        },
        create: {
          tenantId,
          instanceName,
          status: 'connecting',
          qrCode: qrCodeResponse.base64,
        },
      });

      await prisma.whatsappLog.create({
        data: {
          tenantId,
          level: 'info',
          source: 'session-service',
          message: `Created instance ${instanceName}`,
        },
      });

      return session;
    } catch (error) {
      await prisma.whatsappLog.create({
        data: {
          tenantId,
          level: 'error',
          source: 'session-service',
          message: `Failed to create instance ${instanceName}`,
          metadata: JSON.stringify({ error: (error as Error).message }),
        },
      });
      throw error;
    }
  },

  connectSession: async (tenantId: string) => {
    const instanceName = `gestorjet-${tenantId}`;
    try {
      const qrCodeResponse = await evolutionAdapter.connectInstance(instanceName);
      
      await prisma.whatsappSession.updateMany({
        where: { tenantId, instanceName },
        data: { status: 'connecting', qrCode: qrCodeResponse.base64 },
      });

      return qrCodeResponse.base64;
    } catch (error) {
      console.error('Error connecting session:', error);
      throw error;
    }
  },

  getConnectionState: async (tenantId: string) => {
    const instanceName = `gestorjet-${tenantId}`;
    try {
      const state = await evolutionAdapter.getConnectionState(instanceName);
      
      await prisma.whatsappSession.updateMany({
        where: { tenantId, instanceName },
        data: { status: state.instance.state },
      });

      return state.instance.state;
    } catch (error) {
      console.error('Error fetching connection state:', error);
      throw error;
    }
  },

  logoutSession: async (tenantId: string) => {
    const instanceName = `gestorjet-${tenantId}`;
    try {
      await evolutionAdapter.logoutInstance(instanceName);
      
      await prisma.whatsappSession.updateMany({
        where: { tenantId, instanceName },
        data: { status: 'close', qrCode: null, phoneNumber: null },
      });

      await prisma.whatsappLog.create({
        data: {
          tenantId,
          level: 'info',
          source: 'session-service',
          message: `Logged out instance ${instanceName}`,
        },
      });
    } catch (error) {
      throw error;
    }
  },

  deleteSession: async (tenantId: string) => {
    const instanceName = `gestorjet-${tenantId}`;
    try {
      await evolutionAdapter.deleteInstance(instanceName);
      
      await prisma.whatsappSession.deleteMany({
        where: { tenantId, instanceName },
      });

      await prisma.whatsappLog.create({
        data: {
          tenantId,
          level: 'info',
          source: 'session-service',
          message: `Deleted instance ${instanceName}`,
        },
      });
    } catch (error) {
      throw error;
    }
  },
};
