import { NextResponse } from 'next/server';
import { requireTenantSession } from '@/lib/tenant-auth';
import { getOrders } from '@/services/order.service';
import { PaymentMethod, OrderStatus } from '@prisma/client';

export async function GET(req: Request) {
  try {
    const authRes = await requireTenantSession(['ADMIN', 'CASHIER']);
    if (!authRes.ok) return authRes.response;

    const { searchParams } = new URL(req.url);

    const startDate = searchParams.get('startDate') || undefined;
    const endDate = searchParams.get('endDate') || undefined;
    const paymentMethod = (searchParams.get('paymentMethod') as PaymentMethod | 'ALL') || undefined;
    const status = (searchParams.get('status') as OrderStatus | 'ALL') || undefined;
    const search = searchParams.get('search') || undefined;

    const data = await getOrders(authRes.ctx.tenantId, {
      startDate,
      endDate,
      paymentMethod,
      status,
      search,
    });

    return NextResponse.json({
      success: true,
      data,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mengambil rekap pesanan.';
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
