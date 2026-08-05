import { NextResponse } from 'next/server';
import { verifyLogin } from '@/app/actions';

export async function GET() {
  try {
    const res = await verifyLogin('gerente@gestorjet.com', 'MMar300200@');
    return NextResponse.json(res);
  } catch (e: any) {
    return NextResponse.json({ error: e.message });
  }
}
