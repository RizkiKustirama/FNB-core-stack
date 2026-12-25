'use client';

import React, { useEffect, useState } from 'react';
import {
  Users,
  UserPlus,
  RefreshCw,
  ShieldCheck,
  Crown,
  KeyRound,
  Power,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Lock,
} from 'lucide-react';

interface StaffMember {
  id: string;
  userId: string;
  role: 'ADMIN' | 'CASHIER';
  isPrimaryAdmin: boolean;
  isActive: boolean;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    createdAt: string;
  };
}

export default function StaffManagementPage() {
  const [members, setMembers] = useState<StaffMember[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string>('');
  const [isCurrentPrimaryAdmin, setIsCurrentPrimaryAdmin] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Add Staff Modal
  const [isAddOpen, setIsAddOpen] = useState<boolean>(false);
  const [addForm, setAddForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'CASHIER' as 'ADMIN' | 'CASHIER',
  });
  const [submittingAdd, setSubmittingAdd] = useState<boolean>(false);

  // Reset Password Modal
  const [resetTarget, setResetTarget] = useState<StaffMember | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState<string>('');
  const [submittingReset, setSubmittingReset] = useState<boolean>(false);

  const fetchStaff = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/v1/staff');
      const data = await res.json();
      if (data.success) {
        setMembers(data.data || []);
        setCurrentUserId(data.currentUser?.userId || '');
        setIsCurrentPrimaryAdmin(Boolean(data.currentUser?.isPrimaryAdmin));
      }
    } catch (err) {
      console.error('Failed to fetch staff:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    async function loadStaff() {
      try {
        const res = await fetch('/api/v1/staff');
        const data = await res.json();
        if (!cancelled && data.success) {
          setMembers(data.data || []);
          setCurrentUserId(data.currentUser?.userId || '');
          setIsCurrentPrimaryAdmin(Boolean(data.currentUser?.isPrimaryAdmin));
        }
      } catch (err) {
        console.error('Failed to fetch staff:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadStaff();
    return () => {
      cancelled = true;
    };
  }, []);

  const canManageTarget = (member: StaffMember) => {
    if (member.userId === currentUserId) return false;
    if (member.isPrimaryAdmin) return false;
    return true;
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    try {
      setSubmittingAdd(true);
      const res = await fetch('/api/v1/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(addForm),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Gagal menambahkan staff.');
      }

      setFeedback({ type: 'success', text: data.message });
      setIsAddOpen(false);
      setAddForm({ name: '', email: '', password: '', role: 'CASHIER' });
      fetchStaff();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menambahkan staff.';
      setFeedback({ type: 'error', text: msg });
    } finally {
      setSubmittingAdd(false);
    }
  };

  const handleChangeRole = async (member: StaffMember, nextRole: 'ADMIN' | 'CASHIER') => {
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/staff/${member.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: nextRole }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Gagal mengubah role staff.');
      }
      setFeedback({ type: 'success', text: data.message });
      fetchStaff();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal mengubah role staff.';
      setFeedback({ type: 'error', text: msg });
    }
  };

  const handleToggleActive = async (member: StaffMember) => {
    setFeedback(null);
    const actionLabel = member.isActive ? 'menonaktifkan' : 'mengaktifkan kembali';
    if (!confirm(`Yakin ingin ${actionLabel} akses "${member.user.name}"?`)) return;

    try {
      const res = await fetch(`/api/v1/staff/${member.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !member.isActive }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Gagal mengubah status staff.');
      }
      setFeedback({ type: 'success', text: data.message });
      fetchStaff();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal mengubah status staff.';
      setFeedback({ type: 'error', text: msg });
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setFeedback(null);

    try {
      setSubmittingReset(true);
      const res = await fetch(`/api/v1/staff/${resetTarget.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newPassword: resetPasswordVal }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Gagal mereset password staff.');
      }
      setFeedback({ type: 'success', text: data.message });
      setResetTarget(null);
      setResetPasswordVal('');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal mereset password.';
      setFeedback({ type: 'error', text: msg });
    } finally {
      setSubmittingReset(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-6 h-6 text-blue-600" />
            Kelola Staff & Kasir
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Tambahkan akun kasir atau admin tambahan, atur role akses, dan reset password staff resto Anda.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={fetchStaff}
            className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl transition"
            title="Segarkan Data"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-blue-600' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => {
              setFeedback(null);
              setIsAddOpen(true);
            }}
            className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md shadow-blue-500/20 flex items-center gap-2 transition"
          >
            <UserPlus className="w-4 h-4" />
            <span>Tambah Staff</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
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

      {/* Staff List Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between text-xs">
          <span className="font-bold text-slate-800">Daftar Akun Staff Resto ({members.length})</span>
          {isCurrentPrimaryAdmin && (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full">
              <Crown className="w-3 h-3" />
              Anda adalah Admin Utama
            </span>
          )}
        </div>

        {loading ? (
          <div className="p-10 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
            <span>Memuat daftar staff...</span>
          </div>
        ) : members.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">
            <Users className="w-10 h-10 text-slate-300 mx-auto mb-2 stroke-1" />
            <p className="font-bold text-slate-700">Belum ada data staff.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-100">
                <tr>
                  <th className="p-3.5 pl-5">Nama & Email</th>
                  <th className="p-3.5">Role Akses</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Bergabung</th>
                  <th className="p-3.5 pr-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {members.map((member) => {
                  const isSelf = member.userId === currentUserId;
                  const editable = canManageTarget(member);

                  return (
                    <tr key={member.id} className="hover:bg-slate-50/70 transition">
                      <td className="p-3.5 pl-5">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${
                              member.isPrimaryAdmin
                                ? 'bg-amber-100 text-amber-700 border border-amber-200'
                                : member.role === 'ADMIN'
                                ? 'bg-blue-50 text-blue-700 border border-blue-100'
                                : 'bg-slate-100 text-slate-700 border border-slate-200'
                            }`}
                          >
                            {member.user.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 flex items-center gap-1.5">
                              <span>{member.user.name}</span>
                              {isSelf && (
                                <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">
                                  Anda
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500">{member.user.email}</div>
                          </div>
                        </div>
                      </td>

                      <td className="p-3.5">
                        {member.isPrimaryAdmin ? (
                          <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-1 rounded-lg text-[11px] font-bold">
                            <Crown className="w-3.5 h-3.5 text-amber-500" />
                            Admin Utama
                          </span>
                        ) : editable ? (
                          <select
                            value={member.role}
                            onChange={(e) =>
                              handleChangeRole(member, e.target.value as 'ADMIN' | 'CASHIER')
                            }
                            className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          >
                            <option value="CASHIER">Kasir (POS Only)</option>
                            <option value="ADMIN">Admin (ERP & POS)</option>
                          </select>
                        ) : (
                          <span className="inline-flex items-center gap-1 bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-1 rounded-lg text-[11px] font-bold">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            {member.role}
                          </span>
                        )}
                      </td>

                      <td className="p-3.5">
                        {member.isActive ? (
                          <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                            Aktif
                          </span>
                        ) : (
                          <span className="bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                            Non-Aktif
                          </span>
                        )}
                      </td>

                      <td className="p-3.5 text-slate-500 text-[11px]">
                        {new Date(member.createdAt).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>

                      <td className="p-3.5 pr-5 text-right">
                        {editable ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setResetTarget(member);
                                setResetPasswordVal('');
                              }}
                              className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px] rounded-lg inline-flex items-center gap-1 transition"
                              title="Reset Password Staff"
                            >
                              <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                              <span>Reset PW</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleActive(member)}
                              className={`px-2.5 py-1.5 font-semibold text-[11px] rounded-lg inline-flex items-center gap-1 transition ${
                                member.isActive
                                  ? 'bg-rose-50 hover:bg-rose-100 text-rose-700'
                                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                              }`}
                              title={member.isActive ? 'Nonaktifkan Akun' : 'Aktifkan Akun'}
                            >
                              <Power className="w-3.5 h-3.5" />
                              <span>{member.isActive ? 'Nonaktifkan' : 'Aktifkan'}</span>
                            </button>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 font-medium">
                            <Lock className="w-3 h-3" />
                            <span>Terlindungi</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Tambah Staff */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Tambah Staff Baru</h3>
                <p className="text-xs text-slate-500">
                  Buat akun kasir atau admin tambahan untuk resto ini.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateStaff} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Lengkap <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={addForm.name}
                  onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                  placeholder="Misal: Siti Kasir"
                  className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Login <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={addForm.email}
                  onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                  placeholder="kasir2@resto.com"
                  className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                  value={addForm.password}
                  onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                  placeholder="Minimal 6 karakter"
                  className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Role Akses</label>
                <select
                  value={addForm.role}
                  onChange={(e) =>
                    setAddForm({ ...addForm, role: e.target.value as 'ADMIN' | 'CASHIER' })
                  }
                  className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="CASHIER">Kasir (Hanya Akses POS & Rekap Order)</option>
                  <option value="ADMIN">Admin Tambahan (Akses Back-Office ERP & POS)</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingAdd}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition disabled:opacity-50"
                >
                  {submittingAdd && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Simpan Staff</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Reset Password Staff */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Reset Password Staff</h3>
                <p className="text-xs text-slate-500">
                  Target: <strong>{resetTarget.user.name}</strong> ({resetTarget.user.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleResetPassword} className="space-y-4">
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
                  className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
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
