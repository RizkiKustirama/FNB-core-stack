import { prisma } from '@/lib/prisma';
import { PaymentMethod, OrderStatus, Prisma } from '@prisma/client';
import { getTenantDayRange, getTenantTimezone } from '@/services/tenant.service';

export interface GetOrdersFilter {
  startDate?: string;
  endDate?: string;
  paymentMethod?: PaymentMethod | 'ALL';
  status?: OrderStatus | 'ALL';
  search?: string;
}

export async function getOrders(tenantId: string, filter: GetOrdersFilter = {}) {
  const { startDate, endDate, paymentMethod, status, search } = filter;
  const timezone = await getTenantTimezone(tenantId);

  // Build Prisma where clause scoped by tenantId
  const where: Prisma.OrderWhereInput = { tenantId };

  // Date range filter in tenant timezone
  const dateRange = getTenantDayRange(startDate, endDate, timezone);
  if (dateRange) {
    where.createdAt = dateRange;
  }

  // Payment method filter
  if (paymentMethod && paymentMethod !== 'ALL') {
    where.paymentMethod = paymentMethod;
  }

  // Order status filter
  if (status && status !== 'ALL') {
    where.status = status;
  }

  // Search filter (Order Number or Cashier Name)
  if (search && search.trim() !== '') {
    const term = search.trim();
    where.OR = [
      { orderNumber: { contains: term, mode: 'insensitive' } },
      { cashier: { name: { contains: term, mode: 'insensitive' } } },
    ];
  }

  // Fetch orders with safety cap when no date filter is specified
  const orders = await prisma.order.findMany({
    where,
    include: {
      cashier: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
      items: {
        include: {
          product: {
            select: {
              id: true,
              name: true,
              imageUrl: true,
            },
          },
          productLevel: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: !startDate && !endDate ? 200 : undefined,
  });

  // Convert Decimal values to Number for clean JSON responses
  const formattedOrders = orders.map((order) => ({
    ...order,
    totalAmount: Number(order.totalAmount),
    cashReceived: order.cashReceived ? Number(order.cashReceived) : null,
    changeAmount: order.changeAmount ? Number(order.changeAmount) : null,
    items: order.items.map((item) => ({
      ...item,
      price: Number(item.price),
      subtotal: Number(item.subtotal),
    })),
  }));

  // Calculate summary metrics
  const totalOrders = formattedOrders.length;
  const totalSales = formattedOrders.reduce((sum, order) => sum + order.totalAmount, 0);
  const totalItems = formattedOrders.reduce(
    (sum, order) => sum + order.items.reduce((itemSum, item) => itemSum + item.qty, 0),
    0
  );
  const cashCount = formattedOrders.filter((o) => o.paymentMethod === 'CASH').length;
  const qrisCount = formattedOrders.filter((o) => o.paymentMethod === 'QRIS').length;
  const transferCount = formattedOrders.filter((o) => o.paymentMethod === 'TRANSFER').length;
  const averageOrderValue = totalOrders > 0 ? Math.round(totalSales / totalOrders) : 0;

  return {
    summary: {
      totalOrders,
      totalSales,
      totalItems,
      cashCount,
      qrisCount,
      transferCount,
      averageOrderValue,
    },
    orders: formattedOrders,
  };
}

export async function getOrderDetail(tenantId: string, id: string) {
  const order = await prisma.order.findFirst({
    where: { id, tenantId },
    include: {
      cashier: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
      items: {
        include: {
          product: true,
          productLevel: true,
        },
      },
    },
  });

  if (!order) return null;

  return {
    ...order,
    totalAmount: Number(order.totalAmount),
    cashReceived: order.cashReceived ? Number(order.cashReceived) : null,
    changeAmount: order.changeAmount ? Number(order.changeAmount) : null,
    items: order.items.map((item) => ({
      ...item,
      price: Number(item.price),
      subtotal: Number(item.subtotal),
    })),
  };
}
