import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { Role } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireTenantSession } from '@/lib/tenant-auth';

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authRes = await requireTenantSession(['ADMIN']);
    if (!authRes.ok) return authRes.response;

    const { id } = await params;
    const body = await req.json();

    const target = await prisma.tenantMember.findFirst({
      where: {
        id,
        tenantId: authRes.ctx.tenantId,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            isSuperAdmin: true,
          },
        },
      },
    });

    if (!target) {
      return NextResponse.json(
        { success: false, message: 'Data staff tidak ditemukan.' },
        { status: 404 }
      );
    }

    // Rule 1: Never allow touching Super Admin from tenant endpoint
    if (target.user.isSuperAdmin) {
      return NextResponse.json(
        { success: false, message: 'Akun Super Admin tidak dapat diubah dari panel resto.' },
        { status: 403 }
      );
    }

    // Rule 2: Primary Admin protection — non-primary admins cannot modify/reset/deactivate primary admin
    if (target.isPrimaryAdmin && !authRes.ctx.isPrimaryAdmin) {
      return NextResponse.json(
        {
          success: false,
          message: 'Akses ditolak. Admin Utama tidak dapat diubah atau di-reset oleh Admin lain.',
        },
        { status: 403 }
      );
    }

    // Rule 3: Prevent self-deactivation or self-demotion
    const isSelf = target.userId === authRes.ctx.userId;
    if (isSelf) {
      if (body.isActive === false) {
        return NextResponse.json(
          { success: false, message: 'Anda tidak dapat menonaktifkan akun Anda sendiri.' },
          { status: 403 }
        );
      }
      if (body.role && body.role !== 'ADMIN') {
        return NextResponse.json(
          { success: false, message: 'Anda tidak dapat menurunkan role akun Anda sendiri.' },
          { status: 403 }
        );
      }
    }

    // Primary Admin can never be deactivated or demoted
    if (target.isPrimaryAdmin) {
      if (body.isActive === false) {
        return NextResponse.json(
          { success: false, message: 'Akun Admin Utama tidak dapat dinonaktifkan.' },
          { status: 403 }
        );
      }
      if (body.role && body.role !== 'ADMIN') {
        return NextResponse.json(
          { success: false, message: 'Role Admin Utama tidak dapat diubah menjadi Kasir.' },
          { status: 403 }
        );
      }
    }

    const newRole: Role | undefined =
      body.role === 'ADMIN' ? Role.ADMIN : body.role === 'CASHIER' ? Role.CASHIER : undefined;
    const newIsActive = typeof body.isActive === 'boolean' ? body.isActive : undefined;
    const newName = typeof body.name === 'string' && body.name.trim() ? body.name.trim() : undefined;
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : undefined;

    if (newPassword !== undefined && newPassword.length < 6) {
      return NextResponse.json(
        { success: false, message: 'Password baru minimal 6 karakter.' },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const userUpdateData: { name?: string; role?: Role; passwordHash?: string } = {};
      if (newName) userUpdateData.name = newName;
      if (newRole) userUpdateData.role = newRole;
      if (newPassword) {
        userUpdateData.passwordHash = await bcrypt.hash(newPassword, 10);
      }

      if (Object.keys(userUpdateData).length > 0) {
        await tx.user.update({
          where: { id: target.userId },
          data: userUpdateData,
        });
      }

      return await tx.tenantMember.update({
        where: { id: target.id },
        data: {
          ...(newRole ? { role: newRole } : {}),
          ...(newIsActive !== undefined ? { isActive: newIsActive } : {}),
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              createdAt: true,
            },
          },
        },
      });
    });

    return NextResponse.json({
      success: true,
      data: updated,
      message: newPassword
        ? `Password staff "${updated.user.name}" berhasil di-reset.`
        : `Data staff "${updated.user.name}" berhasil diperbarui.`,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memperbarui data staff.';
    return NextResponse.json({ success: false, message }, { status: 400 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authRes = await requireTenantSession(['ADMIN']);
    if (!authRes.ok) return authRes.response;

    const { id } = await params;

    const target = await prisma.tenantMember.findFirst({
      where: {
        id,
        tenantId: authRes.ctx.tenantId,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            isSuperAdmin: true,
          },
        },
      },
    });

    if (!target) {
      return NextResponse.json(
        { success: false, message: 'Data staff tidak ditemukan.' },
        { status: 404 }
      );
    }

    if (target.user.isSuperAdmin) {
      return NextResponse.json(
        { success: false, message: 'Akun Super Admin tidak dapat dinonaktifkan dari panel resto.' },
        { status: 403 }
      );
    }

    if (target.isPrimaryAdmin) {
      return NextResponse.json(
        { success: false, message: 'Akun Admin Utama tidak dapat dinonaktifkan atau dihapus.' },
        { status: 403 }
      );
    }

    if (target.userId === authRes.ctx.userId) {
      return NextResponse.json(
        { success: false, message: 'Anda tidak dapat menonaktifkan akun Anda sendiri.' },
        { status: 403 }
      );
    }

    await prisma.tenantMember.update({
      where: { id: target.id },
      data: { isActive: false },
    });

    return NextResponse.json({
      success: true,
      message: `Akses staff "${target.user.name}" telah dinonaktifkan.`,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menonaktifkan staff.';
    return NextResponse.json({ success: false, message }, { status: 400 });
  }
}
