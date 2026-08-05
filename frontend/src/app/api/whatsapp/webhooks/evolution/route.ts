import { NextResponse } from "next/server";
import { webhookHandler } from "@/lib/whatsapp";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const instanceName = body.instance || body.instanceName || body.data?.instance;
    console.log(`[WEBHOOK RECEIVED] Event: ${body.event}, Instance: ${instanceName}`);
    if (body.event === 'chats.set' || body.event === 'messages.set') {
       console.log(`[PAYLOAD] ${JSON.stringify(body).substring(0, 1500)}`);
    }

    // Process async to return 200 early to Evolution API
    webhookHandler.handleEvent(body).catch(err => {
      console.error("Error handling webhook event:", err);
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Webhook processing error:", error);
    return NextResponse.json({ error: "Failed to process webhook" }, { status: 500 });
  }
}
