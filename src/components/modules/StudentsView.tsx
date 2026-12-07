import React, { useMemo, useState } from 'react';
import {
  Download,
  Eye,
  FileSpreadsheet,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  RELIGIONS,
  STUDENT_STATUSES,
  type Gender,
  type SchoolSettings,
  type Student,
  type StudentStatus,
} from '../../types/index.ts';
import { compressImageToDataUrl, formatDateId, studentInputSchema } from '../../lib/validation.ts';
import { exportStudentsExcel, exportStudentsPdf } from '../../lib/exportUtils.ts';
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  ConfirmDialog,
  EmptyState,
  INPUT_CLS,
  LABEL_CLS,
  Modal,
  PageHeader,
  StudentAvatar,
} from '../ui/Common.tsx';

type StudentFormState = Omit<Student, 'id' | 'ownerId'>;

const EMPTY_FORM: StudentFormState = {
  nis: '',
  nisn: '',
  fullName: '',
  gender: 'L',
  birthPlace: '',
  birthDate: '',
  religion: 'Islam',
  address: '',
  phone: '',
  photoUrl: '',
  status: 'Aktif',
  fatherName: '',
  fatherJob: '',
  fatherPhone: '',
  motherName: '',
  motherJob: '',
  motherPhone: '',
  guardianName: '',
  guardianPhone: '',
  parentAddress: '',
  notes: '',
};

