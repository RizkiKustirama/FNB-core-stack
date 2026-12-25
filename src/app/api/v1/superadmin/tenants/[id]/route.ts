import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { Role, TenantStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireSuperAdmin } from '@/lib/tenant-auth';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authRes = await requireSuperAdmin();
    if (!authRes.ok) return authRes.response;

    const { id } = await params;
    const body = await req.json();

    const tenant = await prisma.tenant.findUnique({
      where: { id },
      include: {
        members: {
          include: {
            user: {
              select: { id: true, name: true, email: true },
            },
          },
          orderBy: [{ isPrimaryAdmin: 'desc' }, { createdAt: 'asc' }],
        },
      },
    });

    if (!tenant) {
      return NextResponse.json(
        { success: false, message: 'Resto tidak ditemukan.' },
        { status: 404 }
      );
    }

    // Action 1: Reset Primary Admin Password
    if (typeof body.resetAdminPassword === 'string') {
      const newPassword = body.resetAdminPassword;
      if (newPassword.length < 6) {
        return NextResponse.json(
          { success: false, message: 'Password baru minimal 6 karakter.' },
          { status: 400 }
        );
      }

      const primaryAdmin =
        tenant.members.find((m) => m.isPrimaryAdmin) ||
        tenant.members.find((m) => m.role === Role.ADMIN);

      if (!primaryAdmin) {
        return NextResponse.json(
          { success: false, message: 'Admin Utama untuk resto ini tidak ditemukan.' },
          { status: 404 }
        );
      }

      const passwordHash = await bcrypt.hash(newPassword, 10);
      await prisma.user.update({
        where: { id: primaryAdmin.userId },
        data: { passwordHash },
      });

      return NextResponse.json({
        success: true,
        message: `Password Admin Utama (${primaryAdmin.user.email}) untuk "${tenant.name}" berhasil di-reset.`,
      });
    }

    // Action 2: Update status and/or activeUntil / extendDays
    const updateData: { status?: TenantStatus; activeUntil?: Date | null } = {};

    if (
      body.status === 'TRIAL' ||
      body.status === 'ACTIVE' ||
      body.status === 'SUSPENDED'
    ) {
      updateData.status = body.status;
    }

    if (typeof body.extendDays === 'number' && body.extendDays > 0) {
      const now = Date.now();
      const baseTime =
        tenant.activeUntil && tenant.activeUntil.getTime() > now
          ? tenant.activeUntil.getTime()
          : now;
      updateData.activeUntil = new Date(baseTime + body.extendDays * 24 * 60 * 60 * 1000);
      if (!updateData.status && tenant.status !== TenantStatus.ACTIVE) {
        updateData.status = TenantStatus.ACTIVE;
      }
    } else if (body.activeUntil !== undefined) {
      if (body.activeUntil === null || body.activeUntil === '') {
        updateData.activeUntil = null;
      } else {
        const parsed = new Date(body.activeUntil);
        if (isNaN(parsed.getTime())) {
          return NextResponse.json(
            { success: false, message: 'Format tanggal activeUntil tidak valid.' },
            { status: 400 }
          );
        }
        updateData.activeUntil = parsed;
      }
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { success: false, message: 'Tidak ada perubahan yang dikirim.' },
        { status: 400 }
      );
    }

    const updated = await prisma.tenant.update({
      where: { id: tenant.id },
      data: updateData,
    });

    return NextResponse.json({
      success: true,
      data: updated,
      message: `Status/masa aktif resto "${updated.name}" berhasil diperbarui.`,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memperbarui data resto.';
    return NextResponse.json({ success: false, message }, { status: 400 });
  }
}
