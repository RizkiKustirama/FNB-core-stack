import { NextResponse } from 'next/server';
import { requireTenantSession } from '@/lib/tenant-auth';
import { updateProduct, deleteProduct } from '@/services/product.service';

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authRes = await requireTenantSession(['ADMIN']);
    if (!authRes.ok) return authRes.response;

    const { id } = await params;
    const body = await req.json();
    const { name, price, categoryId, imageUrl, isActive, hasLevels, levels, recipes } = body;

    if (!name || price === undefined || !categoryId) {
      return NextResponse.json(
        { success: false, message: 'Nama menu, harga, dan kategori wajib diisi' },
        { status: 400 }
      );
    }

    const parsedPrice = Number(price);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      return NextResponse.json(
        { success: false, message: 'Harga menu harus berupa angka valid minimal 0' },
        { status: 400 }
      );
    }

    const updated = await updateProduct(authRes.ctx.tenantId, id, {
      name,
      price: parsedPrice,
      categoryId,
      imageUrl,
      isActive: Boolean(isActive),
      hasLevels: Boolean(hasLevels),
      levels: Array.isArray(levels) ? levels : [],
      recipes: Array.isArray(recipes) ? recipes : [],
    });

    return NextResponse.json({
      success: true,
      data: updated,
      message: 'Berhasil mengupdate menu',
    });
  } catch (error: unknown) {
    const errObj = error as { message?: string; statusCode?: number };
    return NextResponse.json(
      { success: false, message: errObj?.message || 'Gagal mengupdate menu' },
      { status: errObj?.statusCode || 500 }
    );
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authRes = await requireTenantSession(['ADMIN']);
    if (!authRes.ok) return authRes.response;

    const { id } = await params;
    const result = await deleteProduct(authRes.ctx.tenantId, id);

    return NextResponse.json({
      success: true,
      data: result,
      message: result.message,
    });
  } catch (error: unknown) {
    const errObj = error as { message?: string; statusCode?: number };
    return NextResponse.json(
      { success: false, message: errObj?.message || 'Gagal menghapus menu' },
      { status: errObj?.statusCode || 500 }
    );
  }
}
