import { prisma } from '@/lib/prisma';

export async function getProducts(
  tenantId: string,
  categoryId?: string,
  activeOnly: boolean = false
) {
  const products = await prisma.product.findMany({
    where: {
      tenantId,
      ...(categoryId ? { categoryId } : {}),
      ...(activeOnly ? { isActive: true } : {}),
    },
    include: {
      category: true,
      levels: {
        orderBy: { level: 'asc' },
      },
      recipes: {
        include: {
          rawMaterial: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return products.map((prod) => ({
    ...prod,
    price: Number(prod.price),
    levels: (prod.levels || []).map((l) => ({
      ...l,
      price: Number(l.price),
    })),
    recipes: prod.recipes.map((r) => ({
      ...r,
      quantityNeeded: Number(r.quantityNeeded),
      rawMaterial: {
        ...r.rawMaterial,
        currentStock: Number(r.rawMaterial.currentStock),
        minStock: Number(r.rawMaterial.minStock),
      },
    })),
  }));
}

export async function getCategories(tenantId: string) {
  return await prisma.category.findMany({
    where: { tenantId },
    orderBy: { name: 'asc' },
  });
}

export async function createCategory(tenantId: string, name: string) {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error('Nama kategori wajib diisi.');
  }

  const existing = await prisma.category.findFirst({
    where: {
      tenantId,
      name: { equals: trimmed, mode: 'insensitive' },
    },
  });

  if (existing) {
    throw new Error(`Kategori "${trimmed}" sudah ada.`);
  }

  return await prisma.category.create({
    data: {
      tenantId,
      name: trimmed,
    },
  });
}

export interface RecipeInput {
  rawMaterialId: string;
  quantityNeeded: number;
}

export interface ProductLevelInput {
  id?: string;
  level: number;
  name: string;
  price: number;
}

export interface CreateProductInput {
  name: string;
  price: number;
  categoryId: string;
  imageUrl?: string | null;
  isActive?: boolean;
  hasLevels?: boolean;
  levels?: ProductLevelInput[];
  recipes?: RecipeInput[];
}

async function verifyCategoryAndMaterials(
  tenantId: string,
  categoryId: string,
  recipes: RecipeInput[]
) {
  const category = await prisma.category.findFirst({
    where: { id: categoryId, tenantId },
    select: { id: true },
  });

  if (!category) {
    throw new Error('Kategori tidak ditemukan pada resto ini.');
  }

  if (recipes.length > 0) {
    const uniqueRawMaterialIds = Array.from(new Set(recipes.map((r) => r.rawMaterialId)));
    const validCount = await prisma.rawMaterial.count({
      where: {
        id: { in: uniqueRawMaterialIds },
        tenantId,
      },
    });

    if (validCount !== uniqueRawMaterialIds.length) {
      throw new Error('Terdapat bahan baku resep yang tidak ditemukan pada resto ini.');
    }
  }
}

export async function createProduct(tenantId: string, input: CreateProductInput) {
  const {
    name,
    price,
    categoryId,
    imageUrl,
    isActive = true,
    hasLevels = false,
    levels = [],
    recipes = [],
  } = input;

  await verifyCategoryAndMaterials(tenantId, categoryId, recipes);

  return await prisma.product.create({
    data: {
      tenantId,
      name,
      price,
      categoryId,
      imageUrl: imageUrl || null,
      isActive,
      hasLevels: Boolean(hasLevels),
      levels:
        hasLevels && levels.length > 0
          ? {
              create: levels.map((lvl) => ({
                tenantId,
                level: Number(lvl.level),
                name: lvl.name,
                price: Number(lvl.price),
                sortOrder: Number(lvl.level),
              })),
            }
          : undefined,
      recipes: {
        create: recipes.map((r) => ({
          tenantId,
          rawMaterialId: r.rawMaterialId,
          quantityNeeded: r.quantityNeeded,
        })),
      },
    },
    include: {
      category: true,
      levels: {
        orderBy: { level: 'asc' },
      },
      recipes: {
        include: {
          rawMaterial: true,
        },
      },
    },
  });
}

export async function updateProduct(tenantId: string, id: string, input: CreateProductInput) {
  const {
    name,
    price,
    categoryId,
    imageUrl,
    isActive,
    hasLevels = false,
    levels = [],
    recipes = [],
  } = input;

  const existing = await prisma.product.findFirst({
    where: { id, tenantId },
    select: { id: true },
  });

  if (!existing) {
    const err = new Error('Menu tidak ditemukan.') as Error & { statusCode?: number };
    err.statusCode = 404;
    throw err;
  }

  await verifyCategoryAndMaterials(tenantId, categoryId, recipes);

  // Use transaction to update product details, levels, and recipe items atomically
  return await prisma.$transaction(async (tx) => {
    await tx.recipeItem.deleteMany({
      where: { productId: id, tenantId },
    });
    await tx.productLevel.deleteMany({
      where: { productId: id, tenantId },
    });

    const updated = await tx.product.update({
      where: { id },
      data: {
        name,
        price,
        categoryId,
        imageUrl: imageUrl !== undefined ? imageUrl : undefined,
        isActive: isActive !== undefined ? isActive : true,
        hasLevels: Boolean(hasLevels),
        levels:
          hasLevels && levels.length > 0
            ? {
                create: levels.map((lvl) => ({
                  tenantId,
                  level: Number(lvl.level),
                  name: lvl.name,
                  price: Number(lvl.price),
                  sortOrder: Number(lvl.level),
                })),
              }
            : undefined,
        recipes: {
          create: recipes.map((r) => ({
            tenantId,
            rawMaterialId: r.rawMaterialId,
            quantityNeeded: r.quantityNeeded,
          })),
        },
      },
      include: {
        category: true,
        levels: {
          orderBy: { level: 'asc' },
        },
        recipes: {
          include: {
            rawMaterial: true,
          },
        },
      },
    });

    return updated;
  });
}

export async function deleteProduct(tenantId: string, id: string) {
  const existing = await prisma.product.findFirst({
    where: { id, tenantId },
    select: { id: true },
  });

  if (!existing) {
    const err = new Error('Menu tidak ditemukan.') as Error & { statusCode?: number };
    err.statusCode = 404;
    throw err;
  }

  const orderItemCount = await prisma.orderItem.count({
    where: { productId: id, tenantId },
  });

  if (orderItemCount > 0) {
    // Product has sales history: deactivate to preserve financial & sales logs
    await prisma.product.update({
      where: { id },
      data: { isActive: false },
    });
    return {
      softDeleted: true,
      message:
        'Menu ini pernah ditransaksikan, sehingga statusnya diubah menjadi Non-Aktif agar riwayat penjualan tetap terjaga.',
    };
  }

  // Safe to hard delete if no sales history exists
  await prisma.product.delete({
    where: { id },
  });
  return {
    softDeleted: false,
    message: 'Berhasil menghapus menu.',
  };
}