export function StudentsView({
  settings,
  students,
  onSave,
  onDelete,
  onOpenReport,
  notify,
}: {
  settings: SchoolSettings;
  students: Student[];
  onSave: (input: StudentFormState, existingId?: string) => Promise<void>;
  onDelete: (student: Student) => Promise<void>;
  onOpenReport: (studentId: string) => void;
  notify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState<'ALL' | Gender>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | StudentStatus>('ALL');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [form, setForm] = useState<StudentFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [viewing, setViewing] = useState<Student | null>(null);
  const [deleting, setDeleting] = useState<Student | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (genderFilter !== 'ALL' && s.gender !== genderFilter) return false;
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        s.nisn.toLowerCase().includes(q) ||
        s.fatherName.toLowerCase().includes(q) ||
        s.motherName.toLowerCase().includes(q) ||
        s.address.toLowerCase().includes(q)
      );
    });
  }, [students, search, genderFilter, statusFilter]);

  const counts = useMemo(() => {
    const l = students.filter((s) => s.gender === 'L').length;
    const p = students.filter((s) => s.gender === 'P').length;
    return { total: students.length, l, p };
  }, [students]);

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (stu: Student) => {
    setEditing(stu);
    const { id: _id, ownerId: _o, ...rest } = stu;
    setForm(rest);
    setFormError(null);
    setFormOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const compressed = await compressImageToDataUrl(file, 200, 0.78);
      setForm((prev) => ({ ...prev, photoUrl: compressed }));
      notify('info', 'Foto siswa berhasil dikompresi dan siap disimpan.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal memproses foto.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = studentInputSchema.safeParse(form);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Periksa kembali isian formulir.');
      return;
    }
    // Check duplicate NIS locally
    const dup = students.find(
      (s) => s.nis.toLowerCase() === parsed.data.nis.toLowerCase() && s.id !== editing?.id
    );
    if (dup) {
      setFormError(`NIS ${parsed.data.nis} sudah digunakan oleh ${dup.fullName}.`);
      return;
    }

    setSaving(true);
    try {
      await onSave(parsed.data, editing?.id);
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan data siswa.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await onDelete(deleting);
      setDeleting(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Data Siswa"
        meta={`${counts.total} siswa terdaftar · ${counts.l} Laki-laki · ${counts.p} Perempuan · Kelas ${settings.className}`}
        actions={
          <>
            <button
              type="button"
              onClick={() => void exportStudentsPdf(settings, filtered)}
              disabled={filtered.length === 0}
              className={BTN_SECONDARY}
            >
              <Download className="w-4 h-4" />
              PDF
            </button>
            <button
              type="button"
              onClick={() => void exportStudentsExcel(settings, filtered)}
              disabled={filtered.length === 0}
              className={BTN_SECONDARY}
            >
              <FileSpreadsheet className="w-4 h-4" />
              Excel
            </button>
            <button type="button" onClick={openAdd} className={BTN_PRIMARY}>
              <Plus className="w-4 h-4" />
              Tambah Siswa
            </button>
          </>
        }
      />

      {/* Search & Segmented Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-5">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, NIS, NISN, orang tua, atau alamat..."
            className={`${INPUT_CLS} pl-9`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
            {(['ALL', 'L', 'P'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGenderFilter(g)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  genderFilter === g
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {g === 'ALL' ? 'Semua' : g === 'L' ? 'Laki-laki' : 'Perempuan'}
              </button>
            ))}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | StudentStatus)}
            aria-label="Filter status siswa"
            className="px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none"
          >
            <option value="ALL">Semua Status</option>
            {STUDENT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table or Empty */}
      {students.length === 0 ? (
        <EmptyState
          title="Belum ada data siswa"
          description="Tambahkan data siswa lengkap dengan NIS/NISN, foto, alamat, serta identitas orang tua/wali untuk mulai menggunakan absensi dan penilaian."
          actionLabel="Tambah Siswa Pertama"
          onAction={openAdd}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Siswa tidak ditemukan"
          description="Tidak ada siswa yang sesuai dengan kata kunci atau filter yang dipilih."
          actionLabel="Reset Filter"
          onAction={() => {
            setSearch('');
            setGenderFilter('ALL');
            setStatusFilter('ALL');
          }}
        />
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 w-12 text-center">No</th>
                  <th className="py-3 px-4">Siswa</th>
                  <th className="py-3 px-4">NIS / NISN</th>
                  <th className="py-3 px-4 w-16 text-center">L/P</th>
                  <th className="py-3 px-4">Tempat, Tgl Lahir</th>
                  <th className="py-3 px-4">Orang Tua / Kontak</th>
                  <th className="py-3 px-4 w-24">Status</th>
                  <th className="py-3 px-4 w-32 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {filtered.map((stu, idx) => (
                  <tr
                    key={stu.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 text-center font-mono text-xs text-slate-500 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <StudentAvatar
                          name={stu.fullName}
                          photoUrl={stu.photoUrl}
                          gender={stu.gender}
                        />
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => setViewing(stu)}
                            className="font-semibold text-slate-900 dark:text-slate-100 hover:underline text-left truncate block cursor-pointer"
                          >
                            {stu.fullName}
                          </button>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[240px]">
                            {stu.address || 'Alamat belum diisi'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums">
                      <div className="text-slate-900 dark:text-slate-100">{stu.nis}</div>
                      <div className="text-slate-400 dark:text-slate-500">{stu.nisn || '—'}</div>
                    </td>
                    <td className="py-3 px-4 text-center text-xs font-medium text-slate-700 dark:text-slate-300">
                      {stu.gender}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                      <div>{stu.birthPlace || '—'}</div>
                      <div className="text-slate-400 dark:text-slate-500 tabular-nums">
                        {stu.birthDate ? formatDateId(stu.birthDate) : '—'}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                      <div className="truncate max-w-[180px]">
                        {stu.fatherName || stu.motherName || stu.guardianName || '—'}
                      </div>
                      <div className="font-mono text-slate-400 dark:text-slate-500 tabular-nums">
                        {stu.fatherPhone || stu.motherPhone || stu.guardianPhone || stu.phone || '—'}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs font-medium">
                      <span
                        className={
                          stu.status === 'Aktif'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : stu.status === 'Pindah'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-slate-500 dark:text-slate-400'
                        }
                      >
                        {stu.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setViewing(stu)}
                          title="Lihat detail"
                          aria-label={`Detail ${stu.fullName}`}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(stu)}
                          title="Edit siswa"
                          aria-label={`Edit ${stu.fullName}`}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(stu)}
                          title="Hapus siswa"
                          aria-label={`Hapus ${stu.fullName}`}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-md text-slate-500 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Student Modal */}
      <Modal
        open={formOpen}
        title={editing ? 'Edit Data Siswa' : 'Tambah Siswa Baru'}
        subtitle={`Kelas ${settings.className} · ${settings.schoolName}`}
        onClose={() => setFormOpen(false)}
        size="xl"
      >
        <form onSubmit={handleSubmit} className="space-y-6">
          {formError && (
            <div
              role="alert"
              className="px-3.5 py-2.5 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg"
            >
              {formError}
            </div>
          )}

          {/* Photo upload row */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
            <StudentAvatar
              name={form.fullName || 'Siswa'}
              photoUrl={form.photoUrl}
              gender={form.gender}
              size="xl"
            />
            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Foto Siswa</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                JPG, PNG, atau WebP. Dikompresi otomatis agar tersimpan cepat di database online.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <label className={`${BTN_SECONDARY} text-xs py-1.5 px-3 cursor-pointer`}>
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingPhoto ? 'Memproses...' : 'Unggah Foto'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoUpload}
                    disabled={uploadingPhoto}
                    className="hidden"
                  />
                </label>
                {form.photoUrl && (
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, photoUrl: '' }))}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    Hapus Foto
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Section 1: Biodata */}
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
              01. Identitas Peserta Didik
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className={LABEL_CLS}>NIS *</label>
                <input
                  required
                  maxLength={30}
                  value={form.nis}
                  onChange={(e) => setForm({ ...form, nis: e.target.value })}
                  placeholder="Contoh: 2627001"
                  className={`${INPUT_CLS} font-mono`}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>NISN</label>
                <input
                  maxLength={30}
                  value={form.nisn}
                  onChange={(e) => setForm({ ...form, nisn: e.target.value })}
                  placeholder="10 digit NISN"
                  className={`${INPUT_CLS} font-mono`}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Status Siswa *</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as StudentStatus })}
                  className={INPUT_CLS}
                >
                  {STUDENT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className={LABEL_CLS}>Nama Lengkap *</label>
                <input
                  required
                  maxLength={140}
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="Nama lengkap sesuai ijazah / akta"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Jenis Kelamin *</label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value as Gender })}
                  className={INPUT_CLS}
                >
                  <option value="L">Laki-laki (L)</option>
                  <option value="P">Perempuan (P)</option>
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Tempat Lahir</label>
                <input
                  maxLength={80}
                  value={form.birthPlace}
                  onChange={(e) => setForm({ ...form, birthPlace: e.target.value })}
                  placeholder="Kota/Kabupaten"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Tanggal Lahir</label>
                <input
                  type="date"
                  value={form.birthDate}
                  onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Agama</label>
                <select
                  value={form.religion}
                  onChange={(e) => setForm({ ...form, religion: e.target.value })}
                  className={INPUT_CLS}
                >
                  {RELIGIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className={LABEL_CLS}>Alamat Tempat Tinggal</label>
                <input
                  maxLength={300}
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Jalan, RT/RW, Desa/Kelurahan, Kecamatan"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>No. HP Siswa</label>
                <input
                  maxLength={30}
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="08xxxxxxxxxx"
                  className={`${INPUT_CLS} font-mono`}
                />
              </div>
            </div>
          </div>

          {/* Section 2: Parent & Guardian */}
          <div className="pt-5 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
              02. Identitas Orang Tua / Wali
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className={LABEL_CLS}>Nama Ayah</label>
                <input
                  maxLength={120}
                  value={form.fatherName}
                  onChange={(e) => setForm({ ...form, fatherName: e.target.value })}
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Pekerjaan Ayah</label>
                <input
                  maxLength={80}
                  value={form.fatherJob}
                  onChange={(e) => setForm({ ...form, fatherJob: e.target.value })}
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>No. HP Ayah</label>
                <input
                  maxLength={30}
                  value={form.fatherPhone}
                  onChange={(e) => setForm({ ...form, fatherPhone: e.target.value })}
                  className={`${INPUT_CLS} font-mono`}
                />
              </div>

              <div>
                <label className={LABEL_CLS}>Nama Ibu</label>
                <input
                  maxLength={120}
                  value={form.motherName}
                  onChange={(e) => setForm({ ...form, motherName: e.target.value })}
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Pekerjaan Ibu</label>
                <input
                  maxLength={80}
                  value={form.motherJob}
                  onChange={(e) => setForm({ ...form, motherJob: e.target.value })}
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>No. HP Ibu</label>
                <input
                  maxLength={30}
                  value={form.motherPhone}
                  onChange={(e) => setForm({ ...form, motherPhone: e.target.value })}
                  className={`${INPUT_CLS} font-mono`}
                />
              </div>

              <div>
                <label className={LABEL_CLS}>Nama Wali (Opsional)</label>
                <input
                  maxLength={120}
                  value={form.guardianName}
                  onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>No. HP Wali</label>
                <input
                  maxLength={30}
                  value={form.guardianPhone}
                  onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })}
                  className={`${INPUT_CLS} font-mono`}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Alamat Orang Tua / Wali</label>
                <input
                  maxLength={300}
                  value={form.parentAddress}
                  onChange={(e) => setForm({ ...form, parentAddress: e.target.value })}
                  placeholder="Samakan jika serumah"
                  className={INPUT_CLS}
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
            <label className={LABEL_CLS}>Catatan Singkat Wali Kelas</label>
            <textarea
              rows={2}
              maxLength={500}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Minat bakat, kondisi kesehatan khusus, atau keterangan tambahan..."
              className={INPUT_CLS}
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className={BTN_SECONDARY}
              disabled={saving}
            >
              Batal
            </button>
            <button type="submit" className={BTN_PRIMARY} disabled={saving || uploadingPhoto}>
              {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Data Siswa'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Detail Modal */}
      <Modal
        open={Boolean(viewing)}
        title="Biodata Lengkap Siswa"
        subtitle={viewing ? `NIS ${viewing.nis}${viewing.nisn ? ` · NISN ${viewing.nisn}` : ''}` : ''}
        onClose={() => setViewing(null)}
        size="lg"
      >
        {viewing && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
              <StudentAvatar
                name={viewing.fullName}
                photoUrl={viewing.photoUrl}
                gender={viewing.gender}
                size="xl"
              />
              <div className="min-w-0 flex-1">
                <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  {viewing.fullName}
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  {viewing.gender === 'L' ? 'Laki-laki' : 'Perempuan'} · Kelas {settings.className}{' '}
                  · {viewing.status}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const id = viewing.id;
                  setViewing(null);
                  onOpenReport(id);
                }}
                className={BTN_PRIMARY}
              >
                Buka Laporan Siswa
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
              <div>
                <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3">
                  Data Pribadi
                </h4>
                <dl className="space-y-2.5">
                  <div>
                    <dt className="text-xs text-slate-400">NIS / NISN</dt>
                    <dd className="font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                      {viewing.nis} / {viewing.nisn || '-'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-400">Tempat, Tanggal Lahir</dt>
                    <dd className="text-slate-900 dark:text-slate-100">
                      {viewing.birthPlace || '-'}
                      {viewing.birthDate ? `, ${formatDateId(viewing.birthDate)}` : ''}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-400">Agama</dt>
                    <dd className="text-slate-900 dark:text-slate-100">{viewing.religion || '-'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-400">No. HP Siswa</dt>
                    <dd className="font-mono text-slate-900 dark:text-slate-100">
                      {viewing.phone || '-'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-400">Alamat</dt>
                    <dd className="text-slate-900 dark:text-slate-100">{viewing.address || '-'}</dd>
                  </div>
                </dl>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3">
                  Orang Tua / Wali
                </h4>
                <dl className="space-y-2.5">
                  <div>
                    <dt className="text-xs text-slate-400">Ayah</dt>
                    <dd className="text-slate-900 dark:text-slate-100">
                      {viewing.fatherName || '-'}
                      {viewing.fatherJob ? ` · ${viewing.fatherJob}` : ''}
                      {viewing.fatherPhone ? ` (${viewing.fatherPhone})` : ''}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-400">Ibu</dt>
                    <dd className="text-slate-900 dark:text-slate-100">
                      {viewing.motherName || '-'}
                      {viewing.motherJob ? ` · ${viewing.motherJob}` : ''}
                      {viewing.motherPhone ? ` (${viewing.motherPhone})` : ''}
                    </dd>
                  </div>
                  {(viewing.guardianName || viewing.guardianPhone) && (
                    <div>
                      <dt className="text-xs text-slate-400">Wali</dt>
                      <dd className="text-slate-900 dark:text-slate-100">
                        {viewing.guardianName || '-'}
                        {viewing.guardianPhone ? ` (${viewing.guardianPhone})` : ''}
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-xs text-slate-400">Alamat Orang Tua</dt>
                    <dd className="text-slate-900 dark:text-slate-100">
                      {viewing.parentAddress || viewing.address || '-'}
                    </dd>
                  </div>
                  {viewing.notes && (
                    <div>
                      <dt className="text-xs text-slate-400">Catatan</dt>
                      <dd className="text-slate-700 dark:text-slate-300">{viewing.notes}</dd>
                    </div>
                  )}
                </dl>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  const target = viewing;
                  setViewing(null);
                  openEdit(target);
                }}
                className={BTN_SECONDARY}
              >
                <Pencil className="w-4 h-4" />
                Edit Data
              </button>
              <button type="button" onClick={() => setViewing(null)} className={BTN_PRIMARY}>
                Tutup
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirm */}
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Hapus Data Siswa"
        message={
          deleting
            ? `Hapus "${deleting.fullName}" (NIS ${deleting.nis})? Seluruh riwayat absensi, nilai, catatan perkembangan, pelanggaran, dan prestasi milik siswa ini juga akan ikut terhapus permanen.`
            : ''
        }
        confirmLabel="Ya, Hapus Permanen"
        busy={deleteBusy}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
