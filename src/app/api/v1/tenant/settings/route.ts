import { NextResponse } from 'next/server';
import { requireTenantSession } from '@/lib/tenant-auth';
import { getTenantSettings, updateTenantSettings } from '@/services/tenant.service';

export async function GET() {
  try {
    const authRes = await requireTenantSession(['ADMIN', 'CASHIER']);
    if (!authRes.ok) return authRes.response;

    const settings = await getTenantSettings(authRes.ctx.tenantId);
    return NextResponse.json({ success: true, data: settings });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mengambil pengaturan toko.';
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const authRes = await requireTenantSession(['ADMIN']);
    if (!authRes.ok) return authRes.response;

    const body = await req.json();
    const updated = await updateTenantSettings(authRes.ctx.tenantId, {
      name: body.name,
      tagline: body.tagline,
      address: body.address,
      phone: body.phone,
      footerMessage: body.footerMessage,
      footerSubMessage: body.footerSubMessage,
      socialMedia: body.socialMedia,
      paperWidth: body.paperWidth !== undefined ? Number(body.paperWidth) : undefined,
      timezone: body.timezone,
    });

    return NextResponse.json({
      success: true,
      data: updated,
      message: 'Pengaturan toko & struk berhasil disimpan.',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menyimpan pengaturan toko.';
    return NextResponse.json({ success: false, message }, { status: 400 });
  }
}
