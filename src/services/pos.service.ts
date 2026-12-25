import { prisma } from '@/lib/prisma';
import { getTenantDateKey } from '@/services/tenant.service';

export interface CheckoutInput {
  tenantId: string;
  cashierId?: string;
  paymentMethod: 'CASH' | 'QRIS' | 'TRANSFER';
  cashReceived?: number;
  items: {
    productId: string;
    productLevelId?: string;
    levelName?: string;
    qty: number;
    price?: number;
    note?: string;
  }[];
}

export async function processCheckout(input: CheckoutInput) {
  if (!input.tenantId) {
    throw new Error('Tenant tidak valid.');
  }

  if (!input.items || input.items.length === 0) {
    throw new Error('Keranjang belanja kosong.');
  }

  for (const item of input.items) {
    if (!item.productId || !Number.isInteger(item.qty) || item.qty <= 0) {
      throw new Error('Item pesanan atau jumlah (qty) tidak valid.');
    }
  }

  return await prisma.$transaction(
    async (tx) => {
      // 1. Fetch Tenant for timezone & orderNumber generation
      const tenant = await tx.tenant.findUnique({
        where: { id: input.tenantId },
        select: { id: true, timezone: true },
      });

      if (!tenant) {
        throw new Error('Resto tidak ditemukan.');
      }

      // 2. Fetch authoritative Products & ProductLevels belonging to active tenantId
      const uniqueProductIds = Array.from(new Set(input.items.map((i) => i.productId)));
      const dbProducts = await tx.product.findMany({
        where: {
          id: { in: uniqueProductIds },
          tenantId: input.tenantId,
          isActive: true,
        },
        include: {
          levels: true,
        },
      });

      const productMap = new Map(dbProducts.map((p) => [p.id, p]));

      // 3. Resolve authoritative DB prices & subtotals (NEVER trust client price)
      const resolvedItems = input.items.map((item) => {
        const product = productMap.get(item.productId);
        if (!product) {
          throw new Error('Terdapat menu yang tidak ditemukan atau sudah tidak aktif pada resto ini.');
        }

        let unitPrice: number;
        let resolvedLevelId: string | null = null;
        let resolvedLevelName: string | null = null;

        if (product.hasLevels) {
          if (!item.productLevelId) {
            throw new Error(`Level wajib dipilih untuk menu "${product.name}".`);
          }
          const level = product.levels.find((l) => l.id === item.productLevelId);
          if (!level) {
            throw new Error(`Varian level tidak valid untuk menu "${product.name}".`);
          }
          unitPrice = Number(level.price);
          resolvedLevelId = level.id;
          resolvedLevelName = level.name;
        } else {
          if (item.productLevelId) {
            const level = product.levels.find((l) => l.id === item.productLevelId);
            if (!level) {
              throw new Error(`Varian level tidak ditemukan untuk menu "${product.name}".`);
            }
            unitPrice = Number(level.price);
            resolvedLevelId = level.id;
            resolvedLevelName = level.name;
          } else {
            unitPrice = Number(product.price);
          }
        }

        return {
          productId: product.id,
          productLevelId: resolvedLevelId,
          levelName: resolvedLevelName,
          qty: item.qty,
          price: unitPrice,
          subtotal: unitPrice * item.qty,
          note: item.note || null,
        };
      });

      const totalAmount = resolvedItems.reduce((sum, item) => sum + item.subtotal, 0);

      // 4. Validate Cash Payment if CASH
      let changeAmount = 0;
      if (input.paymentMethod === 'CASH') {
        const received = Number(input.cashReceived || 0);
        if (received < totalAmount) {
          throw new Error(
            `Uang tunai yang diterima (Rp ${received.toLocaleString('id-ID')}) kurang dari total transaksi (Rp ${totalAmount.toLocaleString('id-ID')}).`
          );
        }
        changeAmount = received - totalAmount;
      }

      // 5. Generate Atomic Order Number via OrderCounter (scoped by tenantId & dateKey)
      const dateKey = getTenantDateKey(tenant.timezone);
      const counter = await tx.orderCounter.upsert({
        where: {
          tenantId_dateKey: {
            tenantId: input.tenantId,
            dateKey,
          },
        },
        create: {
          tenantId: input.tenantId,
          dateKey,
          lastSeq: 1,
        },
        update: {
          lastSeq: { increment: 1 },
        },
      });

      const seq = String(counter.lastSeq).padStart(4, '0');
      const tenantCode = input.tenantId.replace(/-/g, '').slice(-4).toUpperCase();
      const orderNumber = `INV-${tenantCode}-${dateKey.slice(2)}-${seq}`;

      // 6. Create Order & OrderItems with tenantId
      const order = await tx.order.create({
        data: {
          tenantId: input.tenantId,
          orderNumber,
          totalAmount,
          cashReceived:
            input.paymentMethod === 'CASH' ? Number(input.cashReceived || totalAmount) : totalAmount,
          changeAmount,
          paymentMethod: input.paymentMethod,
          status: 'PAID',
          cashierId: input.cashierId || null,
          items: {
            create: resolvedItems.map((item) => ({
              tenantId: input.tenantId,
              productId: item.productId,
              productLevelId: item.productLevelId,
              levelName: item.levelName,
              qty: item.qty,
              price: item.price,
              subtotal: item.subtotal,
              note: item.note,
            })),
          },
        },
        include: {
          items: {
            include: {
              product: true,
              productLevel: true,
            },
          },
          cashier: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

      // 7. Batch fetch BoM Recipes scoped by tenantId
      const allRecipes = await tx.recipeItem.findMany({
        where: {
          productId: { in: uniqueProductIds },
          tenantId: input.tenantId,
        },
        include: { rawMaterial: true },
      });

      // Aggregate quantities per product
      const qtyByProduct = new Map<string, number>();
      for (const item of resolvedItems) {
        qtyByProduct.set(item.productId, (qtyByProduct.get(item.productId) || 0) + item.qty);
      }

      // 8. Deduct Stock & Create Inventory Logs scoped by tenantId
      for (const recipe of allRecipes) {
        if (!recipe.rawMaterial || recipe.rawMaterial.tenantId !== input.tenantId) continue;

        const itemQty = qtyByProduct.get(recipe.productId) || 1;
        const totalNeeded = Number(recipe.quantityNeeded) * itemQty;

        // Atomic decrement scoped by tenantId
        await tx.rawMaterial.updateMany({
          where: {
            id: recipe.rawMaterialId,
            tenantId: input.tenantId,
          },
          data: {
            currentStock: {
              decrement: totalNeeded,
            },
          },
        });

        await tx.inventoryLog.create({
          data: {
            tenantId: input.tenantId,
            rawMaterialId: recipe.rawMaterialId,
            type: 'OUT',
            qty: totalNeeded,
            referenceType: 'POS_DEDUCTION',
            referenceId: order.id,
            reason: `Penjualan POS #${order.orderNumber} (${itemQty}x ${recipe.rawMaterial.name})`,
          },
        });
      }

      // 9. Auto Cash-In Trigger scoped by tenantId
      await tx.cashflowLog.create({
        data: {
          tenantId: input.tenantId,
          type: 'IN',
          category: 'POS_SALES',
          amount: totalAmount,
          referenceId: order.id,
          description: `Penjualan POS Ref #${order.orderNumber}`,
          userId: input.cashierId || null,
        },
      });

      return {
        ...order,
        totalAmount: Number(order.totalAmount),
        cashReceived: Number(order.cashReceived),
        changeAmount: Number(order.changeAmount),
      };
    },
    {
      maxWait: 10000,
      timeout: 30000,
    }
  );
}
