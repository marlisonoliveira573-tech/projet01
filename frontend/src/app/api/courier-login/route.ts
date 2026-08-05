import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import crypto from "crypto";

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password).digest("hex");
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { login, password } = body;

    console.log(`[/api/courier-login] Tentativa de login: "${login}"`);

    if (!login || !password) {
      return NextResponse.json({ success: false, error: "Usuário e senha são obrigatórios." }, { status: 400 });
    }

    const hashedPassword = hashPassword(password);

    // Buscar todos os entregadores ativos e comparar de forma insensível (compatível com SQLite)
    const activeCouriers = await prisma.courier.findMany({
      where: { active: true }
    });

    const existingUser = activeCouriers.find(
      c => c.login && c.login.trim().toLowerCase() === login.trim().toLowerCase()
    );

    if (!existingUser) {
      console.warn(`[/api/courier-login] Login não encontrado: "${login}"`);
      return NextResponse.json({ success: false, error: "Credenciais inválidas ou entregador inativo." }, { status: 401 });
    }

    if (existingUser.password !== hashedPassword) {
      console.warn(`[/api/courier-login] Senha incorreta para: "${existingUser.name}"`);
      return NextResponse.json({ success: false, error: "Usuário ou senha inválidos." }, { status: 401 });
    }

    console.log(`[/api/courier-login] ✅ Login bem-sucedido: "${existingUser.name}" → token: ${existingUser.token}`);
    return NextResponse.json({ success: true, data: existingUser.token }, { status: 200 });

  } catch (e: any) {
    console.error("[/api/courier-login] Erro:", e);
    return NextResponse.json({ success: false, error: "Erro interno do servidor." }, { status: 500 });
  }
}
