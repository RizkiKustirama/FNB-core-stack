'use client';

import React, { useEffect, useState } from 'react';
import { useSession, signOut } from 'next-auth/react';
import {
  Building2,
  Plus,
  RefreshCw,
  CalendarPlus,
  Power,
  KeyRound,
  LogOut,
  Users,
  ShoppingBag,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Search,
} from 'lucide-react';

interface TenantSummary {
  id: string;
  slug: string;
  name: string;
  phone: string;
  address: string;
  status: 'TRIAL' | 'ACTIVE' | 'SUSPENDED';
  activeUntil: string | null;
  isExpired: boolean;
  paperWidth: number;
  timezone: string;
  createdAt: string;
  activeStaffCount: number;
  monthlyOrderCount: number;
  primaryAdmin: {
    memberId: string;
    userId: string;
    name: string;
    email: string;
  } | null;
}

function slugify(val: string) {
  return val
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default function SuperAdminPage() {
  const { data: session } = useSession();
  const [tenants, setTenants] = useState<TenantSummary[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Create Tenant Modal
  const [isCreateOpen, setIsCreateOpen] = useState<boolean>(false);
  const [slugTouched, setSlugTouched] = useState<boolean>(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    slug: '',
    phone: '',
    address: '',
    status: 'ACTIVE' as 'TRIAL' | 'ACTIVE',
    activeDays: '30',
    adminName: '',
    adminEmail: '',
    adminPassword: '',
  });
  const [submittingCreate, setSubmittingCreate] = useState<boolean>(false);

  // Reset Primary Admin Password Modal
  const [resetTenant, setResetTenant] = useState<TenantSummary | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState<string>('');
  const [submittingReset, setSubmittingReset] = useState<boolean>(false);

  const fetchTenants = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/v1/superadmin/tenants');
      const data = await res.json();
      if (data.success) {
        setTenants(data.data || []);
      }
    } catch (err) {
      console.error('Failed to fetch tenants:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    async function loadTenants() {
      try {
        const res = await fetch('/api/v1/superadmin/tenants');
        const data = await res.json();
        if (!cancelled && data.success) {
          setTenants(data.data || []);
        }
      } catch (err) {
        console.error('Failed to fetch tenants:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadTenants();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    try {
      setSubmittingCreate(true);
      const res = await fetch('/api/v1/superadmin/tenants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: createForm.name,
          slug: createForm.slug,
          phone: createForm.phone,
          address: createForm.address,
          status: createForm.status,
          activeDays: createForm.activeDays ? Number(createForm.activeDays) : undefined,
          adminName: createForm.adminName,
          adminEmail: createForm.adminEmail,
          adminPassword: createForm.adminPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Gagal membuat resto baru.');
      }

      setFeedback({ type: 'success', text: data.message });
      setIsCreateOpen(false);
      setSlugTouched(false);
      setCreateForm({
        name: '',
        slug: '',
        phone: '',
        address: '',
        status: 'ACTIVE',
        activeDays: '30',
        adminName: '',
        adminEmail: '',
        adminPassword: '',
      });
      fetchTenants();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal membuat resto baru.';
      setFeedback({ type: 'error', text: msg });
    } finally {
      setSubmittingCreate(false);
    }
  };

  const handleExtend30Days = async (tenant: TenantSummary) => {
    setFeedback(null);
    if (!confirm(`Perpanjang masa aktif "${tenant.name}" selama +30 hari?`)) return;

    try {
      const res = await fetch(`/api/v1/superadmin/tenants/${tenant.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ extendDays: 30, status: 'ACTIVE' }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Gagal memperpanjang masa aktif.');
      }
      setFeedback({ type: 'success', text: data.message });
      fetchTenants();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal memperpanjang masa aktif.';
      setFeedback({ type: 'error', text: msg });
    }
  };

  const handleToggleSuspend = async (tenant: TenantSummary) => {
    setFeedback(null);
    const nextStatus = tenant.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
    const label = nextStatus === 'SUSPENDED' ? 'MENONAKTIFKAN (Suspend)' : 'MENGAKTIFKAN KEMBALI';
    if (!confirm(`Yakin ingin ${label} resto "${tenant.name}"?`)) return;

    try {
      const res = await fetch(`/api/v1/superadmin/tenants/${tenant.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Gagal mengubah status resto.');
      }
      setFeedback({ type: 'success', text: data.message });
      fetchTenants();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal mengubah status resto.';
      setFeedback({ type: 'error', text: msg });
    }
  };

  const handleResetAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTenant) return;
    setFeedback(null);

    try {
      setSubmittingReset(true);
      const res = await fetch(`/api/v1/superadmin/tenants/${resetTenant.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resetAdminPassword: resetPasswordVal }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Gagal mereset password admin.');
      }
      setFeedback({ type: 'success', text: data.message });
      setResetTenant(null);
      setResetPasswordVal('');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal mereset password admin.';
      setFeedback({ type: 'error', text: msg });
    } finally {
      setSubmittingReset(false);
    }
  };

  const filteredTenants = tenants.filter((t) => {
    const matchesStatus = statusFilter === 'ALL' || t.status === statusFilter;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      t.name.toLowerCase().includes(q) ||
      t.slug.toLowerCase().includes(q) ||
      (t.primaryAdmin?.email.toLowerCase().includes(q) ?? false);
    return matchesStatus && matchesSearch;
  });

  const activeCount = tenants.filter((t) => t.status === 'ACTIVE').length;
  const trialCount = tenants.filter((t) => t.status === 'TRIAL').length;
  const suspendedCount = tenants.filter((t) => t.status === 'SUSPENDED').length;

  return (
    <div className="min-h-screen bg-slate-100 font-sans">
      {/* Top Navbar */}
      <header className="bg-slate-900 text-white px-4 sm:px-6 py-3.5 border-b border-slate-800 shadow-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-icon.png"
              alt="EZ Kasir"
              className="w-10 h-10 rounded-xl shadow-lg border border-blue-400/30 shrink-0 object-cover"
            />
            <div>
              <h1 className="text-sm sm:text-base font-bold tracking-wide">
                Super Admin Console
              </h1>
              <p className="text-[11px] text-slate-400">
                Manajemen Tenant Resto — EZ Kasir
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:block text-right text-xs">
              <div className="font-bold text-slate-100">{session?.user?.name || 'Super Admin'}</div>
              <div className="text-[10px] text-slate-400">{session?.user?.email}</div>
            </div>
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: '/login' })}
              className="px-3 py-2 bg-rose-600/15 hover:bg-rose-600/25 text-rose-300 border border-rose-500/30 rounded-xl text-xs font-bold flex items-center gap-1.5 transition"
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
        {/* Metric Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
            <div className="text-xs font-semibold text-slate-500">Total Resto</div>
            <div className="text-2xl font-black text-slate-900 mt-1">{tenants.length}</div>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-emerald-200/80 shadow-sm">
            <div className="text-xs font-semibold text-emerald-700">Aktif (Active)</div>
            <div className="text-2xl font-black text-emerald-600 mt-1">{activeCount}</div>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-amber-200/80 shadow-sm">
            <div className="text-xs font-semibold text-amber-700">Masa Uji Coba (Trial)</div>
            <div className="text-2xl font-black text-amber-600 mt-1">{trialCount}</div>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-rose-200/80 shadow-sm">
            <div className="text-xs font-semibold text-rose-700">Dinonaktifkan (Suspended)</div>
            <div className="text-2xl font-black text-rose-600 mt-1">{suspendedCount}</div>
          </div>
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div
            className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 border ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Toolbar */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="ALL">Semua Status</option>
              <option value="ACTIVE">Active</option>
              <option value="TRIAL">Trial</option>
              <option value="SUSPENDED">Suspended</option>
            </select>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari resto, slug, atau email..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchTenants}
              className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl transition"
              title="Refresh Data"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-indigo-600' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setIsCreateOpen(true);
              }}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-md shadow-indigo-500/20 flex items-center gap-2 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Resto Baru</span>
            </button>
          </div>
        </div>

        {/* Tenants Table */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 font-bold text-xs text-slate-800 flex items-center justify-between">
            <span>Daftar Tenant Resto ({filteredTenants.length})</span>
            <span className="text-slate-400 font-normal">Model Flat All-In (1 Tenant = 1 Resto)</span>
          </div>

          {loading ? (
            <div className="p-10 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
              <span>Memuat data tenant...</span>
            </div>
          ) : filteredTenants.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-400">
              <Building2 className="w-10 h-10 text-slate-300 mx-auto mb-2 stroke-1" />
              <p className="font-bold text-slate-700">Tidak ada resto ditemukan.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-100">
                  <tr>
                    <th className="p-3.5 pl-5">Resto & Slug</th>
                    <th className="p-3.5">Admin Utama</th>
                    <th className="p-3.5">Status & Masa Aktif</th>
                    <th className="p-3.5">Aktivitas</th>
                    <th className="p-3.5 pr-5 text-right">Aksi Cepat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTenants.map((tenant) => {
                    const isExpired = tenant.isExpired;

                    return (
                      <tr key={tenant.id} className="hover:bg-slate-50/70 transition">
                        <td className="p-3.5 pl-5">
                          <div className="font-bold text-slate-900">{tenant.name}</div>
                          <div className="text-[11px] text-slate-500">
                            slug: <code className="text-indigo-600 font-semibold">{tenant.slug}</code>
                          </div>
                          {tenant.phone && (
                            <div className="text-[10px] text-slate-400 mt-0.5">{tenant.phone}</div>
                          )}
                        </td>

                        <td className="p-3.5">
                          {tenant.primaryAdmin ? (
                            <div>
                              <div className="font-semibold text-slate-800">
                                {tenant.primaryAdmin.name}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {tenant.primaryAdmin.email}
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">Belum ada admin</span>
                          )}
                        </td>

                        <td className="p-3.5 space-y-1">
                          <div>
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                tenant.status === 'ACTIVE'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : tenant.status === 'TRIAL'
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}
                            >
                              {tenant.status}
                            </span>
                          </div>
                          <div
                            className={`text-[11px] ${
                              isExpired ? 'text-rose-600 font-bold' : 'text-slate-500'
                            }`}
                          >
                            {tenant.activeUntil
                              ? `s/d ${new Date(tenant.activeUntil).toLocaleDateString('id-ID', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                })}${isExpired ? ' (Habis)' : ''}`
                              : 'Tanpa batas waktu'}
                          </div>
                        </td>

                        <td className="p-3.5 space-y-1 text-[11px]">
                          <div className="flex items-center gap-1.5 text-slate-700 font-semibold">
                            <Users className="w-3.5 h-3.5 text-blue-500" />
                            <span>{tenant.activeStaffCount} Staff Aktif</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-slate-600">
                            <ShoppingBag className="w-3.5 h-3.5 text-emerald-500" />
                            <span>{tenant.monthlyOrderCount} Order Bulan Ini</span>
                          </div>
                        </td>

                        <td className="p-3.5 pr-5 text-right">
                          <div className="flex items-center justify-end gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => handleExtend30Days(tenant)}
                              className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-[11px] rounded-lg inline-flex items-center gap-1 transition"
                              title="Perpanjang masa aktif 30 hari"
                            >
                              <CalendarPlus className="w-3.5 h-3.5" />
                              <span>+30 Hari</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleToggleSuspend(tenant)}
                              className={`px-2.5 py-1.5 font-bold text-[11px] rounded-lg inline-flex items-center gap-1 transition ${
                                tenant.status === 'SUSPENDED'
                                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                                  : 'bg-rose-50 hover:bg-rose-100 text-rose-700'
                              }`}
                            >
                              <Power className="w-3.5 h-3.5" />
                              <span>{tenant.status === 'SUSPENDED' ? 'Aktifkan' : 'Suspend'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setResetTenant(tenant);
                                setResetPasswordVal('');
                              }}
                              className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] rounded-lg inline-flex items-center gap-1 transition"
                              title="Reset Password Admin Utama"
                            >
                              <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                              <span>Reset PW</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* Modal Tambah Resto Baru */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 my-8">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Tambah Resto Baru</h3>
                <p className="text-xs text-slate-500">
                  Otomatis membuat Resto, akun Admin Utama, dan 2 kategori default (Makanan & Minuman).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTenant} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Resto <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={createForm.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCreateForm((prev) => ({
                        ...prev,
                        name: val,
                        slug: slugTouched ? prev.slug : slugify(val),
                      }));
                    }}
                    placeholder="Misal: Bakso Solo Pak Kumis"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Slug Unik <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={createForm.slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setCreateForm({ ...createForm, slug: slugify(e.target.value) });
                    }}
                    placeholder="bakso-solo-pak-kumis"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    No. Telepon / WA
                  </label>
                  <input
                    type="text"
                    value={createForm.phone}
                    onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                    placeholder="+62 812-..."
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Alamat (Opsional)
                  </label>
                  <input
                    type="text"
                    value={createForm.address}
                    onChange={(e) => setCreateForm({ ...createForm, address: e.target.value })}
                    placeholder="Jl. Raya..."
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status Awal</label>
                  <select
                    value={createForm.status}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        status: e.target.value as 'TRIAL' | 'ACTIVE',
                      })
                    }
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="TRIAL">TRIAL</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Masa Aktif (Hari, kosong = bebas)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={createForm.activeDays}
                    onChange={(e) => setCreateForm({ ...createForm, activeDays: e.target.value })}
                    placeholder="30"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-3">
                <div className="text-xs font-bold text-indigo-700">Akun Admin Utama Klien</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nama Admin Utama <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={createForm.adminName}
                      onChange={(e) => setCreateForm({ ...createForm, adminName: e.target.value })}
                      placeholder="Misal: Pak Kumis (Owner)"
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Email Login <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      value={createForm.adminEmail}
                      onChange={(e) => setCreateForm({ ...createForm, adminEmail: e.target.value })}
                      placeholder="owner@bakso.com"
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Password Awal <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={createForm.adminPassword}
                      onChange={(e) =>
                        setCreateForm({ ...createForm, adminPassword: e.target.value })
                      }
                      placeholder="Minimal 6 karakter"
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl text-slate-900"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingCreate}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition disabled:opacity-50"
                >
                  {submittingCreate && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Buat Resto</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Reset Password Admin Utama */}
      {resetTenant && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Reset Password Admin Utama</h3>
                <p className="text-xs text-slate-500">
                  Resto: <strong>{resetTenant.name}</strong>
                  {resetTenant.primaryAdmin ? ` (${resetTenant.primaryAdmin.email})` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResetTenant(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleResetAdminPassword} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Password Baru <span className="text-rose-500">*</span>
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={resetPasswordVal}
                  onChange={(e) => setResetPasswordVal(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetTenant(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingReset}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition disabled:opacity-50"
                >
                  {submittingReset && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Reset Password</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
