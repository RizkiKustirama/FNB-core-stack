import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';

export async function middleware(req: NextRequest) {
  const secret =
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    (process.env.NODE_ENV === 'production' ? '' : 'fnb-pos-dev-secret-key');

  // Multi-cookie resolution for NextAuth v5 (HTTPS Vercel vs HTTP Localhost)
  const token =
    (await getToken({ req, secret, cookieName: '__Secure-authjs.session-token' })) ||
    (await getToken({ req, secret, cookieName: 'authjs.session-token' })) ||
    (await getToken({ req, secret, cookieName: '__Secure-next-auth.session-token' })) ||
    (await getToken({ req, secret, cookieName: 'next-auth.session-token' })) ||
    (await getToken({ req, secret }));

  const tokenData = token as {
    role?: string;
    isSuperAdmin?: boolean;
    activeTenantId?: string | null;
  } | null;
  const isLoggedIn = !!tokenData;
  const userRole = tokenData?.role;
  const isSuperAdmin = Boolean(tokenData?.isSuperAdmin);
  const activeTenantId = tokenData?.activeTenantId;
  const { pathname } = req.nextUrl;

  const isApiPath = pathname.startsWith('/api/v1');
  const isPosPath = pathname.startsWith('/pos');
  const isDashboardPath = pathname.startsWith('/dashboard');
  const isSuperAdminPath = pathname.startsWith('/superadmin');
  const isAuthPage = pathname.startsWith('/login');

  // Protect API v1 endpoints at edge level
  if (isApiPath) {
    if (!isLoggedIn) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 401 }
      );
    }
    return NextResponse.next();
  }

  // Redirect already logged-in users away from /login
  if (isAuthPage && isLoggedIn) {
    if (isSuperAdmin && !activeTenantId) {
      return NextResponse.redirect(new URL('/superadmin', req.url));
    }
    if (isSuperAdmin) {
      return NextResponse.redirect(new URL('/superadmin', req.url));
    }
    if (userRole === 'ADMIN') {
      return NextResponse.redirect(new URL('/dashboard', req.url));
    }
    return NextResponse.redirect(new URL('/pos', req.url));
  }

  // Protect /superadmin
  if (isSuperAdminPath) {
    if (!isLoggedIn) {
      const loginUrl = new URL('/login', req.url);
      loginUrl.searchParams.set('callbackUrl', pathname);
      return NextResponse.redirect(loginUrl);
    }
    if (!isSuperAdmin) {
      return NextResponse.redirect(
        new URL(userRole === 'ADMIN' ? '/dashboard' : '/pos', req.url)
      );
    }
    return NextResponse.next();
  }

  // Protect /pos and /dashboard
  if (isPosPath || isDashboardPath) {
    if (!isLoggedIn) {
      const loginUrl = new URL('/login', req.url);
      loginUrl.searchParams.set('callbackUrl', pathname);
      return NextResponse.redirect(loginUrl);
    }

    // Super admin without tenant membership goes to /superadmin
    if (isSuperAdmin && !activeTenantId) {
      return NextResponse.redirect(new URL('/superadmin', req.url));
    }

    // RBAC Guard: Only ADMIN can access /dashboard
    if (isDashboardPath && userRole !== 'ADMIN') {
      return NextResponse.redirect(new URL('/pos', req.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*', '/pos/:path*', '/superadmin/:path*', '/login', '/api/v1/:path*'],
};
