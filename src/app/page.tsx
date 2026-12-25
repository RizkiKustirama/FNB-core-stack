import { auth } from '@/auth';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function Home() {
  try {
    const session = await auth();

    if (!session?.user) {
      redirect('/login');
    }

    const user = session.user as {
      role?: string;
      isSuperAdmin?: boolean;
      activeTenantId?: string | null;
    };
    if (user.isSuperAdmin && !user.activeTenantId) {
      redirect('/superadmin');
    } else if (user.role === 'ADMIN') {
      redirect('/dashboard');
    } else {
      redirect('/pos');
    }
  } catch (err: unknown) {
    const e = err as { digest?: string };
    if (e?.digest?.startsWith('NEXT_REDIRECT') || e?.digest === 'DYNAMIC_SERVER_USAGE') {
      throw err;
    }
    console.error('Home Page Auth Error:', err);
    redirect('/login');
  }
}
