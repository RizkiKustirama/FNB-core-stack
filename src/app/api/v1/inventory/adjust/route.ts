import { NextResponse } from 'next/server';
import { requireTenantSession } from '@/lib/tenant-auth';
import { adjustStock } from '@/services/inventory.service';

export async function POST(req: Request) {
  try {
    const authRes = await requireTenantSession(['ADMIN']);
    if (!authRes.ok) return authRes.response;

    const body = await req.json();
    const result = await adjustStock(authRes.ctx.tenantId, {
      rawMaterialId: body.rawMaterialId,
      qty: parseFloat(body.qty),
      type: body.type, // 'IN' | 'OUT'
      referenceType: body.referenceType || 'OPNAME_ADJUSTMENT',
      reason: body.reason,
    });

    return NextResponse.json({
      success: true,
      message: 'Penyesuaian stok inventori berhasil disimpan.',
      data: result,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menyesuaikan stok';
    return NextResponse.json({ success: false, message }, { status: 400 });
  }
}
