'use client';

import React, { useState, useEffect } from 'react';
import { formatCurrency } from '@/lib/utils';
import { ThermalReceiptModal } from '@/components/pos/ThermalReceiptModal';
import {
  ShoppingBag,
  RefreshCw,
  Search,
  Banknote,
  QrCode,
  Building2,
  Receipt,
  Eye,
  Printer,
  X,
  Loader2,
  TrendingUp,
  UserCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  UtensilsCrossed,
} from 'lucide-react';

interface OrderItem {
  id: string;
  qty: number;
  price: number;
  subtotal: number;
  note?: string | null;
  productLevelId?: string | null;
  levelName?: string | null;
  productLevel?: {
    id: string;
    level: number;
    name: string;
  } | null;
  product?: {
    id: string;
    name: string;
    imageUrl?: string | null;
  };
}

interface Order {
  id: string;
  orderNumber: string;
  totalAmount: number;
  cashReceived?: number | null;
  changeAmount?: number | null;
  paymentMethod: 'CASH' | 'QRIS' | 'TRANSFER';
  status: 'PAID' | 'PENDING' | 'CANCELLED';
  createdAt: string;
  cashier?: {
    id: string;
    name: string;
    email: string;
  } | null;
  items: OrderItem[];
}

interface OrderSummary {
  totalOrders: number;
  totalSales: number;
  totalItems: number;
  cashCount: number;
  qrisCount: number;
  transferCount: number;
  averageOrderValue: number;
}

