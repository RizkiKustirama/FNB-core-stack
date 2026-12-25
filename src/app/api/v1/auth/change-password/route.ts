import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

export async function PUT(req: Request) {
  try {
    const session = await auth();
    const userId = (session?.user as { id?: string } | undefined)?.id;

    if (!userId) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized. Silakan login terlebih dahulu.' },
        { status: 401 }
      );
    }

    const body = await req.json();
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        { success: false, message: 'Password saat ini dan password baru wajib diisi.' },
        { status: 400 }
      );
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        { success: false, message: 'Password baru minimal 6 karakter.' },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        passwordHash: true,
        isSuperAdmin: true,
        memberships: {
          where: { isActive: true },
          include: {
            tenant: {
              select: { status: true, activeUntil: true },
            },
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json(
        { success: false, message: 'Akun pengguna tidak ditemukan.' },
        { status: 404 }
      );
    }

    if (!user.isSuperAdmin) {
      const hasValidTenant = user.memberships.some((m) => {
        if (m.tenant.status === 'SUSPENDED') return false;
        if (m.tenant.activeUntil && new Date(m.tenant.activeUntil).getTime() < Date.now()) {
          return false;
        }
        return true;
      });

      if (!hasValidTenant) {
        return NextResponse.json(
          {
            success: false,
            message: 'Akses akun atau resto Anda sedang tidak aktif.',
          },
          { status: 403 }
        );
      }
    }

    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      return NextResponse.json(
        { success: false, message: 'Password saat ini tidak sesuai.' },
        { status: 400 }
      );
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: newHash },
    });

    return NextResponse.json({
      success: true,
      message: 'Password berhasil diperbarui.',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memperbarui password.';
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
