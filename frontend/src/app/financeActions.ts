'use server';

import { prisma } from '@/lib/prisma';
import { createRefund, getPaymentStatus } from '@/lib/mercadopago';

// ==========================================
// FINANCIAL MOVEMENTS (DRE / FLUXO DE CAIXA)
// ==========================================

export async function createFinancialMovement(data: {
  tenantId: string;
  description: string;
  type: 'INCOME' | 'EXPENSE';
  amount: number;
  status?: 'PENDING' | 'PAID' | 'CANCELLED' | 'REFUNDED';
  category: string;
  paymentMethod?: string;
  originId?: string;
  originType?: string;
}) {
  try {
    const movement = await prisma.financialMovement.create({
      data: {
        ...data,
        status: data.status || 'PAID',
      },
    });
    return { success: true, movement };
  } catch (error: any) {
    console.error('Erro ao criar movimentação financeira:', error);
    return { success: false, error: 'Erro ao criar movimentação financeira' };
  }
}

export async function getFinancialMovements(tenantId: string, startDate?: Date, endDate?: Date) {
  try {
    const where: any = { tenantId };
    
    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = startDate;
      if (endDate) where.date.lte = endDate;
    }

    const movements = await prisma.financialMovement.findMany({
      where,
      orderBy: { date: 'desc' },
    });
    
    return { success: true, movements };
  } catch (error: any) {
    console.error('Erro ao buscar movimentações financeiras:', error);
    return { success: false, error: 'Erro ao buscar movimentações financeiras' };
  }
}

// ==========================================
// CANCELAMENTOS E ESTORNOS (MERCADO PAGO)
// ==========================================

export async function cancelOrderWithRefund(
  tenantId: string, 
  orderId: string, 
  reason: string, 
  refundMethod: string,
  userName: string
) {
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId, tenantId }
    });

    if (!order) return { success: false, error: 'Pedido não encontrado' };
    if (order.status === 'CANCELLED') return { success: false, error: 'Pedido já cancelado' };

    let refundStatus = 'NONE';
    let actualRefundMethod = refundMethod;
    
    // Se for um pagamento via Mercado Pago, podemos tentar estornar automaticamente
    if (order.paymentGateway === 'MERCADOPAGO' && order.mpPaymentId) {
      const settings = await prisma.settings.findUnique({ where: { tenantId } });
      if (settings?.mpAccessToken) {
        const refundRes = await createRefund(settings.mpAccessToken, order.mpPaymentId);
        if (refundRes.success) {
          refundStatus = 'REFUNDED';
          actualRefundMethod = 'MERCADOPAGO_AUTO';
        } else {
          refundStatus = 'AWAITING_REFUND';
          actualRefundMethod = 'MERCADOPAGO_MANUAL_NEEDED';
        }
      } else {
         refundStatus = 'AWAITING_REFUND';
      }
    } else {
      // Se for estorno manual ou não for MP, o status fica como Refunded se o admin já fez por fora
      refundStatus = refundMethod !== 'NONE' ? 'REFUNDED' : 'NONE';
    }

    // Atualiza o Pedido para CANCELLED
    const updatedOrder = await prisma.order.update({
      where: { id: orderId },
      data: {
        status: 'CANCELLED',
        cancellationReason: reason,
        refundStatus,
        refundMethod: actualRefundMethod,
        refundedAt: refundStatus === 'REFUNDED' ? new Date() : null,
      }
    });

    // Se o pedido original tinha gerado receita, precisamos lançar uma DESPESA (Estorno)
    // Procuramos se existe movimentação desse pedido
    const originalMovement = await prisma.financialMovement.findFirst({
      where: { originId: orderId, originType: 'ORDER', tenantId }
    });

    if (originalMovement) {
      // Cria a despesa de devolução
      await prisma.financialMovement.create({
        data: {
          tenantId,
          description: `Estorno: Pedido #${order.orderNumber}`,
          type: 'EXPENSE',
          amount: originalMovement.amount,
          category: 'Devoluções e Estornos',
          paymentMethod: actualRefundMethod,
          originId: order.id,
          originType: 'ORDER_REFUND',
          status: refundStatus === 'REFUNDED' ? 'PAID' : 'PENDING'
        }
      });
      
      // Opcional: Marcar a movimentação original como REFUNDED
      await prisma.financialMovement.update({
        where: { id: originalMovement.id },
        data: { status: 'REFUNDED' }
      });
    }

    return { success: true, order: updatedOrder };
  } catch (error: any) {
    console.error('Erro ao cancelar pedido:', error);
    return { success: false, error: 'Erro ao cancelar pedido' };
  }
}

export async function ensureFinancialMovement(order: any) {
  try {
    const existing = await prisma.financialMovement.findFirst({
      where: { originId: order.id, originType: 'ORDER', tenantId: order.tenantId }
    });
    if (!existing) {
      await prisma.financialMovement.create({
        data: {
          tenantId: order.tenantId,
          description: `Pedido #${order.orderNumber} (${order.origin})`,
          type: 'INCOME',
          amount: order.total,
          category: 'Receita de Vendas',
          paymentMethod: order.paymentMethod || 'Dinheiro',
          originId: order.id,
          originType: 'ORDER',
          status: 'PAID'
        }
      });
    }
  } catch (error) {
    console.error('Erro ao garantir movimentação financeira do pedido:', error);
  }
}

