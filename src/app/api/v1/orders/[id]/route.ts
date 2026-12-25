import { NextResponse } from 'next/server';
import { requireTenantSession } from '@/lib/tenant-auth';
import { getOrderDetail } from '@/services/order.service';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authRes = await requireTenantSession(['ADMIN', 'CASHIER']);
    if (!authRes.ok) return authRes.response;

    const { id } = await params;
    const order = await getOrderDetail(authRes.ctx.tenantId, id);

    if (!order) {
      return NextResponse.json(
        { success: false, message: 'Pesanan tidak ditemukan.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: order,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mengambil detail pesanan.';
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
