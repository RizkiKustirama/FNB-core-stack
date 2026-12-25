import { NextResponse } from 'next/server';
import { requireTenantSession } from '@/lib/tenant-auth';
import { getProducts, createProduct } from '@/services/product.service';

export async function GET(req: Request) {
  try {
    const authRes = await requireTenantSession(['ADMIN', 'CASHIER']);
    if (!authRes.ok) return authRes.response;

    const { searchParams } = new URL(req.url);
    const categoryId = searchParams.get('categoryId') || undefined;
    const activeOnlyStr = searchParams.get('activeOnly');
    const activeOnly = activeOnlyStr === 'true';

    const products = await getProducts(authRes.ctx.tenantId, categoryId, activeOnly);
    return NextResponse.json({ success: true, data: products });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mengambil katalog produk';
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const authRes = await requireTenantSession(['ADMIN']);
    if (!authRes.ok) return authRes.response;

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

    const newProduct = await createProduct(authRes.ctx.tenantId, {
      name,
      price: parsedPrice,
      categoryId,
      imageUrl: imageUrl || null,
      isActive: isActive !== undefined ? Boolean(isActive) : true,
      hasLevels: Boolean(hasLevels),
      levels: Array.isArray(levels) ? levels : [],
      recipes: Array.isArray(recipes) ? recipes : [],
    });

    return NextResponse.json({
      success: true,
      data: newProduct,
      message: 'Berhasil membuat menu baru',
    });
  } catch (error: unknown) {
    const errObj = error as { message?: string; statusCode?: number };
    return NextResponse.json(
      { success: false, message: errObj?.message || 'Gagal membuat menu baru' },
      { status: errObj?.statusCode || 500 }
    );
  }
}
