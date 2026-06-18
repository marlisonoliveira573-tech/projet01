import { NextResponse } from 'next/server';

// Simulação de um Webhook recebendo payload de parceiros (iFood, Rappi)
export async function POST(request: Request) {
  try {
    const body = await request.json();
    
    // Na vida real, aqui validaríamos a assinatura do Webhook e salvaríamos no Prisma
    console.log("🔔 [WEBHOOK] Novo pedido recebido de integração externa:", body.origin);
    console.log("📦 [WEBHOOK] Detalhes:", body.orderNumber, "-", body.customerName);

    // Poderíamos disparar um evento via WebSocket / Pusher para o frontend atualizar sozinho
    
    return NextResponse.json({ 
      success: true, 
      message: "Webhook processado com sucesso",
      receivedOrder: body.orderNumber
    }, { status: 200 });

  } catch (error) {
    console.error("[WEBHOOK ERROR]", error);
    return NextResponse.json({ success: false, message: "Invalid Payload" }, { status: 400 });
  }
}
