import React, { useEffect, useState } from 'react';
import { Check, RotateCcw, Save, Upload } from 'lucide-react';
import {
  DEFAULT_LOGO_URL,
  SCHOOL_LEVELS,
  SEMESTERS,
  THEME_ACCENTS,
  type ColorMode,
  type SchoolLevel,
  type SchoolSettings,
  type SemesterType,
  type ThemeAccent,
} from '../../types/index.ts';
import { compressImageToDataUrl, settingsInputSchema } from '../../lib/validation.ts';
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  ConfirmDialog,
  INPUT_CLS,
  LABEL_CLS,
  PageHeader,
  SchoolLogo,
} from '../ui/Common.tsx';

type SettingsFormState = Omit<SchoolSettings, 'id' | 'ownerId'>;

export function SettingsView({
  settings,
  hasStudents,
  onSave,
  onPreviewTheme,
  onApplyPresetSubjects,
  onSeedSample,
  notify,
}: {
  settings: SchoolSettings;
  hasStudents: boolean;
  onSave: (input: SettingsFormState) => Promise<void>;
  onPreviewTheme: (accent: ThemeAccent, colorMode: ColorMode) => void;
  onApplyPresetSubjects: (level: SchoolLevel) => Promise<void>;
  onSeedSample: () => Promise<void>;
  notify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [form, setForm] = useState<SettingsFormState>(() => {
    const { id: _id, ownerId: _o, ...rest } = settings;
    return rest;
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [presetBusy, setPresetBusy] = useState(false);
  const [seedConfirm, setSeedConfirm] = useState(false);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    const { id: _id, ownerId: _o, ...rest } = settings;
    setForm(rest);
  }, [settings]);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const compressed = await compressImageToDataUrl(file, 220, 0.82);
      setForm((prev) => ({ ...prev, logoUrl: compressed }));
      notify('info', 'Logo sekolah siap disimpan. Klik Simpan Pengaturan.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal memproses logo.');
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = settingsInputSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Periksa kembali isian pengaturan.');
      return;
    }
    setSaving(true);
    try {
      await onSave(parsed.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Pengaturan Sekolah & Kelas"
        meta="Sesuaikan identitas sekolah, logo, jenjang, kelas, wali kelas, semester, tahun pelajaran, dan warna tampilan"
      />

      <form onSubmit={handleSubmit} className="space-y-6 max-w-4xl">
        {error && (
          <div
            role="alert"
            className="px-4 py-3 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl"
          >
            {error}
          </div>
        )}

        {/* Logo & Identitas Sekolah */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              01. Identitas & Logo Sekolah
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Ditampilkan pada sidebar, kop surat cetak A4, laporan PDF, dan header Excel.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
            <SchoolLogo src={form.logoUrl} schoolName={form.schoolName} size="lg" />
            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Logo Sekolah</p>
              <div className="flex flex-wrap items-center gap-2">
                <label className={`${BTN_SECONDARY} text-xs py-1.5 px-3 cursor-pointer`}>
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingLogo ? 'Memproses...' : 'Unggah Logo Baru'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleLogoUpload}
                    disabled={uploadingLogo}
                    className="hidden"
                  />
                </label>
                {form.logoUrl !== DEFAULT_LOGO_URL && (
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, logoUrl: DEFAULT_LOGO_URL }))}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Logo Default
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className={LABEL_CLS}>Nama Sekolah *</label>
              <input
                required
                maxLength={160}
                value={form.schoolName}
                onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Jenjang Pendidikan *</label>
              <select
                value={form.level}
                onChange={(e) => setForm({ ...form, level: e.target.value as SchoolLevel })}
                className={INPUT_CLS}
              >
                {SCHOOL_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>NPSN</label>
              <input
                maxLength={30}
                value={form.schoolNpsn}
                onChange={(e) => setForm({ ...form, schoolNpsn: e.target.value })}
                placeholder="8 digit NPSN"
                className={`${INPUT_CLS} font-mono`}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Kota / Kabupaten (untuk tanggal surat)</label>
              <input
                maxLength={80}
                value={form.cityName}
                onChange={(e) => setForm({ ...form, cityName: e.target.value })}
                placeholder="Contoh: Sumedang"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Telepon Sekolah</label>
              <input
                maxLength={40}
                value={form.schoolPhone}
                onChange={(e) => setForm({ ...form, schoolPhone: e.target.value })}
                className={`${INPUT_CLS} font-mono`}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLS}>Alamat Sekolah</label>
              <input
                maxLength={300}
                value={form.schoolAddress}
                onChange={(e) => setForm({ ...form, schoolAddress: e.target.value })}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Email Sekolah</label>
              <input
                type="email"
                maxLength={160}
                value={form.schoolEmail}
                onChange={(e) => setForm({ ...form, schoolEmail: e.target.value })}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Nama Kepala Sekolah</label>
              <input
                maxLength={120}
                value={form.principalName}
                onChange={(e) => setForm({ ...form, principalName: e.target.value })}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>NIP Kepala Sekolah</label>
              <input
                maxLength={40}
                value={form.principalNip}
                onChange={(e) => setForm({ ...form, principalNip: e.target.value })}
                className={`${INPUT_CLS} font-mono`}
              />
            </div>
          </div>
        </section>

        {/* Kelas, Wali Kelas & Periode */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              02. Kelas, Wali Kelas & Tahun Pelajaran
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Menentukan periode aktif untuk pengisian absensi harian, rekap nilai, dan laporan.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className={LABEL_CLS}>Nama Kelas *</label>
              <input
                required
                maxLength={60}
                value={form.className}
                onChange={(e) => setForm({ ...form, className: e.target.value })}
                placeholder="Contoh: VII-A / X RPL 1"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Semester Aktif *</label>
              <select
                value={form.semester}
                onChange={(e) => setForm({ ...form, semester: e.target.value as SemesterType })}
                className={INPUT_CLS}
              >
                {SEMESTERS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Tahun Pelajaran * (YYYY/YYYY)</label>
              <input
                required
                maxLength={9}
                value={form.academicYear}
                onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
                placeholder="2026/2027"
                className={`${INPUT_CLS} font-mono`}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLS}>Nama Wali Kelas *</label>
              <input
                required
                maxLength={120}
                value={form.teacherName}
                onChange={(e) => setForm({ ...form, teacherName: e.target.value })}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>NIP / NUPTK Wali Kelas</label>
              <input
                maxLength={40}
                value={form.teacherNip}
                onChange={(e) => setForm({ ...form, teacherNip: e.target.value })}
                className={`${INPUT_CLS} font-mono`}
              />
            </div>
          </div>
        </section>

        {/* Tema & Warna */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              03. Warna Tampilan & Mode Tema
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Pilih warna aksen yang sesuai dengan identitas sekolah Anda.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {THEME_ACCENTS.map((item) => {
              const active = form.themeAccent === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setForm({ ...form, themeAccent: item.id });
                    onPreviewTheme(item.id, form.colorMode);
                  }}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border text-left text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-slate-900 dark:border-slate-100 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <span
                    className="w-5 h-5 rounded-md flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: item.swatch }}
                  >
                    {active && <Check className="w-3.5 h-3.5" />}
                  </span>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="pt-2">
            <p className={LABEL_CLS}>Mode Tampilan</p>
            <div className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
              {(
                [
                  ['light', 'Mode Terang'],
                  ['dark', 'Mode Gelap'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setForm({ ...form, colorMode: mode });
                    onPreviewTheme(form.themeAccent, mode);
                  }}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    form.colorMode === mode
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </section>

        <div className="flex items-center justify-end gap-3">
          <button type="submit" disabled={saving || uploadingLogo} className={BTN_PRIMARY}>
            <Save className="w-4 h-4" />
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </div>

        {/* Quick Class Helpers */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              04. Bantuan Cepat Isi Data
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Tambahkan paket mata pelajaran standar atau muat 6 data contoh untuk uji coba.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={presetBusy}
              onClick={async () => {
                setPresetBusy(true);
                try {
                  await onApplyPresetSubjects(form.level);
                } finally {
                  setPresetBusy(false);
                }
              }}
              className={BTN_SECONDARY}
            >
              {presetBusy ? 'Menambahkan...' : `Tambah Paket Mapel ${form.level}`}
            </button>
            {!hasStudents && (
              <button
                type="button"
                onClick={() => setSeedConfirm(true)}
                className={BTN_SECONDARY}
              >
                Muat Data Contoh (6 Siswa)
              </button>
            )}
          </div>
        </section>
      </form>

      <ConfirmDialog
        open={seedConfirm}
        title="Muat Data Contoh?"
        message="Akan ditambahkan 6 data siswa contoh beserta mata pelajaran, jadwal pelajaran, absensi 5 hari terakhir, nilai, catatan perkembangan, dan prestasi ke database Anda. Semua data tersebut dapat diedit atau dihapus kapan saja."
        confirmLabel="Ya, Muat Data Contoh"
        danger={false}
        busy={seeding}
        onConfirm={async () => {
          setSeeding(true);
          try {
            await onSeedSample();
            setSeedConfirm(false);
          } finally {
            setSeeding(false);
          }
        }}
        onCancel={() => setSeedConfirm(false)}
      />
    </div>
  );
}
