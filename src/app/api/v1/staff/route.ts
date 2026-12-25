import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { Role } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireTenantSession } from '@/lib/tenant-auth';

export async function GET() {
  try {
    const authRes = await requireTenantSession(['ADMIN']);
    if (!authRes.ok) return authRes.response;

    const members = await prisma.tenantMember.findMany({
      where: {
        tenantId: authRes.ctx.tenantId,
        user: {
          isSuperAdmin: false,
        },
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
      orderBy: [{ isPrimaryAdmin: 'desc' }, { createdAt: 'asc' }],
    });

    return NextResponse.json({
      success: true,
      data: members,
      currentUser: {
        userId: authRes.ctx.userId,
        isPrimaryAdmin: authRes.ctx.isPrimaryAdmin,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mengambil daftar staff.';
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const authRes = await requireTenantSession(['ADMIN']);
    if (!authRes.ok) return authRes.response;

    const body = await req.json();
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const role: Role = body.role === 'ADMIN' ? Role.ADMIN : Role.CASHIER;

    if (!name || !email || !password) {
      return NextResponse.json(
        { success: false, message: 'Nama, email, dan password wajib diisi.' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { success: false, message: 'Password minimal 6 karakter.' },
        { status: 400 }
      );
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true, isSuperAdmin: true },
    });

    if (existingUser) {
      return NextResponse.json(
        {
          success: false,
          message: 'Email sudah terdaftar di sistem. Silakan gunakan alamat email lain.',
        },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const createdMember = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name,
          email,
          passwordHash,
          role,
          isSuperAdmin: false,
        },
      });

      return await tx.tenantMember.create({
        data: {
          tenantId: authRes.ctx.tenantId,
          userId: user.id,
          role,
          isPrimaryAdmin: false,
          isActive: true,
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

    return NextResponse.json(
      {
        success: true,
        data: createdMember,
        message: `Staff "${name}" berhasil ditambahkan.`,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menambahkan staff.';
    return NextResponse.json({ success: false, message }, { status: 400 });
  }
}
