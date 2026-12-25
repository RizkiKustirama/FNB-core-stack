import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getTenantDayRange, getTenantTimezone } from '@/services/tenant.service';

export async function getCashflowLogs(
  tenantId: string,
  type?: 'IN' | 'OUT',
  startDate?: string,
  endDate?: string
) {
  const timezone = await getTenantTimezone(tenantId);
  const where: Prisma.CashflowLogWhereInput = { tenantId };
  if (type) where.type = type;

  const dateRange = getTenantDayRange(startDate, endDate, timezone);
  if (dateRange) {
    where.createdAt = dateRange;
  }

  const logs = await prisma.cashflowLog.findMany({
    where,
    include: {
      user: {
        select: { id: true, name: true, email: true },
      },
      order: {
        select: { id: true, orderNumber: true, totalAmount: true },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: !startDate && !endDate ? 200 : undefined,
  });

  return logs.map((log) => ({
    ...log,
    amount: Number(log.amount),
  }));
}

export async function createExpense(
  tenantId: string,
  data: {
    userId?: string;
    category: 'SUPPLIES_PURCHASE' | 'UTILITIES' | 'SALARY' | 'OTHER';
    amount: number;
    description: string;
    proofImageUrl?: string;
  }
) {
  const expense = await prisma.cashflowLog.create({
    data: {
      tenantId,
      type: 'OUT',
      category: data.category,
      amount: data.amount,
      description: data.description,
      proofImageUrl: data.proofImageUrl || null,
      userId: data.userId || null,
    },
  });

  return {
    ...expense,
    amount: Number(expense.amount),
  };
}

export async function getProfitAndLossReport(
  tenantId: string,
  startDate?: string,
  endDate?: string
) {
  const timezone = await getTenantTimezone(tenantId);
  const where: Prisma.CashflowLogWhereInput = { tenantId };

  const dateRange = getTenantDayRange(startDate, endDate, timezone);
  if (dateRange) {
    where.createdAt = dateRange;
  }

  const logs = await prisma.cashflowLog.findMany({ where });

  const totalCashIn = logs
    .filter((l) => l.type === 'IN')
    .reduce((sum, l) => sum + Number(l.amount), 0);

  const totalCashOut = logs
    .filter((l) => l.type === 'OUT')
    .reduce((sum, l) => sum + Number(l.amount), 0);

  const netProfit = totalCashIn - totalCashOut;

  // Breakdown by category
  const expenseByCategory = logs
    .filter((l) => l.type === 'OUT')
    .reduce((acc: Record<string, number>, log) => {
      const amountNum = Number(log.amount);
      acc[log.category] = (acc[log.category] || 0) + amountNum;
      return acc;
    }, {});

  return {
    totalCashIn,
    totalCashOut,
    netProfit,
    expenseByCategory,
    transactionCount: logs.length,
  };
}
