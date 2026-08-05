import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { messageService } from "@/lib/whatsapp";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    const { tenantId } = await params;
    const { searchParams } = new URL(request.url);
    const chatJid = searchParams.get("chatJid");
    const limit = parseInt(searchParams.get("limit") || "50");
    const offset = parseInt(searchParams.get("offset") || "0");

    if (!chatJid) {
      return NextResponse.json({ error: "chatJid is required" }, { status: 400 });
    }

    const messages = await prisma.whatsappMessage.findMany({
      where: {
        tenantId,
        chat: {
          jid: chatJid
        }
      },
      orderBy: { timestamp: 'desc' },
      take: limit,
      skip: offset
    });

    return NextResponse.json(messages);
  } catch (error) {
    return NextResponse.json({ error: "Failed to get messages" }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    const { tenantId } = await params;
    const body = await request.json();
    const { phone, text, imageUrl, videoUrl, documentUrl, audioUrl, fileName, caption } = body;

    let result;
    if (imageUrl || videoUrl || documentUrl || audioUrl) {
      const url = imageUrl || videoUrl || documentUrl || audioUrl;
      const mediaType = imageUrl ? "image" : videoUrl ? "video" : documentUrl ? "document" : "audio";
      result = await messageService.sendMedia(tenantId, phone, url, mediaType, caption || text, fileName);
    } else {
      result = await messageService.sendText(tenantId, phone, text);
    }

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: "Failed to send message" }, { status: 500 });
  }
}
