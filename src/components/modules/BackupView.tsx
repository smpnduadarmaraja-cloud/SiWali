import React, { useState } from 'react';
import { Download, FileSpreadsheet, Upload } from 'lucide-react';
import type { WorkspaceData } from '../../types/index.ts';
import { backupFileSchema, getTodayIso } from '../../lib/validation.ts';
import { buildBackupPayload } from '../../lib/firestoreService.ts';
import { exportFullWorkbookExcel } from '../../lib/exportUtils.ts';
import { BTN_PRIMARY, BTN_SECONDARY, ConfirmDialog, PageHeader } from '../ui/Common.tsx';

interface ParsedPreview {
  raw: unknown;
  fileName: string;
  exportedAt: string;
  counts: {
    students: number;
    subjects: number;
    schedules: number;
    attendance: number;
    notes: number;
    violations: number;
    achievements: number;
    grades: number;
  };
}

export function BackupView({
  data,
  onRestore,
  notify,
}: {
  data: WorkspaceData;
  onRestore: (rawJson: unknown, mode: 'merge' | 'replace') => Promise<void>;
  notify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [preview, setPreview] = useState<ParsedPreview | null>(null);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const inventory = [
    { label: 'Data Siswa', count: data.students.length },
    { label: 'Absensi Harian', count: data.attendance.length },
    { label: 'Catatan Perkembangan', count: data.notes.length },
    { label: 'Pelanggaran & Pembinaan', count: data.violations.length },
    { label: 'Data Prestasi', count: data.achievements.length },
    { label: 'Mata Pelajaran', count: data.subjects.length },
    { label: 'Rekap Nilai', count: data.grades.length },
    { label: 'Jadwal Pelajaran', count: data.schedules.length },
  ];

  const handleDownloadJson = () => {
    const payload = buildBackupPayload(data);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slug = data.settings.className.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'kelas';
    a.href = url;
    a.download = `siwali_backup_${slug}_${getTodayIso()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('success', 'File backup JSON berhasil diunduh.');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      notify('error', 'Ukuran file backup maksimal 10 MB.');
      e.target.value = '';
      return;
    }
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const parsed = backupFileSchema.parse(json);
      setPreview({
        raw: parsed,
        fileName: file.name,
        exportedAt: parsed.exportedAt,
        counts: {
          students: parsed.data.students.length,
          subjects: parsed.data.subjects.length,
          schedules: parsed.data.schedules.length,
          attendance: parsed.data.attendance.length,
          notes: parsed.data.notes.length,
          violations: parsed.data.violations.length,
          achievements: parsed.data.achievements.length,
          grades: parsed.data.grades.length,
        },
      });
      notify('info', 'File backup valid. Periksa ringkasan sebelum memulihkan data.');
    } catch {
      setPreview(null);
      notify('error', 'Format file backup tidak valid. Gunakan file JSON hasil ekspor SiWali.');
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmRestore = async () => {
    if (!preview) return;
    setRestoring(true);
    try {
      await onRestore(preview.raw, restoreMode);
      setPreview(null);
      setConfirmOpen(false);
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Backup & Pemulihan Data"
        meta="Cadangkan seluruh data kelas ke file lokal atau pulihkan dari arsip JSON sebelumnya"
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Export / Backup */}
        <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-6">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              01. Cadangkan Data (Backup)
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
              Seluruh data Anda otomatis tersimpan online di database cloud. Lakukan unduh backup
              berkala sebagai arsip tambahan pada komputer atau Google Drive pribadi.
            </p>

            <dl className="mt-5 grid grid-cols-2 gap-x-6 divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {inventory.map((item) => (
                <div
                  key={item.label}
                  className="py-2.5 flex items-center justify-between border-b border-slate-100 dark:border-slate-800"
                >
                  <dt className="text-xs text-slate-600 dark:text-slate-400">{item.label}</dt>
                  <dd className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {item.count}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={handleDownloadJson} className={BTN_PRIMARY}>
              <Download className="w-4 h-4" />
              Unduh Backup JSON
            </button>
            <button
              type="button"
              onClick={() => void exportFullWorkbookExcel(data)}
              className={BTN_SECONDARY}
            >
              <FileSpreadsheet className="w-4 h-4" />
              Unduh Arsip Excel
            </button>
          </div>
        </section>

        {/* Restore */}
        <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-6">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              02. Pulihkan Data (Restore)
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
              Unggah file backup <span className="font-mono text-xs">.json</span> resmi dari
              SiWali. Setiap data akan divalidasi terlebih dahulu sebelum disimpan ke database.
            </p>

            <div className="mt-5">
              <label className="flex flex-col items-center justify-center gap-2 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl px-5 py-8 text-center hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer">
                <Upload className="w-5 h-5 text-slate-500" />
                <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  Pilih file backup JSON
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Maksimal 10 MB · Format SiWali v1
                </span>
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            {preview && (
              <div className="mt-5 pt-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Pratinjau: {preview.fileName}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                    Diekspor: {new Date(preview.exportedAt).toLocaleString('id-ID')}
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs tabular-nums">
                  <div className="p-2.5 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800">
                    <span className="text-slate-500 block">Siswa</span>
                    <span className="font-mono font-semibold">{preview.counts.students}</span>
                  </div>
                  <div className="p-2.5 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800">
                    <span className="text-slate-500 block">Absensi</span>
                    <span className="font-mono font-semibold">{preview.counts.attendance}</span>
                  </div>
                  <div className="p-2.5 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800">
                    <span className="text-slate-500 block">Nilai</span>
                    <span className="font-mono font-semibold">{preview.counts.grades}</span>
                  </div>
                  <div className="p-2.5 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800">
                    <span className="text-slate-500 block">Mapel</span>
                    <span className="font-mono font-semibold">{preview.counts.subjects}</span>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <p className="font-medium text-slate-700 dark:text-slate-300">Mode Pemulihan:</p>
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="restoreMode"
                      checked={restoreMode === 'merge'}
                      onChange={() => setRestoreMode('merge')}
                      className="mt-0.5"
                    />
                    <span>
                      <strong className="text-slate-900 dark:text-slate-100">
                        Gabung & Perbarui (Disarankan)
                      </strong>{' '}
                      — Menambahkan data baru dan memperbarui ID yang sama tanpa menghapus data lain.
                    </span>
                  </label>
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="restoreMode"
                      checked={restoreMode === 'replace'}
                      onChange={() => setRestoreMode('replace')}
                      className="mt-0.5"
                    />
                    <span>
                      <strong className="text-red-600 dark:text-red-400">Timpa Semua Data</strong> —
                      Menghapus seluruh data saat ini lalu menggantinya dengan isi file backup.
                    </span>
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmOpen(true)}
                    className={BTN_PRIMARY}
                  >
                    Jalankan Pemulihan
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreview(null)}
                    className={BTN_SECONDARY}
                  >
                    Batalkan
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title={restoreMode === 'replace' ? 'Timpa Seluruh Data Kelas?' : 'Pulihkan Data Backup?'}
        message={
          restoreMode === 'replace'
            ? 'Semua data siswa, absensi, nilai, catatan, pelanggaran, prestasi, dan jadwal yang ada saat ini akan dihapus dan diganti dengan isi file backup. Pastikan Anda sudah mengunduh backup terlebih dahulu.'
            : 'Data dari file backup akan digabungkan ke database kelas Anda. Lanjutkan?'
        }
        confirmLabel={restoreMode === 'replace' ? 'Ya, Timpa Semua' : 'Ya, Pulihkan'}
        danger={restoreMode === 'replace'}
        busy={restoring}
        onConfirm={() => void handleConfirmRestore()}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
