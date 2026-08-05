import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: Request, props: { params: Promise<{ token: string }> }) {
  try {
    const params = await props.params;
    const courier = await prisma.courier.findUnique({
      where: { token: params.token }
    });

    if (!courier || !courier.active) {
      return NextResponse.json({ success: false, error: 'Entregador não encontrado ou inativo' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: courier });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
