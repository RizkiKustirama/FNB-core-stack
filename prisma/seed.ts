import { PrismaClient, Role, TenantStatus, Unit } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding multi-tenant initial data for local PostgreSQL...');

  // 1. Create Super Admin (Platform Level)
  const superAdminPassword = await bcrypt.hash('superadmin123', 10);
  const superAdmin = await prisma.user.upsert({
    where: { email: 'superadmin@fnbpos.com' },
    update: {
      isSuperAdmin: true,
      role: Role.ADMIN,
    },
    create: {
      name: 'Platform Super Admin',
      email: 'superadmin@fnbpos.com',
      passwordHash: superAdminPassword,
      role: Role.ADMIN,
      isSuperAdmin: true,
    },
  });

  // 2. Create Demo Tenant
  const demoTenant = await prisma.tenant.upsert({
    where: { slug: 'demo-resto' },
    update: {},
    create: {
      slug: 'demo-resto',
      name: 'Demo Resto F&B',
      tagline: 'Cita Rasa Nusantara',
      address: 'Jl. Merdeka No. 10, Surabaya, Jawa Timur',
      phone: '+62 812-0000-1234',
      footerMessage: 'Terima kasih atas kunjungan Anda!',
      footerSubMessage: 'Simpan nota ini sebagai bukti pembayaran.',
      socialMedia: '@demoresto.fnb',
      paperWidth: 32,
      timezone: 'Asia/Jakarta',
      status: TenantStatus.ACTIVE,
    },
  });

  // 3. Create Tenant Users (Primary Admin & Cashier)
  const adminPassword = await bcrypt.hash('admin123', 10);
  const cashierPassword = await bcrypt.hash('kasir123', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@fnb.com' },
    update: {},
    create: {
      name: 'Admin Owner',
      email: 'admin@fnb.com',
      passwordHash: adminPassword,
      role: Role.ADMIN,
      isSuperAdmin: false,
    },
  });

  const cashier = await prisma.user.upsert({
    where: { email: 'kasir@fnb.com' },
    update: {},
    create: {
      name: 'Budi Kasir',
      email: 'kasir@fnb.com',
      passwordHash: cashierPassword,
      role: Role.CASHIER,
      isSuperAdmin: false,
    },
  });

  // Link Admin & Cashier to Demo Tenant via TenantMember
  await prisma.tenantMember.upsert({
    where: {
      tenantId_userId: {
        tenantId: demoTenant.id,
        userId: admin.id,
      },
    },
    update: {
      role: Role.ADMIN,
      isPrimaryAdmin: true,
      isActive: true,
    },
    create: {
      tenantId: demoTenant.id,
      userId: admin.id,
      role: Role.ADMIN,
      isPrimaryAdmin: true,
      isActive: true,
    },
  });

  await prisma.tenantMember.upsert({
    where: {
      tenantId_userId: {
        tenantId: demoTenant.id,
        userId: cashier.id,
      },
    },
    update: {
      role: Role.CASHIER,
      isPrimaryAdmin: false,
      isActive: true,
    },
    create: {
      tenantId: demoTenant.id,
      userId: cashier.id,
      role: Role.CASHIER,
      isPrimaryAdmin: false,
      isActive: true,
    },
  });

  console.log(
    `Seeded users: ${superAdmin.email} (SUPERADMIN), ${admin.email} (PRIMARY ADMIN), ${cashier.email} (CASHIER)`
  );

  // 4. Create Categories for Demo Tenant
  const catMakanan = await prisma.category.upsert({
    where: { name: 'Makanan' },
    update: { tenantId: demoTenant.id },
    create: { name: 'Makanan', tenantId: demoTenant.id },
  });

  const catMinuman = await prisma.category.upsert({
    where: { name: 'Minuman' },
    update: { tenantId: demoTenant.id },
    create: { name: 'Minuman', tenantId: demoTenant.id },
  });

  // Check if Demo Tenant already has products to avoid duplicate rows on re-seed
  const existingProducts = await prisma.product.count({
    where: { tenantId: demoTenant.id },
  });

  if (existingProducts === 0) {
    // 5. Create Raw Materials (Bahan Baku)
    const miMentah = await prisma.rawMaterial.create({
      data: {
        tenantId: demoTenant.id,
        name: 'Mi Mentah',
        unit: Unit.PCS,
        currentStock: 100,
        minStock: 20,
        category: 'Bahan Utama',
      },
    });

    const ayamTabur = await prisma.rawMaterial.create({
      data: {
        tenantId: demoTenant.id,
        name: 'Ayam Tabur',
        unit: Unit.GRAM,
        currentStock: 2000,
        minStock: 500,
        category: 'Bahan Utama',
      },
    });

    const pangsit = await prisma.rawMaterial.create({
      data: {
        tenantId: demoTenant.id,
        name: 'Pangsit Goreng',
        unit: Unit.PCS,
        currentStock: 200,
        minStock: 40,
        category: 'Pelengkap',
      },
    });

    const paperBowl = await prisma.rawMaterial.create({
      data: {
        tenantId: demoTenant.id,
        name: 'Paper Bowl 650ml',
        unit: Unit.PCS,
        currentStock: 150,
        minStock: 30,
        category: 'Kemasan',
      },
    });

    const kopiEspresso = await prisma.rawMaterial.create({
      data: {
        tenantId: demoTenant.id,
        name: 'Espresso Blend Coffee',
        unit: Unit.GRAM,
        currentStock: 1000,
        minStock: 200,
        category: 'Bumbu & Bahan',
      },
    });

    const susuUht = await prisma.rawMaterial.create({
      data: {
        tenantId: demoTenant.id,
        name: 'Susu UHT Fresh',
        unit: Unit.ML,
        currentStock: 5000,
        minStock: 1000,
        category: 'Bumbu & Bahan',
      },
    });

    console.log('Created Raw Materials for Demo Tenant');

    // 6. Create Products
    const cwieMie = await prisma.product.create({
      data: {
        tenantId: demoTenant.id,
        name: 'Cwie Mie Original',
        price: 18000,
        categoryId: catMakanan.id,
        isActive: true,
      },
    });

    const esKopiSusu = await prisma.product.create({
      data: {
        tenantId: demoTenant.id,
        name: 'Es Kopi Susu Aren',
        price: 15000,
        categoryId: catMinuman.id,
        isActive: true,
      },
    });

    console.log('Created Products for Demo Tenant');

    // 7. Create Bill of Materials (Recipes)
    await prisma.recipeItem.createMany({
      data: [
        { tenantId: demoTenant.id, productId: cwieMie.id, rawMaterialId: miMentah.id, quantityNeeded: 1 },
        { tenantId: demoTenant.id, productId: cwieMie.id, rawMaterialId: ayamTabur.id, quantityNeeded: 50 },
        { tenantId: demoTenant.id, productId: cwieMie.id, rawMaterialId: pangsit.id, quantityNeeded: 2 },
        { tenantId: demoTenant.id, productId: cwieMie.id, rawMaterialId: paperBowl.id, quantityNeeded: 1 },
      ],
    });

    await prisma.recipeItem.createMany({
      data: [
        { tenantId: demoTenant.id, productId: esKopiSusu.id, rawMaterialId: kopiEspresso.id, quantityNeeded: 18 },
        { tenantId: demoTenant.id, productId: esKopiSusu.id, rawMaterialId: susuUht.id, quantityNeeded: 120 },
      ],
    });

    console.log('Created BoM Recipes for Demo Tenant');
  } else {
    console.log(`Demo Tenant already has ${existingProducts} products, skipping product/recipe seed.`);
  }

  console.log('Multi-tenant seeding finished successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
