import { NextResponse } from 'next/server';
import { requireTenantSession } from '@/lib/tenant-auth';
import { getRawMaterials, createRawMaterial } from '@/services/inventory.service';

export async function GET() {
  try {
    const authRes = await requireTenantSession(['ADMIN']);
    if (!authRes.ok) return authRes.response;

    const materials = await getRawMaterials(authRes.ctx.tenantId);
    return NextResponse.json({ success: true, data: materials });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mengambil data bahan baku';
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const authRes = await requireTenantSession(['ADMIN']);
    if (!authRes.ok) return authRes.response;

    const body = await req.json();
    const material = await createRawMaterial(authRes.ctx.tenantId, {
      name: body.name,
      unit: body.unit || 'GRAM',
      currentStock: parseFloat(body.currentStock) || 0,
      minStock: parseFloat(body.minStock) || 0,
      category: body.category || 'Lainnya',
    });

    return NextResponse.json({ success: true, data: material });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menambahkan bahan baku';
    return NextResponse.json({ success: false, message }, { status: 400 });
  }
}
