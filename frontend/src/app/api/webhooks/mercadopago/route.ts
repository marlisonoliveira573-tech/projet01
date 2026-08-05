import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getPaymentStatus } from '@/lib/mercadopago';
import { createFinancialMovement } from '@/app/financeActions';

export async function POST(req: Request) {
  try {
    const url = new URL(req.url);
    const id = url.searchParams.get('id') || url.searchParams.get('data.id');
    const type = url.searchParams.get('type');
    
    // O Mercado Pago manda o ID no body ou na query string
    let bodyId = null;
    try {
      const body = await req.json();
      bodyId = body?.data?.id || body?.id;
    } catch(e) {}

    const paymentId = id || bodyId;

    if (!paymentId) {
      return NextResponse.json({ success: true, message: 'Nenhum ID recebido (Webhook Teste)' }, { status: 200 });
    }

    // Procura o tenant desse pedido. Precisamos do token do MP. 
    // Uma forma melhor seria buscar o pedido pelo paymentId:
    const order = await prisma.order.findFirst({
      where: { mpPaymentId: paymentId.toString() },
      include: { tenant: { include: { settings: true } } }
    });

    if (!order) {
      return NextResponse.json({ success: false, error: 'Pedido não encontrado para esse pagamento' }, { status: 404 });
    }

    const mpToken = order.tenant.settings?.mpAccessToken;
    if (!mpToken) {
      return NextResponse.json({ success: false, error: 'Lojista sem token MP configurado' }, { status: 400 });
    }

    // Consulta o MP para confirmar o status atual
    const mpStatus = await getPaymentStatus(mpToken, paymentId);
    
    if (mpStatus.success && mpStatus.status === 'approved') {
      // Se foi aprovado e o pedido ainda não está pago, dá a baixa
      if (order.paymentStatus !== 'PAID') {
        
        await prisma.order.update({
          where: { id: order.id },
          data: { 
            paymentStatus: 'PAID',
            status: 'COMPLETED' // Ou PENDING dependendo do fluxo
          }
        });

        // Cria a movimentação financeira correspondente
        await createFinancialMovement({
          tenantId: order.tenantId,
          description: `Recebimento MP: Pedido #${order.orderNumber}`,
          type: 'INCOME',
          amount: order.total,
          category: 'Receita de Vendas',
          paymentMethod: 'Mercado Pago (Online)',
          originId: order.id,
          originType: 'ORDER',
          status: 'PAID'
        });
        
        console.log(`Webhook MP: Pedido ${order.id} marcado como pago!`);
      }
    } else if (mpStatus.success && (mpStatus.status === 'cancelled' || mpStatus.status === 'rejected')) {
       // Atualiza para cancelado se for o caso
       await prisma.order.update({
         where: { id: order.id },
         data: { paymentStatus: 'CANCELLED' }
       });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Erro no Webhook MP:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}


