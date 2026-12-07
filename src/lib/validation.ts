import { z } from 'zod';
import type { GradePredicate } from '../types/index.ts';

export const ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;
export const ISO_DATE_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
export const ISO_MONTH_PATTERN = /^[0-9]{4}-[0-9]{2}$/;
export const ACADEMIC_YEAR_PATTERN = /^[0-9]{4}\/[0-9]{4}$/;
export const TIME_PATTERN = /^[0-2][0-9]:[0-5][0-9]$/;

export function isSafeImageUrl(val: string): boolean {
  if (!val) return true;
  if (val.length > 60000) return false;
  if (/^\/src\/assets\/images\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(val)) return true;
  if (/^https:\/\/[^\s]+$/.test(val)) return true;
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(val)) return true;
  return false;
}

const safeImageSchema = z
  .string()
  .max(60000, 'Ukuran gambar terlalu besar (maksimal ~45KB setelah kompresi)')
  .refine(isSafeImageUrl, 'URL gambar tidak valid atau format tidak didukung (gunakan JPG/PNG/WebP)');

const scoreSchema = z.number().min(0, 'Nilai minimal 0').max(100, 'Nilai maksimal 100');

export const settingsInputSchema = z.object({
  schoolName: z.string().trim().min(1, 'Nama sekolah wajib diisi').max(160),
  schoolNpsn: z.string().trim().max(30),
  schoolAddress: z.string().trim().max(300),
  schoolPhone: z.string().trim().max(40),
  schoolEmail: z.string().trim().max(160),
  cityName: z.string().trim().max(80),
  principalName: z.string().trim().max(120),
  principalNip: z.string().trim().max(40),
  logoUrl: safeImageSchema,
  level: z.enum(['PAUD', 'TK', 'SD', 'SMP', 'SMA', 'SMK']),
  className: z.string().trim().min(1, 'Nama kelas wajib diisi').max(60),
  teacherName: z.string().trim().min(1, 'Nama wali kelas wajib diisi').max(120),
  teacherNip: z.string().trim().max(40),
  semester: z.enum(['Ganjil', 'Genap']),
  academicYear: z
    .string()
    .trim()
    .regex(ACADEMIC_YEAR_PATTERN, 'Format tahun pelajaran harus YYYY/YYYY, mis. 2026/2027'),
  themeAccent: z.enum(['navy', 'emerald', 'slate', 'indigo', 'teal', 'amber']),
  colorMode: z.enum(['light', 'dark']),
});

export const studentInputSchema = z.object({
  nis: z.string().trim().min(1, 'NIS wajib diisi').max(30),
  nisn: z.string().trim().max(30),
  fullName: z.string().trim().min(1, 'Nama lengkap wajib diisi').max(140),
  gender: z.enum(['L', 'P']),
  birthPlace: z.string().trim().max(80),
  birthDate: z
    .string()
    .trim()
    .refine((v) => v === '' || ISO_DATE_PATTERN.test(v), 'Format tanggal lahir YYYY-MM-DD'),
  religion: z.string().trim().max(40),
  address: z.string().trim().max(300),
  phone: z.string().trim().max(30),
  photoUrl: safeImageSchema,
  status: z.enum(['Aktif', 'Pindah', 'Lulus', 'Nonaktif']),
  fatherName: z.string().trim().max(120),
  fatherJob: z.string().trim().max(80),
  fatherPhone: z.string().trim().max(30),
  motherName: z.string().trim().max(120),
  motherJob: z.string().trim().max(80),
  motherPhone: z.string().trim().max(30),
  guardianName: z.string().trim().max(120),
  guardianPhone: z.string().trim().max(30),
  parentAddress: z.string().trim().max(300),
  notes: z.string().trim().max(500),
});

export const attendanceInputSchema = z.object({
  studentId: z.string().regex(ID_PATTERN),
  date: z.string().regex(ISO_DATE_PATTERN),
  month: z.string().regex(ISO_MONTH_PATTERN),
  semester: z.enum(['Ganjil', 'Genap']),
  academicYear: z.string().regex(ACADEMIC_YEAR_PATTERN),
  status: z.enum(['Hadir', 'Sakit', 'Izin', 'Alpa']),
  note: z.string().trim().max(240),
});

