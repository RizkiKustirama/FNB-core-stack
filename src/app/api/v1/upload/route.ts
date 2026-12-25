import { NextResponse } from 'next/server';
import { requireTenantSession } from '@/lib/tenant-auth';

export async function POST() {
  const authRes = await requireTenantSession(['ADMIN', 'CASHIER']);
  if (!authRes.ok) return authRes.response;

  return NextResponse.json(
    {
      success: false,
      message: 'Fitur upload gambar sedang dinonaktifkan.',
    },
    { status: 410 }
  );
}
