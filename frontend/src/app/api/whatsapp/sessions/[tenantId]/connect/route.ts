import { NextResponse } from "next/server";
import { sessionService } from "@/lib/whatsapp";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    const { tenantId } = await params;
    const qrCode = await sessionService.connectSession(tenantId);
    return NextResponse.json({ qrCode });
  } catch (error) {
    return NextResponse.json({ error: "Failed to reconnect session" }, { status: 500 });
  }
}
