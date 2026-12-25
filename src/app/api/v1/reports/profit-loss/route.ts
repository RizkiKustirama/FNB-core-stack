import { NextResponse } from 'next/server';
import { requireTenantSession } from '@/lib/tenant-auth';
import { getProfitAndLossReport } from '@/services/cashflow.service';

export async function GET(req: Request) {
  try {
    const authRes = await requireTenantSession(['ADMIN']);
    if (!authRes.ok) return authRes.response;

    const { searchParams } = new URL(req.url);
    const startDate = searchParams.get('startDate') || undefined;
    const endDate = searchParams.get('endDate') || undefined;

    const report = await getProfitAndLossReport(authRes.ctx.tenantId, startDate, endDate);
    return NextResponse.json({ success: true, data: report });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal kalkulasi laporan laba rugi';
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
