import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { Role, TenantStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireSuperAdmin } from '@/lib/tenant-auth';

function toSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export async function GET() {
  try {
    const authRes = await requireSuperAdmin();
    if (!authRes.ok) return authRes.response;

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);

    const [tenants, monthlyOrderGroups] = await Promise.all([
      prisma.tenant.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          members: {
            include: {
              user: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                },
              },
            },
            orderBy: [{ isPrimaryAdmin: 'desc' }, { createdAt: 'asc' }],
          },
        },
      }),
      prisma.order.groupBy({
        by: ['tenantId'],
        where: {
          createdAt: { gte: startOfMonth },
          tenantId: { not: null },
        },
        _count: { id: true },
      }),
    ]);

    const orderCountMap = new Map<string, number>();
    for (const grp of monthlyOrderGroups) {
      if (grp.tenantId) {
        orderCountMap.set(grp.tenantId, grp._count.id);
      }
    }

    const formatted = tenants.map((t) => {
      const activeStaffCount = t.members.filter((m) => m.isActive).length;
      const primaryAdminMember =
        t.members.find((m) => m.isPrimaryAdmin) ||
        t.members.find((m) => m.role === Role.ADMIN) ||
        null;

      return {
        id: t.id,
        slug: t.slug,
        name: t.name,
        phone: t.phone,
        address: t.address,
        status: t.status,
        activeUntil: t.activeUntil,
        isExpired: Boolean(t.activeUntil && t.activeUntil.getTime() < now.getTime()),
        paperWidth: t.paperWidth,
        timezone: t.timezone,
        createdAt: t.createdAt,
        activeStaffCount,
        monthlyOrderCount: orderCountMap.get(t.id) || 0,
        primaryAdmin: primaryAdminMember
          ? {
              memberId: primaryAdminMember.id,
              userId: primaryAdminMember.user.id,
              name: primaryAdminMember.user.name,
              email: primaryAdminMember.user.email,
            }
          : null,
      };
    });

    return NextResponse.json({ success: true, data: formatted });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mengambil daftar resto.';
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const authRes = await requireSuperAdmin();
    if (!authRes.ok) return authRes.response;

    const body = await req.json();
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const slug = toSlug(typeof body.slug === 'string' && body.slug.trim() ? body.slug : name);
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const address = typeof body.address === 'string' ? body.address.trim() : '';
    const adminName = typeof body.adminName === 'string' ? body.adminName.trim() : '';
    const adminEmail =
      typeof body.adminEmail === 'string' ? body.adminEmail.trim().toLowerCase() : '';
    const adminPassword = typeof body.adminPassword === 'string' ? body.adminPassword : '';

    const status: TenantStatus =
      body.status === 'ACTIVE'
        ? TenantStatus.ACTIVE
        : body.status === 'SUSPENDED'
        ? TenantStatus.SUSPENDED
        : TenantStatus.TRIAL;

    if (!name || !slug) {
      return NextResponse.json(
        { success: false, message: 'Nama resto dan slug wajib diisi.' },
        { status: 400 }
      );
    }

    if (!adminName || !adminEmail || !adminPassword) {
      return NextResponse.json(
        { success: false, message: 'Nama, email, dan password Admin Utama wajib diisi.' },
        { status: 400 }
      );
    }

    if (adminPassword.length < 6) {
      return NextResponse.json(
        { success: false, message: 'Password Admin Utama minimal 6 karakter.' },
        { status: 400 }
      );
    }

    let activeUntil: Date | null = null;
    if (body.activeUntil) {
      const parsed = new Date(body.activeUntil);
      if (!isNaN(parsed.getTime())) {
        activeUntil = parsed;
      }
    } else if (body.activeDays && Number(body.activeDays) > 0) {
      activeUntil = new Date(Date.now() + Number(body.activeDays) * 24 * 60 * 60 * 1000);
    }

    const [existingTenant, existingUser] = await Promise.all([
      prisma.tenant.findUnique({ where: { slug }, select: { id: true } }),
      prisma.user.findUnique({ where: { email: adminEmail }, select: { id: true } }),
    ]);

    if (existingTenant) {
      return NextResponse.json(
        { success: false, message: `Slug "${slug}" sudah digunakan resto lain.` },
        { status: 400 }
      );
    }

    if (existingUser) {
      return NextResponse.json(
        { success: false, message: `Email "${adminEmail}" sudah terdaftar di sistem.` },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(adminPassword, 10);

    // Check if legacy global categories_name_key unique index still exists (Phase 1 Expand window)
    const legacyCategoryIndex = await prisma.$queryRaw<Array<{ indexname: string }>>`
      SELECT indexname FROM pg_indexes
      WHERE tablename = 'categories' AND indexname = 'categories_name_key'
    `;
    const hasGlobalCategoryUnique = legacyCategoryIndex.length > 0;

    const result = await prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: {
          slug,
          name,
          phone,
          address,
          status,
          activeUntil,
          paperWidth: 32,
          timezone: 'Asia/Jakarta',
        },
      });

      const adminUser = await tx.user.create({
        data: {
          name: adminName,
          email: adminEmail,
          passwordHash,
          role: Role.ADMIN,
          isSuperAdmin: false,
        },
      });

      await tx.tenantMember.create({
        data: {
          tenantId: tenant.id,
          userId: adminUser.id,
          role: Role.ADMIN,
          isPrimaryAdmin: true,
          isActive: true,
        },
      });

      // Seed 2 default categories: Makanan & Minuman
      const defaultCategoryNames = ['Makanan', 'Minuman'];
      for (const catName of defaultCategoryNames) {
        let finalName = catName;
        if (hasGlobalCategoryUnique) {
          const taken = await tx.category.findFirst({
            where: { name: catName },
            select: { id: true },
          });
          if (taken) {
            finalName = `${catName} (${slug})`;
          }
        }
        await tx.category.create({
          data: {
            tenantId: tenant.id,
            name: finalName,
          },
        });
      }

      return {
        tenant,
        primaryAdmin: {
          id: adminUser.id,
          name: adminUser.name,
          email: adminUser.email,
        },
      };
    });

    return NextResponse.json(
      {
        success: true,
        data: result,
        message: `Resto "${name}" dan akun Admin Utama berhasil dibuat.`,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal membuat resto baru.';
    return NextResponse.json({ success: false, message }, { status: 400 });
  }
}
