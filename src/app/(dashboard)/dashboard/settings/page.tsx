'use client';

import React, { useEffect, useState } from 'react';
import {
  Store,
  Save,
  Printer,
  CheckCircle2,
  AlertCircle,
  Loader2,
  KeyRound,
  RefreshCw,
} from 'lucide-react';
import { wrapReceiptText } from '@/lib/receipt-config';

interface SettingsFormState {
  name: string;
  tagline: string;
  address: string;
  phone: string;
  footerMessage: string;
  footerSubMessage: string;
  socialMedia: string;
  paperWidth: number;
  timezone: string;
}

export default function TenantSettingsPage() {
  const [form, setForm] = useState<SettingsFormState>({
    name: '',
    tagline: '',
    address: '',
    phone: '',
    footerMessage: 'Terima kasih atas kunjungan Anda!',
    footerSubMessage: 'Simpan nota ini sebagai bukti pembayaran.',
    socialMedia: '',
    paperWidth: 32,
    timezone: 'Asia/Jakarta',
  });
  const [slug, setSlug] = useState<string>('');
  const [status, setStatus] = useState<string>('ACTIVE');
  const [activeUntil, setActiveUntil] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Change own password state
  const [currentPassword, setCurrentPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [changingPassword, setChangingPassword] = useState<boolean>(false);
  const [pwFeedback, setPwFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/v1/tenant/settings');
      const data = await res.json();
      if (data.success && data.data) {
        const s = data.data;
        setSlug(s.slug || '');
        setStatus(s.status || 'ACTIVE');
        setActiveUntil(s.activeUntil || null);
        setForm({
          name: s.name || '',
          tagline: s.tagline || '',
          address: s.address || '',
          phone: s.phone || '',
          footerMessage: s.footerMessage || 'Terima kasih atas kunjungan Anda!',
          footerSubMessage: s.footerSubMessage || '',
          socialMedia: s.socialMedia || '',
          paperWidth: s.paperWidth === 42 ? 42 : 32,
          timezone: s.timezone || 'Asia/Jakarta',
        });
      }
    } catch (err) {
      console.error('Failed to fetch tenant settings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    async function loadSettings() {
      try {
        const res = await fetch('/api/v1/tenant/settings');
        const data = await res.json();
        if (!cancelled && data.success && data.data) {
          const s = data.data;
          setSlug(s.slug || '');
          setStatus(s.status || 'ACTIVE');
          setActiveUntil(s.activeUntil || null);
          setForm({
            name: s.name || '',
            tagline: s.tagline || '',
            address: s.address || '',
            phone: s.phone || '',
            footerMessage: s.footerMessage || 'Terima kasih atas kunjungan Anda!',
            footerSubMessage: s.footerSubMessage || '',
            socialMedia: s.socialMedia || '',
            paperWidth: s.paperWidth === 42 ? 42 : 32,
            timezone: s.timezone || 'Asia/Jakarta',
          });
        }
      } catch (err) {
        console.error('Failed to fetch tenant settings:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadSettings();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!form.name.trim()) {
      setFeedback({ type: 'error', text: 'Nama resto wajib diisi.' });
      return;
    }

    try {
      setSaving(true);
      const res = await fetch('/api/v1/tenant/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Gagal menyimpan pengaturan.');
      }
      setFeedback({
        type: 'success',
        text: data.message || 'Pengaturan toko & struk berhasil disimpan.',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan.';
      setFeedback({ type: 'error', text: msg });
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwFeedback(null);

    if (newPassword.length < 6) {
      setPwFeedback({ type: 'error', text: 'Password baru minimal 6 karakter.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwFeedback({ type: 'error', text: 'Konfirmasi password baru tidak cocok.' });
      return;
    }

    try {
      setChangingPassword(true);
      const res = await fetch('/api/v1/auth/change-password', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Gagal mengganti password.');
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwFeedback({ type: 'success', text: data.message || 'Password berhasil diperbarui.' });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal mengganti password.';
      setPwFeedback({ type: 'error', text: msg });
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Store className="w-6 h-6 text-blue-600" />
            Pengaturan Toko & Struk Thermal
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Atur identitas restoran, header/footer struk pelanggan, ukuran kertas thermal, dan keamanan akun.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {slug && (
            <span className="px-3 py-1.5 bg-slate-100 border border-slate-200 rounded-xl text-[11px] font-bold text-slate-700">
              Slug: {slug}
            </span>
          )}
          <span
            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border ${
              status === 'ACTIVE'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : status === 'TRIAL'
                ? 'bg-amber-50 text-amber-700 border-amber-200'
                : 'bg-rose-50 text-rose-700 border-rose-200'
            }`}
          >
            {status}
            {activeUntil
              ? ` • s/d ${new Date(activeUntil).toLocaleDateString('id-ID', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}`
              : ''}
          </span>
          <button
            type="button"
            onClick={fetchSettings}
            className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl transition"
            title="Segarkan Pengaturan"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-blue-600' : ''}`} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white p-12 rounded-2xl border border-slate-200/80 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
          <span>Memuat pengaturan toko...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left 2 cols: Store & Receipt Form */}
          <div className="lg:col-span-2 space-y-6">
            <form
              onSubmit={handleSaveSettings}
              className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-5"
            >
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-sm font-bold text-slate-900">Identitas Toko & Format Struk</h2>
                <p className="text-[11px] text-slate-500">
                  Perubahan otomatis berlaku untuk cetak Bluetooth, cetak biasa, dan struk WhatsApp.
                </p>
              </div>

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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Resto / Toko <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Misal: Warung Bakso Pak Budi"
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tagline (Opsional)
                  </label>
                  <input
                    type="text"
                    value={form.tagline}
                    onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                    placeholder="Misal: Cita Rasa Asli Nusantara"
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-300 rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nomor Telepon / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="Misal: +62 812-3456-7890"
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-300 rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Alamat Lengkap
                  </label>
                  <textarea
                    rows={2}
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder="Jl. Merdeka No. 123, Kota..."
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-300 rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Pesan Footer Utama
                  </label>
                  <input
                    type="text"
                    value={form.footerMessage}
                    onChange={(e) => setForm({ ...form, footerMessage: e.target.value })}
                    placeholder="Terima kasih atas kunjungan Anda!"
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-300 rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Pesan Footer Tambahan
                  </label>
                  <input
                    type="text"
                    value={form.footerSubMessage}
                    onChange={(e) => setForm({ ...form, footerSubMessage: e.target.value })}
                    placeholder="Simpan nota ini sebagai bukti pembayaran."
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-300 rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Media Sosial (Opsional)
                  </label>
                  <input
                    type="text"
                    value={form.socialMedia}
                    onChange={(e) => setForm({ ...form, socialMedia: e.target.value })}
                    placeholder="Misal: IG: @restokami"
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-300 rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Ukuran Kertas Thermal
                  </label>
                  <select
                    value={form.paperWidth}
                    onChange={(e) => setForm({ ...form, paperWidth: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  >
                    <option value={32}>58mm (32 karakter)</option>
                    <option value={42}>80mm (42 karakter)</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Zona Waktu Operasional
                  </label>
                  <select
                    value={form.timezone}
                    onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  >
                    <option value="Asia/Jakarta">WIB — Asia/Jakarta (UTC+7)</option>
                    <option value="Asia/Makassar">WITA — Asia/Makassar (UTC+8)</option>
                    <option value="Asia/Jayapura">WIT — Asia/Jayapura (UTC+9)</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md shadow-blue-500/20 flex items-center gap-2 transition disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      <span>Simpan Pengaturan</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Change Own Password Section */}
            <form
              onSubmit={handleChangePassword}
              className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4"
            >
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-amber-600" />
                  Ganti Password Akun Saya
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Disarankan segera mengganti password awal yang diberikan saat aktivasi akun.
                </p>
              </div>

              {pwFeedback && (
                <div
                  className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 border ${
                    pwFeedback.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : 'bg-rose-50 border-rose-200 text-rose-700'
                  }`}
                >
                  {pwFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{pwFeedback.text}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Password Saat Ini
                  </label>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Password Baru
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    minLength={6}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Konfirmasi Password Baru
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={6}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={changingPassword}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl flex items-center gap-2 transition disabled:opacity-50"
                >
                  {changingPassword ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Memperbarui...</span>
                    </>
                  ) : (
                    <>
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Perbarui Password</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Right Col: Live Thermal Receipt Preview */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm h-fit space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Printer className="w-4 h-4 text-blue-600" />
                <h3 className="text-xs font-bold text-slate-900">Pratinjau Struk Thermal</h3>
              </div>
              <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">
                {form.paperWidth === 42 ? '80mm (42 char)' : '58mm (32 char)'}
              </span>
            </div>

            <div className="p-3 bg-slate-100 rounded-xl border border-slate-200 flex justify-center">
              <div
                className={`bg-white p-4 rounded-lg border border-slate-200 shadow-xs font-mono text-[11px] text-slate-900 space-y-2.5 w-full ${
                  form.paperWidth === 42 ? 'max-w-[300px]' : 'max-w-[235px]'
                }`}
              >
                <div className="text-center border-b border-dashed border-slate-300 pb-2.5 space-y-0.5">
                  <div className="font-bold text-xs uppercase tracking-wide">
                    {form.name || 'NAMA RESTO'}
                  </div>
                  {form.tagline.trim() && (
                    <div className="text-[10px] text-slate-600">{form.tagline}</div>
                  )}
                  {form.address.trim() &&
                    wrapReceiptText(form.address, form.paperWidth).map((line, i) => (
                      <div key={i} className="text-[10px] text-slate-500">
                        {line}
                      </div>
                    ))}
                  {form.phone.trim() && (
                    <div className="text-[10px] text-slate-500">Telp: {form.phone}</div>
                  )}
                </div>

                <div className="text-[10px] space-y-0.5 border-b border-dashed border-slate-300 pb-2">
                  <div className="flex justify-between">
                    <span>No. Struk:</span>
                    <span className="font-bold">INV-0001-261225-0001</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Kasir:</span>
                    <span>Kasir Contoh</span>
                  </div>
                </div>

                <div className="space-y-1.5 border-b border-dashed border-slate-300 pb-2 text-[10px]">
                  <div>
                    <div className="font-bold">Menu Contoh 1 (Level 2)</div>
                    <div className="flex justify-between text-slate-700">
                      <span>1 x Rp 15.000</span>
                      <span className="font-bold">Rp 15.000</span>
                    </div>
                  </div>
                  <div>
                    <div className="font-bold">Es Teh Manis</div>
                    <div className="flex justify-between text-slate-700">
                      <span>2 x Rp 5.000</span>
                      <span className="font-bold">Rp 10.000</span>
                    </div>
                  </div>
                </div>

                <div className="flex justify-between font-bold text-xs">
                  <span>TOTAL:</span>
                  <span>Rp 25.000</span>
                </div>

                <div className="text-center pt-2 border-t border-dashed border-slate-300 text-[10px] text-slate-500 space-y-0.5">
                  {wrapReceiptText(form.footerMessage, form.paperWidth).map((line, i) => (
                    <p key={`p-fm-${i}`}>{line}</p>
                  ))}
                  {form.footerSubMessage.trim() &&
                    wrapReceiptText(form.footerSubMessage, form.paperWidth).map((line, i) => (
                      <p key={`p-sub-${i}`}>{line}</p>
                    ))}
                  {form.socialMedia.trim() && (
                    <p className="font-semibold text-slate-700">{form.socialMedia}</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
