import { NextResponse } from 'next/server';
import { requireTenantSession } from '@/lib/tenant-auth';
import { getCategories, createCategory } from '@/services/product.service';

export async function GET() {
  try {
    const authRes = await requireTenantSession(['ADMIN', 'CASHIER']);
    if (!authRes.ok) return authRes.response;

    const categories = await getCategories(authRes.ctx.tenantId);
    return NextResponse.json({ success: true, data: categories });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mengambil kategori';
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const authRes = await requireTenantSession(['ADMIN']);
    if (!authRes.ok) return authRes.response;

    const body = await req.json();
    const { name } = body;

    if (!name || typeof name !== 'string') {
      return NextResponse.json(
        { success: false, message: 'Nama kategori wajib diisi' },
        { status: 400 }
      );
    }

    const category = await createCategory(authRes.ctx.tenantId, name.trim());
    return NextResponse.json({
      success: true,
      data: category,
      message: 'Berhasil membuat kategori baru',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal membuat kategori';
    return NextResponse.json({ success: false, message }, { status: 400 });
  }
}