export default function OrdersRecapPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [summary, setSummary] = useState<OrderSummary>({
    totalOrders: 0,
    totalSales: 0,
    totalItems: 0,
    cashCount: 0,
    qrisCount: 0,
    transferCount: 0,
    averageOrderValue: 0,
  });
  const [loading, setLoading] = useState<boolean>(true);

  // Filters & Pagination
  const [dateFilter, setDateFilter] = useState<'TODAY' | 'WEEK' | 'MONTH' | 'ALL'>('TODAY');
  const [paymentFilter, setPaymentFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [sortDate, setSortDate] = useState<string>('DESC');
  const [sortTotal, setSortTotal] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const ITEMS_PER_PAGE = 10;

  // Selected Order for Detail Modal & Thermal Receipt Reprint
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [isReceiptOpen, setIsReceiptOpen] = useState<boolean>(false);

  const buildOrderParams = (
    dateVal: 'TODAY' | 'WEEK' | 'MONTH' | 'ALL',
    paymentVal: string,
    statusVal: string,
    searchVal: string
  ) => {
    const toLocalDateStr = (d: Date) => {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };

    let startDateStr: string | undefined;
    let endDateStr: string | undefined;

    const now = new Date();
    if (dateVal === 'TODAY') {
      startDateStr = toLocalDateStr(now);
      endDateStr = toLocalDateStr(now);
    } else if (dateVal === 'WEEK') {
      const weekAgo = new Date(now);
      weekAgo.setDate(now.getDate() - 7);
      startDateStr = toLocalDateStr(weekAgo);
      endDateStr = toLocalDateStr(now);
    } else if (dateVal === 'MONTH') {
      const monthAgo = new Date(now);
      monthAgo.setMonth(now.getMonth() - 1);
      startDateStr = toLocalDateStr(monthAgo);
      endDateStr = toLocalDateStr(now);
    }

    const params = new URLSearchParams();
    if (startDateStr) params.set('startDate', startDateStr);
    if (endDateStr) params.set('endDate', endDateStr);
    if (paymentVal !== 'ALL') params.set('paymentMethod', paymentVal);
    if (statusVal !== 'ALL') params.set('status', statusVal);
    if (searchVal.trim()) params.set('search', searchVal.trim());
    return params;
  };

  const fetchOrdersData = async () => {
    try {
      setLoading(true);
      const params = buildOrderParams(dateFilter, paymentFilter, statusFilter, searchQuery);
      const res = await fetch(`/api/v1/orders?${params.toString()}`);
      const data = await res.json();

      if (data.success && data.data) {
        setOrders(data.data.orders || []);
        setSummary(
          data.data.summary || {
            totalOrders: 0,
            totalSales: 0,
            totalItems: 0,
            cashCount: 0,
            qrisCount: 0,
            transferCount: 0,
            averageOrderValue: 0,
          }
        );
      }
    } catch (err) {
      console.error('Gagal memuat rekap pesanan:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    async function loadOrders() {
      try {
        const params = buildOrderParams(dateFilter, paymentFilter, statusFilter, '');
        const res = await fetch(`/api/v1/orders?${params.toString()}`);
        const data = await res.json();
        if (!cancelled && data.success && data.data) {
          setOrders(data.data.orders || []);
          setSummary(
            data.data.summary || {
              totalOrders: 0,
              totalSales: 0,
              totalItems: 0,
              cashCount: 0,
              qrisCount: 0,
              transferCount: 0,
              averageOrderValue: 0,
            }
          );
        }
      } catch (err) {
        console.error('Gagal memuat rekap pesanan:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadOrders();
    return () => {
      cancelled = true;
    };
  }, [dateFilter, paymentFilter, statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchOrdersData();
  };

  // Filter & Sort Orders
  const filteredOrders = orders
    .filter((order) => {
      const matchesStatus = statusFilter === 'ALL' || order.status === statusFilter;
      return matchesStatus;
    })
    .sort((a, b) => {
      if (sortTotal === 'DESC') return b.totalAmount - a.totalAmount;
      if (sortTotal === 'ASC') return a.totalAmount - b.totalAmount;
      if (sortDate === 'ASC') return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / ITEMS_PER_PAGE));
  const paginatedOrders = filteredOrders.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  return (
    <div className="space-y-6">
      {/* Top Banner Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <ShoppingBag className="w-6 h-6 text-blue-600" />
            Rekap & Riwayat Pesanan Kasir
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Pantau transaksi penjualan masuk, ringkasan pembayaran, dan cetak ulang struk konsumen.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={fetchOrdersData}
            className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl transition flex items-center gap-1.5 text-xs font-semibold"
            title="Refresh Data"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-blue-600' : ''}`} />
            <span>Segarkan</span>
          </button>
        </div>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {/* Card 1: Total Omzet */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider truncate">
              Total Omzet Masuk
            </span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-xl shrink-0">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 min-w-0">
            <div
              className="text-base sm:text-lg xl:text-xl font-black text-slate-900 tracking-tight truncate"
              title={formatCurrency(summary.totalSales)}
            >
              {formatCurrency(summary.totalSales)}
            </div>
          </div>
        </div>

        {/* Card 2: Total Pesanan */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider truncate">
              Total Pesanan
            </span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl shrink-0">
              <ShoppingBag className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 min-w-0">
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span className="text-base sm:text-lg xl:text-xl font-black text-slate-900 tracking-tight truncate">
                {summary.totalOrders.toLocaleString('id-ID')}
              </span>
              <span className="text-xs font-normal text-slate-500 shrink-0">
                Transaksi
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: Total Item Checkout */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider truncate">
              Total Item Checkout
            </span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-xl shrink-0">
              <UtensilsCrossed className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 min-w-0">
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span className="text-base sm:text-lg xl:text-xl font-black text-slate-900 tracking-tight truncate">
                {summary.totalItems.toLocaleString('id-ID')}
              </span>
              <span className="text-xs font-normal text-slate-500 shrink-0">
                Porsi / Item
              </span>
            </div>
          </div>
        </div>

        {/* Card 4: Rata-Rata Per Order */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider truncate">
              Rata-Rata (AOV)
            </span>
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl shrink-0">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 min-w-0">
            <div
              className="text-base sm:text-lg xl:text-xl font-black text-slate-900 tracking-tight truncate"
              title={formatCurrency(summary.averageOrderValue)}
            >
              {formatCurrency(summary.averageOrderValue)}
            </div>
          </div>
        </div>

        {/* Card 5: Metode Bayar Breakdown */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between min-w-0 overflow-hidden">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider truncate">
            Distribusi Bayar
          </span>
          <div className="space-y-1 mt-2 text-xs font-semibold min-w-0">
            <div className="flex items-center justify-between gap-1">
              <span className="flex items-center gap-1.5 text-slate-600 truncate min-w-0">
                <Banknote className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="truncate">Tunai</span>
              </span>
              <span className="font-bold text-slate-900 shrink-0 ml-1">
                {summary.cashCount}
              </span>
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="flex items-center gap-1.5 text-slate-600 truncate min-w-0">
                <QrCode className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span className="truncate">QRIS</span>
              </span>
              <span className="font-bold text-slate-900 shrink-0 ml-1">
                {summary.qrisCount}
              </span>
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="flex items-center gap-1.5 text-slate-600 truncate min-w-0">
                <Building2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span className="truncate">Transfer</span>
              </span>
              <span className="font-bold text-slate-900 shrink-0 ml-1">
                {summary.transferCount}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Dropdown Rentang Waktu */}
          <select
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value as 'TODAY' | 'WEEK' | 'MONTH' | 'ALL');
              setCurrentPage(1);
            }}
            className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="TODAY">Hari Ini</option>
            <option value="WEEK">7 Hari Terakhir</option>
            <option value="MONTH">30 Hari Terakhir</option>
            <option value="ALL">Semua Waktu</option>
          </select>

          {/* Payment Filter */}
          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">Semua Pembayaran</option>
            <option value="CASH">Tunai (Cash)</option>
            <option value="QRIS">QRIS</option>
            <option value="TRANSFER">Transfer</option>
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">Semua Status</option>
            <option value="PAID">Lunas</option>
            <option value="CANCELLED">Dibatalkan</option>
          </select>

          {/* Dropdown Urut Waktu */}
          <select
            value={sortDate}
            onChange={(e) => {
              setSortDate(e.target.value);
              setSortTotal('ALL');
            }}
            className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="DESC">Terbaru</option>
            <option value="ASC">Terlama</option>
          </select>

          {/* Dropdown Urut Total */}
          <select
            value={sortTotal}
            onChange={(e) => setSortTotal(e.target.value)}
            className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">Semua Nominal</option>
            <option value="DESC">Terbesar</option>
            <option value="ASC">Terkecil</option>
          </select>
        </div>

        {/* Search Form */}
        <form onSubmit={handleSearchSubmit} className="relative w-full md:w-48">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="No. Struk / Kasir..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900"
          />
        </form>
      </div>

      {/* Orders Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden flex flex-col">
        <div className="p-4 border-b border-slate-100 font-bold text-xs text-slate-700 flex items-center justify-between">
          <span>Daftar Transaksi Pesanan</span>
          <span className="text-slate-400 font-normal">
            Total {filteredOrders.length} transaksi (Limit 10 per halaman)
          </span>
        </div>

        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
            <span>Memuat data rekap pesanan...</span>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">
            <ShoppingBag className="w-12 h-12 text-slate-300 mx-auto mb-2 stroke-1" />
            <p className="font-bold text-slate-700">Tidak ada riwayat pesanan ditemukan.</p>
            <p className="text-slate-400 mt-1">
              Coba sesuaikan filter waktu atau kata kunci pencarian Anda.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-100">
                  <tr>
                    <th className="p-3.5 pl-5">No. Struk</th>
                    <th className="p-3.5">Waktu Transaksi</th>
                    <th className="p-3.5">Kasir</th>
                    <th className="p-3.5">Metode Bayar</th>
                    <th className="p-3.5">Total Item</th>
                    <th className="p-3.5">Total Tagihan</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 pr-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedOrders.map((order) => {
                    const itemCount = order.items.reduce((sum, item) => sum + item.qty, 0);
                    const orderDate = new Date(order.createdAt);
                    return (
                      <tr key={order.id} className="hover:bg-slate-50/80 transition">
                        <td className="p-3.5 pl-5 font-mono font-bold text-blue-600">
                          {order.orderNumber}
                        </td>
                        <td className="p-3.5 text-slate-700">
                          <div>
                            {orderDate.toLocaleDateString('id-ID', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {orderDate.toLocaleTimeString('id-ID', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}{' '}
                            WIB
                          </div>
                        </td>
                        <td className="p-3.5 font-semibold text-slate-800">
                          <div className="flex items-center gap-1.5">
                            <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                            <span>{order.cashier?.name || 'Kasir POS'}</span>
                          </div>
                        </td>
                        <td className="p-3.5">
                          {order.paymentMethod === 'CASH' && (
                            <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1">
                              <Banknote className="w-3 h-3" />
                              Tunai
                            </span>
                          )}
                          {order.paymentMethod === 'QRIS' && (
                            <span className="bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1">
                              <QrCode className="w-3 h-3" />
                              QRIS
                            </span>
                          )}
                          {order.paymentMethod === 'TRANSFER' && (
                            <span className="bg-purple-50 text-purple-700 border border-purple-200 px-2 py-0.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1">
                              <Building2 className="w-3 h-3" />
                              Transfer
                            </span>
                          )}
                        </td>
                        <td className="p-3.5 font-semibold text-slate-700">{itemCount} item</td>
                        <td className="p-3.5 font-bold text-slate-900">
                          {formatCurrency(order.totalAmount)}
                        </td>
                        <td className="p-3.5">
                          <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            Lunas
                          </span>
                        </td>
                        <td className="p-3.5 pr-5 text-right">
                          <button
                            onClick={() => setSelectedOrder(order)}
                            className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs rounded-xl inline-flex items-center gap-1 transition"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Detail</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
              <div>
                Menampilkan{' '}
                <strong className="text-slate-800">
                  {Math.min((currentPage - 1) * ITEMS_PER_PAGE + 1, filteredOrders.length)}
                </strong>{' '}
                -{' '}
                <strong className="text-slate-800">
                  {Math.min(currentPage * ITEMS_PER_PAGE, filteredOrders.length)}
                </strong>{' '}
                dari <strong className="text-slate-800">{filteredOrders.length}</strong> transaksi
              </div>

              <div className="flex items-center gap-2">
                <button
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                  className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white transition flex items-center gap-1"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Sebelumnya</span>
                </button>
                <span className="font-bold text-slate-800 px-2">
                  Halaman {currentPage} dari {totalPages}
                </span>
                <button
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                  className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white transition flex items-center gap-1"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Modal Detail Order Drawer */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 my-8 max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">
                  Rincian Transaksi POS
                </span>
                <h3 className="text-base font-bold text-slate-900 font-mono">
                  {selectedOrder.orderNumber}
                </h3>
                <p className="text-xs text-slate-500">
                  {new Date(selectedOrder.createdAt).toLocaleString('id-ID', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </p>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Order Items List */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-700">Daftar Item Menu Dipesan:</span>
              <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 space-y-2 max-h-60 overflow-y-auto">
                {selectedOrder.items.map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 bg-white rounded-lg border border-slate-200/80 shadow-xs space-y-1"
                  >
                    <div className="flex justify-between items-center text-xs font-bold text-slate-900">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span>{item.product?.name || 'Menu'}</span>
                        {item.levelName && (
                          <span className="bg-amber-100 text-amber-700 text-[10px] font-bold px-1.5 py-0.2 rounded border border-amber-300">
                            🔥 {item.levelName}
                          </span>
                        )}
                      </div>
                      <span>{formatCurrency(item.subtotal)}</span>
                    </div>
                    <div className="flex justify-between items-center text-[11px] text-slate-500">
                      <span>
                        {item.qty} x {formatCurrency(item.price)}
                      </span>
                    </div>
                    {item.note && (
                      <div className="text-[10px] text-slate-500 italic bg-amber-50 text-amber-800 p-1 rounded border border-amber-200/60">
                        Catatan: {item.note}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Payment Summary Box */}
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Kasir Pelayan:</span>
                <span className="font-semibold text-slate-800">
                  {selectedOrder.cashier?.name || 'Kasir POS'}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Metode Pembayaran:</span>
                <span className="font-bold text-blue-600">{selectedOrder.paymentMethod}</span>
              </div>
              <div className="flex justify-between text-slate-900 font-bold text-sm pt-2 border-t border-slate-200">
                <span>TOTAL:</span>
                <span className="text-blue-600">{formatCurrency(selectedOrder.totalAmount)}</span>
              </div>

              {selectedOrder.paymentMethod === 'CASH' && (
                <>
                  <div className="flex justify-between text-slate-600 text-[11px]">
                    <span>Uang Diterima:</span>
                    <span>{formatCurrency(selectedOrder.cashReceived || 0)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700 font-bold text-[11px]">
                    <span>Kembalian:</span>
                    <span>{formatCurrency(selectedOrder.changeAmount || 0)}</span>
                  </div>
                </>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={() => setIsReceiptOpen(true)}
                className="flex-1 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition"
              >
                <Printer className="w-4 h-4 text-amber-400" />
                <span>Cetak Ulang Struk</span>
              </button>
              <button
                onClick={() => setSelectedOrder(null)}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Thermal Receipt Modal for Reprinting */}
      {selectedOrder && (
        <ThermalReceiptModal
          order={selectedOrder}
          isOpen={isReceiptOpen}
          onClose={() => setIsReceiptOpen(false)}
        />
      )}
    </div>
  );
}
