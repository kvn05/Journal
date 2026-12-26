import { NextResponse } from 'next/server';
import {
  attachSessionCookie,
  createSessionToken,
  isAuthConfigured,
  verifyPin,
} from '@/lib/auth';

// Simple in-memory throttle per server instance to slow down brute-force attempts
const attempts = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 10 * 60 * 1000; // 10 minutes

function getClientKey(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  return forwarded ? forwarded.split(',')[0].trim() : 'local';
}

export async function POST(request: Request) {
  try {
    if (!isAuthConfigured()) {
      return NextResponse.json(
        { error: 'Server authentication is not configured. Set APP_PIN and JWT_SECRET in .env.local.' },
        { status: 503 }
      );
    }

    const clientKey = getClientKey(request);
    const now = Date.now();
    const record = attempts.get(clientKey);
    if (record && record.resetAt > now && record.count >= MAX_ATTEMPTS) {
      const waitSeconds = Math.ceil((record.resetAt - now) / 1000);
      return NextResponse.json(
        { error: `Too many attempts. Try again in ${waitSeconds}s.` },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => null);
    const pin = typeof body?.pin === 'string' ? body.pin : '';

    if (!pin) {
      return NextResponse.json({ error: 'Please enter your PIN.' }, { status: 400 });
    }

    if (!verifyPin(pin)) {
      const nextCount = record && record.resetAt > now ? record.count + 1 : 1;
      attempts.set(clientKey, {
        count: nextCount,
        resetAt: record && record.resetAt > now ? record.resetAt : now + WINDOW_MS,
      });
      await new Promise((resolve) => setTimeout(resolve, 400));
      return NextResponse.json({ error: 'Incorrect PIN.' }, { status: 401 });
    }

    attempts.delete(clientKey);
    const token = await createSessionToken();
    const response = NextResponse.json({ ok: true });
    attachSessionCookie(response, token, request);
    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'Authentication failed.' }, { status: 500 });
  }
}
