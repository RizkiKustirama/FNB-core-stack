import { NextResponse } from 'next/server';
import { requireTenantSession } from '@/lib/tenant-auth';
import { adjustStock } from '@/services/inventory.service';

export async function POST(req: Request) {
  try {
    const authRes = await requireTenantSession(['ADMIN']);
    if (!authRes.ok) return authRes.response;

    const body = await req.json();
    const qty = parseFloat(body.qty);
    const type = body.type;

    if (!body.rawMaterialId || typeof body.rawMaterialId !== 'string') {
      return NextResponse.json(
        { success: false, message: 'Bahan baku wajib dipilih.' },
        { status: 400 }
      );
    }

    if (!Number.isFinite(qty) || qty <= 0) {
      return NextResponse.json(
        { success: false, message: 'Jumlah penyesuaian stok harus lebih dari 0.' },
        { status: 400 }
      );
    }

    if (type !== 'IN' && type !== 'OUT') {
      return NextResponse.json(
        { success: false, message: 'Tipe penyesuaian stok harus IN atau OUT.' },
        { status: 400 }
      );
    }

    const result = await adjustStock(authRes.ctx.tenantId, {
      rawMaterialId: body.rawMaterialId,
      qty,
      type, // 'IN' | 'OUT'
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
