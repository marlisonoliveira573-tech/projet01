import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const tenantId = url.searchParams.get('tenantId');

    if (!tenantId) {
      return NextResponse.json({ success: false, error: 'Não autorizado. Tenant ID faltando.' }, { status: 401 });
    }

    const couriers = await prisma.courier.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' }
    });

    return NextResponse.json({ success: true, data: couriers });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const tenantId = body.tenantId;

    if (!tenantId) {
      return NextResponse.json({ success: false, error: 'Não autorizado. Tenant ID faltando.' }, { status: 401 });
    }
    
    const courier = await prisma.courier.create({
      data: {
        tenantId,
        name: body.name,
        phone: body.phone,
        vehicle: body.vehicle || 'MOTO'
      }
    });

    return NextResponse.json({ success: true, data: courier });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
