import { NextResponse } from 'next/server';
import { requireTenantSession } from '@/lib/tenant-auth';
import { getCashflowLogs, createExpense } from '@/services/cashflow.service';

export async function GET(req: Request) {
  try {
    const authRes = await requireTenantSession(['ADMIN']);
    if (!authRes.ok) return authRes.response;

    const { searchParams } = new URL(req.url);
    const type = (searchParams.get('type') as 'IN' | 'OUT') || undefined;
    const startDate = searchParams.get('startDate') || undefined;
    const endDate = searchParams.get('endDate') || undefined;

    const logs = await getCashflowLogs(authRes.ctx.tenantId, type, startDate, endDate);
    return NextResponse.json({ success: true, data: logs });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mengambil log arus kas';
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const authRes = await requireTenantSession(['ADMIN']);
    if (!authRes.ok) return authRes.response;

    const body = await req.json();
    const amount = parseFloat(body.amount);
    const description = typeof body.description === 'string' ? body.description.trim() : '';

    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { success: false, message: 'Nominal pengeluaran harus berupa angka lebih dari 0.' },
        { status: 400 }
      );
    }

    if (!description) {
      return NextResponse.json(
        { success: false, message: 'Deskripsi pengeluaran wajib diisi.' },
        { status: 400 }
      );
    }

    const expense = await createExpense(authRes.ctx.tenantId, {
      userId: authRes.ctx.userId,
      category: body.category || 'OTHER',
      amount,
      description,
      proofImageUrl: body.proofImageUrl,
    });

    return NextResponse.json({
      success: true,
      message: 'Catatan pengeluaran berhasil disimpan.',
      data: expense,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mencatat pengeluaran';
    return NextResponse.json({ success: false, message }, { status: 400 });
  }
}
