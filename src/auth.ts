import NextAuth from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';

// Ensure AUTH_SECRET is always present in process.env for NextAuth v5 core
const resolvedSecret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
if (!resolvedSecret) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('AUTH_SECRET atau NEXTAUTH_SECRET wajib diset pada environment production.');
  }
  process.env.AUTH_SECRET = 'fnb-pos-dev-secret-key';
} else if (!process.env.AUTH_SECRET) {
  process.env.AUTH_SECRET = resolvedSecret;
}

const secretKey = process.env.AUTH_SECRET;

export const { handlers, signIn, signOut, auth } = NextAuth({
  basePath: '/api/auth',
  trustHost: true,
  secret: secretKey,
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error('Email dan Password wajib diisi.');
        }

        const email = (credentials.email as string).trim().toLowerCase();
        const password = credentials.password as string;

        const user = await prisma.user.findUnique({
          where: { email },
          include: {
            memberships: {
              where: { isActive: true },
              include: { tenant: true },
              orderBy: { createdAt: 'asc' },
            },
          },
        });

        if (!user) {
          throw new Error('User dengan email tersebut tidak ditemukan.');
        }

        const isValid = await bcrypt.compare(password, user.passwordHash);
        if (!isValid) {
          throw new Error('Password yang dimasukkan salah.');
        }

        const activeMembership = user.memberships[0] || null;

        if (!user.isSuperAdmin) {
          if (!activeMembership) {
            throw new Error('Akun Anda belum terhubung ke resto aktif atau telah dinonaktifkan.');
          }

          if (activeMembership.tenant.status === 'SUSPENDED') {
            throw new Error(
              'Akun resto sedang dinonaktifkan (Suspended). Silakan hubungi administrator.'
            );
          }

          if (
            activeMembership.tenant.activeUntil &&
            new Date(activeMembership.tenant.activeUntil).getTime() < Date.now()
          ) {
            throw new Error(
              'Masa aktif langganan resto telah berakhir. Silakan hubungi administrator untuk perpanjangan.'
            );
          }
        }

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: activeMembership ? activeMembership.role : user.role,
          activeTenantId: activeMembership ? activeMembership.tenantId : null,
          tenantSlug: activeMembership ? activeMembership.tenant.slug : null,
          tenantName: activeMembership ? activeMembership.tenant.name : null,
          isPrimaryAdmin: activeMembership ? activeMembership.isPrimaryAdmin : false,
          isSuperAdmin: user.isSuperAdmin,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        const u = user as {
          id?: string;
          role?: string;
          activeTenantId?: string | null;
          tenantSlug?: string | null;
          tenantName?: string | null;
          isPrimaryAdmin?: boolean;
          isSuperAdmin?: boolean;
        };
        token.id = user.id;
        token.role = u.role || 'CASHIER';
        token.activeTenantId = u.activeTenantId ?? null;
        token.tenantSlug = u.tenantSlug ?? null;
        token.tenantName = u.tenantName ?? null;
        token.isPrimaryAdmin = Boolean(u.isPrimaryAdmin);
        token.isSuperAdmin = Boolean(u.isSuperAdmin);
      } else if (token.id && !token.activeTenantId && !token.isSuperAdmin) {
        // Lazy Hydration: Mitigasi JWT lama kasir yang sedang login saat cutover multi-tenant
        const membership = await prisma.tenantMember.findFirst({
          where: { userId: token.id as string, isActive: true },
          include: { tenant: true },
          orderBy: { createdAt: 'asc' },
        });

        if (membership) {
          token.activeTenantId = membership.tenantId;
          token.tenantSlug = membership.tenant.slug;
          token.tenantName = membership.tenant.name;
          token.role = membership.role;
          token.isPrimaryAdmin = membership.isPrimaryAdmin;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session && session.user && token) {
        const sessionUser = session.user as unknown as Record<string, unknown>;
        sessionUser.id = (token.id as string) || (token.sub as string);
        sessionUser.role = (token.role as string) || 'CASHIER';
        sessionUser.activeTenantId = (token.activeTenantId as string | null) ?? null;
        sessionUser.tenantSlug = (token.tenantSlug as string | null) ?? null;
        sessionUser.tenantName = (token.tenantName as string | null) ?? null;
        sessionUser.isPrimaryAdmin = Boolean(token.isPrimaryAdmin);
        sessionUser.isSuperAdmin = Boolean(token.isSuperAdmin);
      }
      return session;
    },
  },
  pages: {
    signIn: '/login',
    error: '/login',
  },
  session: {
    strategy: 'jwt',
  },
});