export const noteInputSchema = z.object({
  studentId: z.string().regex(ID_PATTERN, 'Pilih siswa terlebih dahulu'),
  date: z.string().regex(ISO_DATE_PATTERN, 'Tanggal wajib diisi'),
  category: z.enum(['Akademik', 'Perilaku', 'Sosial', 'Emosional', 'Kehadiran', 'Lainnya']),
  title: z.string().trim().min(1, 'Judul catatan wajib diisi').max(160),
  description: z.string().trim().min(1, 'Uraian catatan wajib diisi').max(1500),
  followUp: z.string().trim().max(600),
  semester: z.enum(['Ganjil', 'Genap']),
  academicYear: z.string().regex(ACADEMIC_YEAR_PATTERN),
});

export const violationInputSchema = z.object({
  studentId: z.string().regex(ID_PATTERN, 'Pilih siswa terlebih dahulu'),
  date: z.string().regex(ISO_DATE_PATTERN, 'Tanggal wajib diisi'),
  violationType: z.string().trim().min(1, 'Jenis pelanggaran wajib diisi').max(160),
  severity: z.enum(['Ringan', 'Sedang', 'Berat']),
  points: scoreSchema,
  description: z.string().trim().min(1, 'Kronologi/keterangan wajib diisi').max(1200),
  coachingAction: z.string().trim().max(800),
  parentNotified: z.boolean(),
  status: z.enum(['Baru', 'Dalam Pembinaan', 'Selesai']),
  semester: z.enum(['Ganjil', 'Genap']),
  academicYear: z.string().regex(ACADEMIC_YEAR_PATTERN),
});

export const achievementInputSchema = z.object({
  studentId: z.string().regex(ID_PATTERN, 'Pilih siswa terlebih dahulu'),
  date: z.string().regex(ISO_DATE_PATTERN, 'Tanggal wajib diisi'),
  category: z.enum(['Akademik', 'Nonakademik']),
  title: z.string().trim().min(1, 'Nama lomba/prestasi wajib diisi').max(180),
  level: z.enum(['Sekolah', 'Kecamatan', 'Kabupaten/Kota', 'Provinsi', 'Nasional', 'Internasional']),
  rank: z.string().trim().min(1, 'Peringkat/capaian wajib diisi').max(80),
  organizer: z.string().trim().max(160),
  description: z.string().trim().max(800),
  semester: z.enum(['Ganjil', 'Genap']),
  academicYear: z.string().regex(ACADEMIC_YEAR_PATTERN),
});

export const subjectInputSchema = z.object({
  code: z.string().trim().min(1, 'Kode mapel wajib diisi').max(16),
  name: z.string().trim().min(1, 'Nama mata pelajaran wajib diisi').max(100),
  teacherName: z.string().trim().max(120),
  kkm: scoreSchema,
  category: z.enum(['Wajib', 'Muatan Lokal', 'Pilihan', 'Kejuruan']),
  sortOrder: z.number().min(0).max(500),
});

export const gradeInputSchema = z.object({
  studentId: z.string().regex(ID_PATTERN),
  subjectId: z.string().regex(ID_PATTERN),
  semester: z.enum(['Ganjil', 'Genap']),
  academicYear: z.string().regex(ACADEMIC_YEAR_PATTERN),
  dailyAvg: scoreSchema,
  assignmentAvg: scoreSchema,
  midterm: scoreSchema,
  finalExam: scoreSchema,
  practical: scoreSchema,
  finalScore: scoreSchema,
  predicate: z.enum(['A', 'B', 'C', 'D']),
  description: z.string().trim().max(400),
});

export const scheduleInputSchema = z.object({
  day: z.enum(['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']),
  periodNumber: z.number().int().min(1).max(15),
  startTime: z.string().regex(TIME_PATTERN, 'Format jam HH:MM'),
  endTime: z.string().regex(TIME_PATTERN, 'Format jam HH:MM'),
  subjectId: z
    .string()
    .max(128)
    .refine((v) => v === '' || ID_PATTERN.test(v), 'ID mapel tidak valid'),
  subjectName: z.string().trim().min(1, 'Nama pelajaran/kegiatan wajib diisi').max(100),
  teacherName: z.string().trim().max(120),
  room: z.string().trim().max(60),
  isBreak: z.boolean(),
  notes: z.string().trim().max(200),
});

