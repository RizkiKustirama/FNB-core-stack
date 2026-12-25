import { NextResponse } from 'next/server';
import { requireTenantSession } from '@/lib/tenant-auth';
import { processCheckout } from '@/services/pos.service';

export async function POST(req: Request) {
  try {
    const authRes = await requireTenantSession(['ADMIN', 'CASHIER']);
    if (!authRes.ok) return authRes.response;

    const body = await req.json();

    const order = await processCheckout({
      tenantId: authRes.ctx.tenantId,
      cashierId: authRes.ctx.userId,
      paymentMethod: body.paymentMethod,
      cashReceived: body.cashReceived,
      items: body.items,
    });

    return NextResponse.json({
      success: true,
      message: 'Transaksi kasir berhasil diproses.',
      data: order,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memproses transaksi';
    return NextResponse.json({ success: false, message }, { status: 400 });
  }
}
