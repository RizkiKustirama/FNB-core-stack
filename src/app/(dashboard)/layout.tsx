'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';
import {
  LayoutDashboard,
  Boxes,
  UtensilsCrossed,
  Receipt,
  TrendingUp,
  ShoppingBag,
  LogOut,
  Shield,
  Menu,
  X,
  Users,
  Settings,
} from 'lucide-react';

const navItems = [
  { href: '/dashboard', label: 'Ringkasan ERP', icon: LayoutDashboard },
  { href: '/dashboard/orders', label: 'Rekap & Riwayat Pesanan', icon: ShoppingBag },
  { href: '/dashboard/inventory', label: 'Bahan Baku & Stok', icon: Boxes },
  { href: '/dashboard/products', label: 'Katalog & Resep BoM', icon: UtensilsCrossed },
  { href: '/dashboard/cashflow', label: 'Arus Kas & Pengeluaran', icon: Receipt },
  { href: '/dashboard/reports', label: 'Laporan Laba Rugi', icon: TrendingUp },
  { href: '/dashboard/staff', label: 'Kelola Staff', icon: Users },
  { href: '/dashboard/settings', label: 'Pengaturan Toko', icon: Settings },
];

interface SidebarNavContentProps {
  pathname: string;
  tenantName: string;
  userName: string;
  userEmail: string;
  onCloseMobile: () => void;
}

function SidebarNavContent({
  pathname,
  tenantName,
  userName,
  userEmail,
  onCloseMobile,
}: SidebarNavContentProps) {
  return (
    <div className="flex flex-col h-full justify-between">
      <div className="overflow-y-auto">
        {/* Brand Logo Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-icon.png"
              alt="EZ Kasir"
              className="w-10 h-10 rounded-xl shadow-lg border border-blue-400/30 shrink-0 object-cover"
            />
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-white tracking-wide truncate" title={tenantName}>
                {tenantName}
              </h2>
              <span className="text-[10px] text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-full border border-blue-400/20 font-medium inline-block mt-0.5">
                Back-Office ERP
              </span>
            </div>
          </div>
          {/* Close button for mobile drawer */}
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-lg shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="p-3 space-y-1">
          <div className="px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
            Menu Utama
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onCloseMobile}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
                    : 'hover:bg-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom User Controls & POS Quick Action */}
      <div className="p-3 border-t border-slate-800 space-y-2 bg-slate-950/40 shrink-0">
        <Link
          href="/pos"
          onClick={onCloseMobile}
          className="w-full py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs rounded-xl shadow-md flex items-center justify-center gap-2 transition"
        >
          <ShoppingBag className="w-4 h-4" />
          <span>Buka Web POS (Kasir)</span>
        </Link>

        <div className="p-2.5 bg-slate-800/80 rounded-xl border border-slate-700/60 flex items-center justify-between">
          <div className="flex items-center gap-2 overflow-hidden">
            <div className="p-1.5 bg-slate-700 rounded-lg text-slate-300 shrink-0">
              <Shield className="w-3.5 h-3.5 text-blue-400" />
            </div>
            <div className="truncate text-xs">
              <div className="font-bold text-slate-200 truncate">{userName}</div>
              <div className="text-[10px] text-slate-400 truncate">{userEmail}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => signOut({ callbackUrl: '/login' })}
            className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-700 rounded-lg transition"
            title="Logout"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const sessionUser = session?.user as
    | { name?: string | null; email?: string | null; tenantName?: string | null }
    | undefined;
  const tenantName = sessionUser?.tenantName || 'EZ Kasir';
  const userName = sessionUser?.name || 'Admin';
  const userEmail = sessionUser?.email || '';

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-100 font-sans">
      {/* Mobile Top Header */}
      <header className="lg:hidden bg-slate-900 text-white px-4 py-3 flex items-center justify-between border-b border-slate-800 sticky top-0 z-30 shadow-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-slate-200 transition shrink-0"
            aria-label="Buka Menu Sidebar"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-icon.png"
              alt="EZ Kasir"
              className="w-7 h-7 rounded-lg border border-blue-400/30 shrink-0 object-cover"
            />
            <span className="text-xs font-bold text-white truncate">{tenantName}</span>
          </div>
        </div>

        <Link
          href="/pos"
          className="px-3 py-1.5 bg-emerald-600 text-white font-bold text-[11px] rounded-lg flex items-center gap-1.5 shrink-0"
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>Kasir</span>
        </Link>
      </header>

      {/* Mobile Overlay Backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-40 lg:hidden animate-in fade-in"
        />
      )}

      {/* Mobile Drawer Navigation */}
      <aside
        className={`fixed top-0 left-0 bottom-0 w-72 bg-slate-900 text-slate-300 z-50 transform transition-transform duration-300 ease-in-out lg:hidden shadow-2xl ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <SidebarNavContent
          pathname={pathname}
          tenantName={tenantName}
          userName={userName}
          userEmail={userEmail}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />
      </aside>

      {/* Desktop Sidebar Navigation */}
      <aside className="hidden lg:flex w-64 bg-slate-900 text-slate-300 flex-col shrink-0 shadow-xl border-r border-slate-800 sticky top-0 h-screen">
        <SidebarNavContent
          pathname={pathname}
          tenantName={tenantName}
          userName={userName}
          userEmail={userEmail}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        <div className="p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">{children}</div>
      </main>
    </div>
  );
}
