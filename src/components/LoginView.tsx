import { useState } from 'react';
import { DEFAULT_LOGO_URL, LOGIN_BACKDROP_URL } from '../types/index.ts';
import { SchoolLogo } from './ui/Common.tsx';

export function LoginView({
  onSignIn,
  signingIn,
  error,
}: {
  onSignIn: () => Promise<void>;
  signingIn: boolean;
  error: string | null;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
      {/* Clean single-row header */}
      <header className="w-full max-w-7xl mx-auto px-6 py-5 flex items-center justify-between gap-8">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <SchoolLogo src={DEFAULT_LOGO_URL} schoolName="SiWali" size="sm" />
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
            SiWali
          </span>
        </div>
        <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
          PAUD · TK · SD · SMP · SMA · SMK
        </span>
      </header>

      {/* Balanced 2-column split */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-6 pb-12 pt-4 lg:pt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center py-4 lg:py-8">
          <p className="text-xs font-medium text-accent mb-3">
            Sistem Administrasi Wali Kelas
          </p>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.15] max-w-xl">
            Buku induk, absensi, nilai, dan laporan kelas dalam satu ruang kerja.
          </h1>
          <p className="mt-4 text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-lg">
            Kelola seluruh dokumen wali kelas secara rapi dan tersimpan otomatis di cloud.
            Akses dari ponsel maupun komputer, lalu cetak laporan PDF dan Excel dengan kop
            surat sekolah Anda.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-3">
            <button
              type="button"
              onClick={() => void onSignIn()}
              disabled={signingIn}
              className="inline-flex items-center justify-center gap-3 px-6 py-3 text-sm font-semibold text-white bg-accent rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.24-.94 2.29-2 3v2.49h3.23c1.89-1.74 2.98-4.3 2.98-7.35 0-.7-.06-1.39-.17-2.06z"
                  opacity="0.95"
                />
                <path
                  fill="currentColor"
                  d="M12.17 22c2.7 0 4.96-.9 6.62-2.43l-3.23-2.49c-.9.6-2.04.96-3.39.96-2.61 0-4.82-1.76-5.61-4.13H3.22v2.57C4.87 19.76 8.26 22 12.17 22z"
                  opacity="0.85"
                />
                <path
                  fill="currentColor"
                  d="M6.56 13.91a5.98 5.98 0 0 1 0-3.82V7.52H3.22a10.01 10.01 0 0 0 0 8.96l3.34-2.57z"
                  opacity="0.75"
                />
                <path
                  fill="currentColor"
                  d="M12.17 5.96c1.47 0 2.79.5 3.83 1.5l2.87-2.87C17.12 2.96 14.87 2 12.17 2 8.26 2 4.87 4.24 3.22 7.52l3.34 2.57c.79-2.37 3-4.13 5.61-4.13z"
                />
              </svg>
              {signingIn ? 'Menghubungkan akun...' : 'Masuk dengan Google'}
            </button>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Data tersimpan privat per akun wali kelas
            </span>
          </div>

          {error && (
            <p className="mt-4 text-sm text-red-600 dark:text-red-400 max-w-lg" role="alert">
              {error}
            </p>
          )}

          {/* Clean unboxed feature directory separated by hairlines */}
          <div className="mt-10 pt-8 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5 max-w-xl">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                01. Data Siswa & Kehadiran
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                Biodata lengkap dengan foto dan orang tua, absensi harian cepat, serta rekap
                bulanan dan semester.
              </p>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                02. Pembinaan & Prestasi
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                Catat perkembangan akademik, perilaku, poin pelanggaran, tindak lanjut, dan
                capaian lomba.
              </p>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                03. Leger Nilai & Jadwal
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                Hitung otomatis nilai akhir, predikat, ketuntasan KKM, peringkat kelas, dan
                jadwal mingguan.
              </p>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                04. Cetak PDF, Excel & Backup
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                Unduh laporan resmi berkop sekolah, ekspor buku kerja Excel, dan cadangkan data
                kapan saja.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 min-h-[300px] lg:min-h-[540px] bg-slate-200 dark:bg-slate-900">
          {!imgFailed ? (
            <img
              src={LOGIN_BACKDROP_URL}
              alt="Suasana ruang kelas dan meja kerja wali kelas yang terang dan rapi"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover lg:absolute lg:inset-0"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center p-8 text-slate-500 text-sm">
              SiWali — Ruang Kerja Administrasi Wali Kelas
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent p-6 sm:p-8 text-white">
            <p className="text-xs text-slate-200">
              Fleksibel untuk seluruh jenjang · Kustomisasi nama, logo & warna sekolah
            </p>
            <p className="font-display text-lg font-semibold mt-1">
              Siap digunakan di komputer sekolah maupun ponsel pribadi.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
