import { prisma } from '@/lib/prisma';
import { Unit } from '@prisma/client';

export async function getRawMaterials(tenantId: string) {
  const materials = await prisma.rawMaterial.findMany({
    where: { tenantId },
    orderBy: { name: 'asc' },
  });

  return materials.map((item) => ({
    ...item,
    currentStock: Number(item.currentStock),
    minStock: Number(item.minStock),
    isLowStock: Number(item.currentStock) <= Number(item.minStock),
  }));
}

export async function createRawMaterial(
  tenantId: string,
  data: {
    name: string;
    unit?: Unit;
    currentStock?: number;
    minStock?: number;
    category?: string;
  }
) {
  const name = data.name?.trim();
  if (!name) {
    throw new Error('Nama bahan baku wajib diisi.');
  }

  const material = await prisma.rawMaterial.create({
    data: {
      tenantId,
      name,
      unit: data.unit || Unit.GRAM,
      currentStock: Number(data.currentStock) || 0,
      minStock: Number(data.minStock) || 0,
      category: data.category || 'Lainnya',
    },
  });

  return {
    ...material,
    currentStock: Number(material.currentStock),
    minStock: Number(material.minStock),
    isLowStock: Number(material.currentStock) <= Number(material.minStock),
  };
}

export async function adjustStock(
  tenantId: string,
  data: {
    rawMaterialId: string;
    qty: number;
    type: 'IN' | 'OUT';
    referenceType: 'POS_DEDUCTION' | 'OPNAME_ADJUSTMENT' | 'WASTE' | 'EXPIRED' | 'INITIAL';
    reason?: string;
  }
) {
  return await prisma.$transaction(async (tx) => {
    const rawMaterial = await tx.rawMaterial.findFirst({
      where: { id: data.rawMaterialId, tenantId },
    });

    if (!rawMaterial) {
      throw new Error('Bahan baku tidak ditemukan.');
    }

    const currentStockNum = Number(rawMaterial.currentStock);
    const newStock =
      data.type === 'IN' ? currentStockNum + data.qty : currentStockNum - data.qty;

    if (newStock < 0) {
      throw new Error(
        `Stok ${rawMaterial.name} tidak mencukupi (Sisa: ${currentStockNum} ${rawMaterial.unit}).`
      );
    }

    const updated = await tx.rawMaterial.update({
      where: { id: rawMaterial.id },
      data: { currentStock: newStock },
    });

    const log = await tx.inventoryLog.create({
      data: {
        tenantId,
        rawMaterialId: rawMaterial.id,
        type: data.type,
        qty: data.qty,
        referenceType: data.referenceType,
        reason: data.reason || null,
      },
    });

    return { updated, log };
  });
}
