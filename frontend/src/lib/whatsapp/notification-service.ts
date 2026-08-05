import { messageService } from './message-service';
import { prisma } from '@/lib/prisma';

export const notificationService = {
  sendOrderStatusUpdate: async (tenantId: string, customerPhone: string, customerName: string, orderId: string, status: string) => {
    const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new Error('Tenant not found');

    const statusMap: Record<string, string> = {
      pending: 'recebido',
      preparing: 'em preparo',
      ready: 'pronto para entrega/retirada',
      delivered: 'entregue',
      cancelled: 'cancelado'
    };

    const friendlyStatus = statusMap[status] || status;
    const text = `Olá ${customerName}! Seu pedido #${orderId} no ${tenant.name} agora está: *${friendlyStatus}*.`;

    return messageService.sendText(tenantId, customerPhone, text);
  },

  sendWelcomeMessage: async (tenantId: string, customerPhone: string, customerName: string) => {
    const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new Error('Tenant not found');

    const text = `Olá ${customerName}! Bem-vindo(a) ao ${tenant.name}. Agradecemos por se cadastrar.`;
    return messageService.sendText(tenantId, customerPhone, text);
  },
};
