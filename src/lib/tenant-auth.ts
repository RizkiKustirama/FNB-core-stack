import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

export type TenantRole = 'ADMIN' | 'CASHIER';

export type TenantContext = {
  tenantId: string;
  userId: string;
  role: TenantRole;
  isPrimaryAdmin: boolean;
  isSuperAdmin: boolean;
};

export type TenantSessionResult =
  | { ok: true; ctx: TenantContext }
  | { ok: false; response: NextResponse };

export type SuperAdminSessionResult =
  | { ok: true; ctx: { userId: string; isSuperAdmin: true } }
  | { ok: false; response: NextResponse };

type SessionUserFields = {
  id?: string;
  role?: string;
  activeTenantId?: string | null;
  isPrimaryAdmin?: boolean;
  isSuperAdmin?: boolean;
};

export async function requireTenantSession(
  allowedRoles?: Array<TenantRole>
): Promise<TenantSessionResult> {
  const session = await auth();
  const user = session?.user as SessionUserFields | undefined;

  if (!user?.id) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: 'Unauthorized. Silakan login terlebih dahulu.' },
        { status: 401 }
      ),
    };
  }

  const activeTenantId = user.activeTenantId as string | null | undefined;
  const isSuperAdmin = Boolean(user.isSuperAdmin);

  if (!activeTenantId) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: 'Forbidden. Akun tidak memiliki resto aktif.' },
        { status: 403 }
      ),
    };
  }

  const [tenant, membership] = await Promise.all([
    prisma.tenant.findUnique({
      where: { id: activeTenantId },
      select: { id: true, status: true, activeUntil: true },
    }),
    prisma.tenantMember.findUnique({
      where: {
        tenantId_userId: {
          tenantId: activeTenantId,
          userId: user.id as string,
        },
      },
      select: { role: true, isPrimaryAdmin: true, isActive: true },
    }),
  ]);

  if (!tenant) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: 'Forbidden. Resto tidak ditemukan.' },
        { status: 403 }
      ),
    };
  }

  if (tenant.status === 'SUSPENDED') {
    return {
      ok: false,
      response: NextResponse.json(
        {
          success: false,
          message: 'Akun resto sedang dinonaktifkan (Suspended). Hubungi administrator.',
        },
        { status: 403 }
      ),
    };
  }

  if (tenant.activeUntil && new Date(tenant.activeUntil).getTime() < Date.now()) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          success: false,
          message: 'Masa aktif langganan resto telah berakhir. Hubungi administrator.',
        },
        { status: 403 }
      ),
    };
  }

  if (!isSuperAdmin && (!membership || !membership.isActive)) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: 'Forbidden. Akses ke resto ini telah dinonaktifkan.' },
        { status: 403 }
      ),
    };
  }

  const effectiveRole: TenantRole =
    membership?.role || (user.role === 'ADMIN' ? 'ADMIN' : 'CASHIER');
  const effectiveIsPrimaryAdmin = membership
    ? membership.isPrimaryAdmin
    : Boolean(user.isPrimaryAdmin);

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(effectiveRole)) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: 'Forbidden. Anda tidak memiliki izin untuk aksi ini.' },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true,
    ctx: {
      tenantId: activeTenantId,
      userId: user.id as string,
      role: effectiveRole,
      isPrimaryAdmin: effectiveIsPrimaryAdmin,
      isSuperAdmin,
    },
  };
}

export async function requireSuperAdmin(): Promise<SuperAdminSessionResult> {
  const session = await auth();
  const user = session?.user as SessionUserFields | undefined;

  if (!user?.id) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: 'Unauthorized. Silakan login terlebih dahulu.' },
        { status: 401 }
      ),
    };
  }

  if (!user.isSuperAdmin) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: 'Forbidden. Akses khusus Super Admin.' },
        { status: 403 }
      ),
    };
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id as string },
    select: { isSuperAdmin: true },
  });

  if (!dbUser?.isSuperAdmin) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: 'Forbidden. Akses khusus Super Admin.' },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true,
    ctx: {
      userId: user.id as string,
      isSuperAdmin: true,
    },
  };
}
