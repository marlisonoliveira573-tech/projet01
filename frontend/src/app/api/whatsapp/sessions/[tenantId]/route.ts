import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sessionService } from "@/lib/whatsapp";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    const { tenantId } = await params;
    const session = await prisma.whatsappSession.findUnique({
      where: { tenantId },
    });
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { whatsappStatus: true, whatsappNumber: true, whatsappQrCode: true }
    });

    let mappedStatus = "DISCONNECTED";
    if (session) {
      if (session.status === 'open') mappedStatus = "CONNECTED";
      else if (session.status === 'connecting') {
        mappedStatus = session.qrCode ? "QR_READY" : "CONNECTING";
      }
    }

    return NextResponse.json({ 
      success: true, 
      status: mappedStatus,
      qr: session?.qrCode || null,
      number: session?.phoneNumber || tenant?.whatsappNumber || null,
      queue: { pending: 0, processing: false }
    });
  } catch (error) {
    return NextResponse.json({ error: "Failed to get session status" }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    const { tenantId } = await params;
    try {
      await sessionService.createSession(tenantId);
    } catch (createError: any) {
      console.log("createSession failed (maybe instance already exists):", createError?.message);
    }
    const qrCode = await sessionService.connectSession(tenantId);
    return NextResponse.json({ qrCode });
  } catch (error) {
    console.error("Failed to connect session:", error);
    return NextResponse.json({ error: "Failed to create session" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    const { tenantId } = await params;
    await sessionService.logoutSession(tenantId);
    
    await prisma.tenant.update({
      where: { id: tenantId },
      data: {
        whatsappStatus: "DISCONNECTED",
        whatsappNumber: null,
        whatsappQrCode: null
      }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: "Failed to disconnect session" }, { status: 500 });
  }
}
