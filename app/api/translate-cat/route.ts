import { NextResponse } from 'next/server';
// Retired endpoint: older clients must not incur translation charges.
export async function POST() {
  return NextResponse.json({ error: 'Automatic translation is disabled', code: 'TRANSLATION_NOT_CONFIGURED' }, { status: 410 });
}
