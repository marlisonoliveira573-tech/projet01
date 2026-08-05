import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    const { tenantId } = await params;
    
    const chats = await prisma.whatsappChat.findMany({
      where: { tenantId },
      include: {
        contact: true,
        messages: {
          orderBy: { timestamp: 'desc' },
          take: 1
        }
      },
      orderBy: { timestamp: 'desc' }
    });

    const enrichedChats = chats.map(chat => ({
      ...chat,
      contactName: chat.contact?.name || chat.contact?.pushName || chat.name || "Unknown",
      lastMessage: chat.messages[0] || null
    }));

    return NextResponse.json(enrichedChats);
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch chats" }, { status: 500 });
  }
}
