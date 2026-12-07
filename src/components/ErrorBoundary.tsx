import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isQuota: boolean;
  isPermission: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      isQuota: false,
      isPermission: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error?.message || 'Terjadi kesalahan yang tidak terduga.';
    const lower = raw.toLowerCase();
    const isQuota = lower.includes('quota exceeded') || lower.includes('resource-exhausted');
    const isPermission = lower.includes('permission') || lower.includes('insufficient');
    let friendly = raw;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.error === 'string') {
        friendly = `${parsed.error} (Operasi: ${parsed.operationType || '-'}, Jalur: ${parsed.path || '-'})`;
      }
    } catch {
      // Plain error string
    }
    return {
      hasError: true,
      errorMessage: friendly,
      isQuota,
      isPermission,
    };
  }

  override componentDidCatch(error: Error) {
    console.error('Uncaught application error:', error);
  }

  override render() {
    if (!this.state.hasError) return this.props.children;

    const upgradeUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;

    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8">
          <div className="w-11 h-11 rounded-lg bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 flex items-center justify-center mb-4">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-2">
            {this.state.isQuota
              ? 'Batas Kuota Harian Tercapai'
              : this.state.isPermission
                ? 'Akses Ditolak'
                : 'Terjadi Kendala Aplikasi'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-4">
            {this.state.isQuota
              ? 'Kuota harian layanan database telah habis dan akan diperbarui kembali pada tengah malam waktu Pasifik. Anda juga dapat memeriksa paket penggunaan di Firebase Console.'
              : this.state.isPermission
                ? 'Sesi Anda tidak memiliki izin untuk operasi tersebut. Pastikan Anda masuk menggunakan akun Google terverifikasi.'
                : 'Mohon muat ulang halaman untuk mencoba kembali. Data yang sudah tersimpan tetap aman.'}
          </p>
          <p className="text-xs font-mono text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3 mb-5 break-words">
            {this.state.errorMessage}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-accent rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Muat Ulang
            </button>
            {this.state.isQuota && (
              <a
                href={upgradeUrl}
                target="_blank"
                rel="noreferrer"
                className="text-sm font-medium text-accent hover:underline"
              >
                Buka Pengaturan Kuota Firebase
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }
}