export const backupFileSchema = z.object({
  app: z.literal('SiWali'),
  version: z.literal(1),
  exportedAt: z.string(),
  data: z.object({
    settings: settingsInputSchema.optional(),
    students: z
      .array(studentInputSchema.extend({ id: z.string().regex(ID_PATTERN) }))
      .max(200),
    subjects: z
      .array(subjectInputSchema.extend({ id: z.string().regex(ID_PATTERN) }))
      .max(100),
    schedules: z
      .array(scheduleInputSchema.extend({ id: z.string().regex(ID_PATTERN) }))
      .max(200),
    attendance: z
      .array(attendanceInputSchema.extend({ id: z.string().regex(ID_PATTERN) }))
      .max(2000),
    notes: z
      .array(noteInputSchema.extend({ id: z.string().regex(ID_PATTERN) }))
      .max(1000),
    violations: z
      .array(violationInputSchema.extend({ id: z.string().regex(ID_PATTERN) }))
      .max(1000),
    achievements: z
      .array(achievementInputSchema.extend({ id: z.string().regex(ID_PATTERN) }))
      .max(1000),
    grades: z
      .array(gradeInputSchema.extend({ id: z.string().regex(ID_PATTERN) }))
      .max(2000),
  }),
});

export function computeFinalScore(parts: {
  dailyAvg: number;
  assignmentAvg: number;
  midterm: number;
  finalExam: number;
  practical: number;
}): number {
  // Bobot standar: UH 25%, Tugas 20%, STS/PTS 20%, SAS/PAS 25%, Praktik 10%
  const active =
    parts.practical > 0
      ? parts.dailyAvg * 0.25 +
        parts.assignmentAvg * 0.2 +
        parts.midterm * 0.2 +
        parts.finalExam * 0.25 +
        parts.practical * 0.1
      : parts.dailyAvg * 0.3 +
        parts.assignmentAvg * 0.2 +
        parts.midterm * 0.2 +
        parts.finalExam * 0.3;
  return Math.round(Math.min(100, Math.max(0, active)) * 10) / 10;
}

export function computePredicate(score: number, kkm = 75): GradePredicate {
  if (score >= 90) return 'A';
  if (score >= Math.max(80, kkm + 5)) return 'B';
  if (score >= kkm) return 'C';
  return 'D';
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthIso(): string {
  return getTodayIso().slice(0, 7);
}

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function formatDateId(iso: string): string {
  if (!iso || !ISO_DATE_PATTERN.test(iso)) return '-';
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTH_NAMES_ID[(m || 1) - 1]} ${y}`;
}

export function formatMonthId(isoMonth: string): string {
  if (!isoMonth || !ISO_MONTH_PATTERN.test(isoMonth)) return isoMonth || '-';
  const [y, m] = isoMonth.split('-').map(Number);
  return `${MONTH_NAMES_ID[(m || 1) - 1]} ${y}`;
}

export function getTodayDayNameId(): string {
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  return days[new Date().getDay()];
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'S';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export async function compressImageToDataUrl(
  file: File,
  maxSize = 200,
  quality = 0.78
): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Format file harus JPG, PNG, atau WebP.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Ukuran file sumber maksimal 5 MB.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('File bukan gambar yang valid.'));
    el.src = dataUrl;
  });

  const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Browser tidak mendukung pemrosesan gambar.');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  let q = quality;
  let result = canvas.toDataURL('image/jpeg', q);
  while (result.length > 52000 && q > 0.35) {
    q -= 0.1;
    result = canvas.toDataURL('image/jpeg', q);
  }
  if (result.length > 58000) {
    throw new Error('Gambar masih terlalu besar setelah kompresi. Gunakan foto yang lebih kecil.');
  }
  return result;
}
