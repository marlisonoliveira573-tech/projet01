import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { tenantId, status, number, qr } = body;

    if (!tenantId) {
      return NextResponse.json({ success: false, error: "tenantId missing" }, { status: 400 });
    }

    const dataToUpdate: any = { whatsappStatus: status };
    if (number !== undefined) dataToUpdate.whatsappNumber = number;
    if (qr !== undefined) dataToUpdate.whatsappQrCode = qr;

    await prisma.tenant.update({
      where: { id: tenantId },
      data: dataToUpdate
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("WhatsApp Webhook Error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
