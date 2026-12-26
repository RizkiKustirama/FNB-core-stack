'use client';

import React, { useEffect, useState } from 'react';
import { useSession, signOut } from 'next-auth/react';
import Link from 'next/link';
import {
  LogOut,
  LayoutDashboard,
  Clock,
  User,
  ShieldCheck,
  Receipt,
  Printer,
  ChevronDown,
  RefreshCw,
  Loader2,
} from 'lucide-react';
import {
  subscribePrinterState,
  connectBluetoothPrinter,
  reconnectKnownPrinter,
  disconnectBluetoothPrinter,
  testPrintBluetooth,
  ThermalPrinterState,
} from '@/lib/bluetooth-printer';
import {
  DEFAULT_RECEIPT_CONFIG,
  ReceiptTemplateConfig,
  tenantSettingsToReceiptConfig,
} from '@/lib/receipt-config';

interface PosHeaderProps {
  receiptConfig?: ReceiptTemplateConfig;
}

export function PosHeader({ receiptConfig }: PosHeaderProps) {
  const { data: session } = useSession();
  const [timeStr, setTimeStr] = useState<string>('');
  const [printerState, setPrinterState] = useState<ThermalPrinterState>({
    isSupported: false,
    isConnected: false,
    isConnecting: false,
    deviceName: null,
    error: null,
  });
  const [showPrinterMenu, setShowPrinterMenu] = useState<boolean>(false);
  const [fetchedConfig, setFetchedConfig] = useState<ReceiptTemplateConfig>(DEFAULT_RECEIPT_CONFIG);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setTimeStr(
        now.toLocaleDateString('id-ID', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        }) +
          ' ' +
          now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
      );
    };

    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const unsubscribe = subscribePrinterState((state) => {
      setPrinterState(state);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (receiptConfig) return;
    let cancelled = false;
    async function loadSettings() {
      try {
        const res = await fetch('/api/v1/tenant/settings');
        const data = await res.json();
        if (!cancelled && data.success && data.data) {
          setFetchedConfig(tenantSettingsToReceiptConfig(data.data));
        }
      } catch (err) {
        console.error('Failed to load tenant settings:', err);
      }
    }
    loadSettings();
    return () => {
      cancelled = true;
    };
  }, [receiptConfig]);

  const activeConfig = receiptConfig || fetchedConfig;
  const sessionUser = session?.user as
    | { name?: string | null; role?: string; tenantName?: string | null }
    | undefined;
  const isAdmin = sessionUser?.role === 'ADMIN';
  const tenantName = sessionUser?.tenantName || activeConfig.storeName || 'Kasir POS';

  return (
    <header className="bg-slate-900 text-white px-3 sm:px-4 py-2.5 sm:py-3 flex items-center justify-between shadow-md border-b border-slate-800 shrink-0">
      {/* Brand & Logo */}
      <div className="flex items-center gap-2.5 min-w-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo-icon.png"
          alt="EZ Kasir"
          className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl shadow-lg border border-blue-400/30 shrink-0 object-cover"
        />
        <div className="min-w-0">
          <h1 className="text-xs sm:text-base font-bold tracking-wide flex items-center gap-1.5">
            <span className="truncate max-w-[140px] sm:max-w-[240px]">{tenantName}</span>
            <span className="text-[9px] sm:text-[10px] bg-blue-500/20 text-blue-300 border border-blue-400/30 px-1.5 sm:px-2 py-0.5 rounded-full uppercase tracking-wider font-semibold shrink-0">
              POS
            </span>
          </h1>
          <div className="text-[10px] sm:text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
            <Clock className="w-3 h-3 text-slate-400 shrink-0" />
            <span className="truncate max-w-[130px] sm:max-w-none">{timeStr || 'Memuat...'}</span>
          </div>
        </div>
      </div>

      {/* User Info & Actions */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Bluetooth Thermal Printer Status / Connect Button */}
        {printerState.isSupported && (
          <div className="relative">
            {printerState.isConnected ? (
              <button
                type="button"
                onClick={() => setShowPrinterMenu(!showPrinterMenu)}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 text-xs font-semibold rounded-xl border border-emerald-500/40 transition active:scale-95"
                title="Printer Bluetooth Terhubung"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                <span className="max-w-[90px] sm:max-w-[120px] truncate font-bold">
                  {printerState.deviceName || 'Printer'}
                </span>
                <ChevronDown className="w-3 h-3 text-emerald-400" />
              </button>
            ) : (
              <button
                type="button"
                disabled={printerState.isConnecting}
                onClick={async () => {
                  try {
                    const ok = await reconnectKnownPrinter();
                    if (!ok) await connectBluetoothPrinter();
                  } catch (err: unknown) {
                    const errorObj = err as { name?: string; message?: string };
                    if (errorObj?.name !== 'NotFoundError') {
                      alert(errorObj?.message || 'Gagal menyambung printer Bluetooth.');
                    }
                  }
                }}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 text-xs font-semibold rounded-xl border border-blue-500/40 transition active:scale-95 disabled:opacity-50"
                title="Sambungkan Printer Bluetooth Kasir"
              >
                {printerState.isConnecting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />
                    <span className="hidden sm:inline">Menyambung...</span>
                  </>
                ) : (
                  <>
                    <Printer className="w-3.5 h-3.5 text-blue-400" />
                    <span className="hidden sm:inline">
                      {printerState.deviceName
                        ? `Sambung ${printerState.deviceName}`
                        : 'Sambung Printer'}
                    </span>
                  </>
                )}
              </button>
            )}

            {/* Dropdown Menu when connected */}
            {showPrinterMenu && (
              <div className="absolute right-0 mt-1.5 w-48 bg-slate-800 border border-slate-700 rounded-xl shadow-2xl py-1 z-50 animate-in fade-in zoom-in-95 text-xs">
                <div className="px-3 py-1.5 border-b border-slate-700 font-bold text-slate-200 truncate">
                  {printerState.deviceName || 'Printer Thermal'}
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    setShowPrinterMenu(false);
                    try {
                      await testPrintBluetooth(activeConfig);
                    } catch (err: unknown) {
                      const errorObj = err as { message?: string };
                      alert(errorObj?.message || 'Gagal mencetak struk uji coba.');
                    }
                  }}
                  className="w-full text-left px-3 py-2 text-slate-300 hover:bg-slate-700/80 flex items-center gap-2"
                >
                  <Printer className="w-3.5 h-3.5 text-blue-400" />
                  <span>Test Cetak Struk</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setShowPrinterMenu(false);
                    try {
                      await connectBluetoothPrinter();
                    } catch (err: unknown) {
                      const errorObj = err as { name?: string; message?: string };
                      if (errorObj?.name !== 'NotFoundError') alert(errorObj?.message);
                    }
                  }}
                  className="w-full text-left px-3 py-2 text-slate-300 hover:bg-slate-700/80 flex items-center gap-2"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
                  <span>Ganti Unit Printer</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowPrinterMenu(false);
                    disconnectBluetoothPrinter();
                  }}
                  className="w-full text-left px-3 py-2 text-rose-400 hover:bg-slate-700/80 flex items-center gap-2 border-t border-slate-700"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Putuskan Koneksi</span>
                </button>
              </div>
            )}
          </div>
        )}

        <div className="hidden md:flex items-center gap-2 bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-700">
          <div className="p-1 bg-slate-700 rounded-lg text-slate-300">
            <User className="w-4 h-4" />
          </div>
          <div className="text-xs">
            <div className="font-semibold text-slate-200">{sessionUser?.name || 'Kasir'}</div>
            <div className="text-[10px] text-slate-400 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-400" />
              <span>{sessionUser?.role || 'CASHIER'}</span>
            </div>
          </div>
        </div>

        <Link
          href="/dashboard/orders"
          className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 transition"
          title="Rekap Pesanan Hari Ini"
        >
          <Receipt className="w-4 h-4 text-emerald-400" />
          <span className="hidden sm:inline">Rekap Pesanan</span>
        </Link>

        {isAdmin && (
          <Link
            href="/dashboard"
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 transition"
          >
            <LayoutDashboard className="w-4 h-4 text-blue-400" />
            <span className="hidden sm:inline">ERP Back-Office</span>
          </Link>
        )}

        <button
          onClick={() => signOut({ callbackUrl: '/login' })}
          className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 bg-rose-600/10 hover:bg-rose-600/20 text-rose-400 text-xs font-semibold rounded-xl border border-rose-500/30 transition"
          title="Keluar / Logout"
        >
          <LogOut className="w-4 h-4" />
          <span className="hidden sm:inline">Keluar</span>
        </button>
      </div>
    </header>
  );
}
