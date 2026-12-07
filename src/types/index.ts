export type SchoolLevel = 'PAUD' | 'TK' | 'SD' | 'SMP' | 'SMA' | 'SMK';
export type SemesterType = 'Ganjil' | 'Genap';
export type ThemeAccent = 'navy' | 'emerald' | 'slate' | 'indigo' | 'teal' | 'amber';
export type ColorMode = 'light' | 'dark';
export type Gender = 'L' | 'P';
export type StudentStatus = 'Aktif' | 'Pindah' | 'Lulus' | 'Nonaktif';
export type AttendanceStatus = 'Hadir' | 'Sakit' | 'Izin' | 'Alpa';
export type NoteCategory = 'Akademik' | 'Perilaku' | 'Sosial' | 'Emosional' | 'Kehadiran' | 'Lainnya';
export type ViolationSeverity = 'Ringan' | 'Sedang' | 'Berat';
export type ViolationStatus = 'Baru' | 'Dalam Pembinaan' | 'Selesai';
export type AchievementCategory = 'Akademik' | 'Nonakademik';
export type AchievementLevel =
  | 'Sekolah'
  | 'Kecamatan'
  | 'Kabupaten/Kota'
  | 'Provinsi'
  | 'Nasional'
  | 'Internasional';
export type SubjectCategory = 'Wajib' | 'Muatan Lokal' | 'Pilihan' | 'Kejuruan';
export type GradePredicate = 'A' | 'B' | 'C' | 'D';
export type DayOfWeek = 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat' | 'Sabtu';

export type NavSection =
  | 'dashboard'
  | 'students'
  | 'attendance'
  | 'attendance-recap'
  | 'notes'
  | 'violations'
  | 'achievements'
  | 'grades'
  | 'schedule'
  | 'reports'
  | 'backup'
  | 'settings';

export interface SchoolSettings {
  id: string;
  ownerId: string;
  schoolName: string;
  schoolNpsn: string;
  schoolAddress: string;
  schoolPhone: string;
  schoolEmail: string;
  cityName: string;
  principalName: string;
  principalNip: string;
  logoUrl: string;
  level: SchoolLevel;
  className: string;
  teacherName: string;
  teacherNip: string;
  semester: SemesterType;
  academicYear: string;
  themeAccent: ThemeAccent;
  colorMode: ColorMode;
}

export interface Student {
  id: string;
  ownerId: string;
  nis: string;
  nisn: string;
  fullName: string;
  gender: Gender;
  birthPlace: string;
  birthDate: string; // YYYY-MM-DD
  religion: string;
  address: string;
  phone: string;
  photoUrl: string;
  status: StudentStatus;
  fatherName: string;
  fatherJob: string;
  fatherPhone: string;
  motherName: string;
  motherJob: string;
  motherPhone: string;
  guardianName: string;
  guardianPhone: string;
  parentAddress: string;
  notes: string;
}

export interface AttendanceRecord {
  id: string; // YYYY-MM-DD_studentId
  ownerId: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  month: string; // YYYY-MM
  semester: SemesterType;
  academicYear: string;
  status: AttendanceStatus;
  note: string;
}

export interface DevelopmentNote {
  id: string;
  ownerId: string;
  studentId: string;
  date: string;
  category: NoteCategory;
  title: string;
  description: string;
  followUp: string;
  semester: SemesterType;
  academicYear: string;
}

export interface ViolationRecord {
  id: string;
  ownerId: string;
  studentId: string;
  date: string;
  violationType: string;
  severity: ViolationSeverity;
  points: number;
  description: string;
  coachingAction: string;
  parentNotified: boolean;
  status: ViolationStatus;
  semester: SemesterType;
  academicYear: string;
}

export interface AchievementRecord {
  id: string;
  ownerId: string;
  studentId: string;
  date: string;
  category: AchievementCategory;
  title: string;
  level: AchievementLevel;
  rank: string;
  organizer: string;
  description: string;
  semester: SemesterType;
  academicYear: string;
}

export interface Subject {
  id: string;
  ownerId: string;
  code: string;
  name: string;
  teacherName: string;
  kkm: number;
  category: SubjectCategory;
  sortOrder: number;
}

export interface GradeRecord {
  id: string;
  ownerId: string;
  studentId: string;
  subjectId: string;
  semester: SemesterType;
  academicYear: string;
  dailyAvg: number;
  assignmentAvg: number;
  midterm: number;
  finalExam: number;
  practical: number;
  finalScore: number;
  predicate: GradePredicate;
  description: string;
}

export interface ScheduleSlot {
  id: string;
  ownerId: string;
  day: DayOfWeek;
  periodNumber: number;
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  subjectId: string;
  subjectName: string;
  teacherName: string;
  room: string;
  isBreak: boolean;
  notes: string;
}

export interface WorkspaceData {
  settings: SchoolSettings;
  students: Student[];
  attendance: AttendanceRecord[];
  notes: DevelopmentNote[];
  violations: ViolationRecord[];
  achievements: AchievementRecord[];
  subjects: Subject[];
  grades: GradeRecord[];
  schedules: ScheduleSlot[];
}

export const DEFAULT_LOGO_URL = '/src/assets/images/school_crest_default_1796644378846.jpg';
export const LOGIN_BACKDROP_URL = '/src/assets/images/login_campus_backdrop_1796644381183.jpg';

export const SCHOOL_LEVELS: SchoolLevel[] = ['PAUD', 'TK', 'SD', 'SMP', 'SMA', 'SMK'];
export const SEMESTERS: SemesterType[] = ['Ganjil', 'Genap'];
export const STUDENT_STATUSES: StudentStatus[] = ['Aktif', 'Pindah', 'Lulus', 'Nonaktif'];
export const ATTENDANCE_STATUSES: AttendanceStatus[] = ['Hadir', 'Sakit', 'Izin', 'Alpa'];
export const NOTE_CATEGORIES: NoteCategory[] = [
  'Akademik',
  'Perilaku',
  'Sosial',
  'Emosional',
  'Kehadiran',
  'Lainnya',
];
export const VIOLATION_SEVERITIES: ViolationSeverity[] = ['Ringan', 'Sedang', 'Berat'];
export const VIOLATION_STATUSES: ViolationStatus[] = ['Baru', 'Dalam Pembinaan', 'Selesai'];
export const ACHIEVEMENT_CATEGORIES: AchievementCategory[] = ['Akademik', 'Nonakademik'];
export const ACHIEVEMENT_LEVELS: AchievementLevel[] = [
  'Sekolah',
  'Kecamatan',
  'Kabupaten/Kota',
  'Provinsi',
  'Nasional',
  'Internasional',
];
export const SUBJECT_CATEGORIES: SubjectCategory[] = ['Wajib', 'Muatan Lokal', 'Pilihan', 'Kejuruan'];
export const DAYS_OF_WEEK: DayOfWeek[] = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const RELIGIONS = ['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu', 'Lainnya'];

export const THEME_ACCENTS: { id: ThemeAccent; label: string; swatch: string }[] = [
  { id: 'navy', label: 'Navy Nusantara', swatch: '#1e3a5f' },
  { id: 'emerald', label: 'Zamrud Akademik', swatch: '#0f6b4f' },
  { id: 'slate', label: 'Slate Profesional', swatch: '#1e293b' },
  { id: 'indigo', label: 'Indigo Cendekia', swatch: '#3730a3' },
  { id: 'teal', label: 'Teal Bahari', swatch: '#0f6a73' },
  { id: 'amber', label: 'Amber Klasik', swatch: '#92400e' },
];

export const DEFAULT_SUBJECTS_BY_LEVEL: Record<
  SchoolLevel,
  Array<{ code: string; name: string; kkm: number; category: SubjectCategory }>
> = {
  PAUD: [
    { code: 'NAM', name: 'Nilai Agama dan Budi Pekerti', kkm: 75, category: 'Wajib' },
    { code: 'JTD', name: 'Jati Diri & Sosial Emosional', kkm: 75, category: 'Wajib' },
    { code: 'FMK', name: 'Fisik Motorik', kkm: 75, category: 'Wajib' },
    { code: 'LIT', name: 'Dasar Literasi & Numerasi', kkm: 75, category: 'Wajib' },
    { code: 'SNK', name: 'Seni & Kreativitas', kkm: 75, category: 'Wajib' },
  ],
  TK: [
    { code: 'NAM', name: 'Nilai Agama dan Moral', kkm: 75, category: 'Wajib' },
    { code: 'JTD', name: 'Jati Diri', kkm: 75, category: 'Wajib' },
    { code: 'BHS', name: 'Bahasa & Komunikasi', kkm: 75, category: 'Wajib' },
    { code: 'KOG', name: 'Kognitif & STEAM', kkm: 75, category: 'Wajib' },
    { code: 'MTR', name: 'Motorik Halus & Kasar', kkm: 75, category: 'Wajib' },
    { code: 'SNI', name: 'Seni & Budaya', kkm: 75, category: 'Wajib' },
  ],
  SD: [
    { code: 'PAI', name: 'Pendidikan Agama & Budi Pekerti', kkm: 75, category: 'Wajib' },
    { code: 'PPK', name: 'Pendidikan Pancasila', kkm: 75, category: 'Wajib' },
    { code: 'BIN', name: 'Bahasa Indonesia', kkm: 75, category: 'Wajib' },
    { code: 'MTK', name: 'Matematika', kkm: 72, category: 'Wajib' },
    { code: 'IPAS', name: 'IPAS', kkm: 75, category: 'Wajib' },
    { code: 'PJOK', name: 'PJOK', kkm: 75, category: 'Wajib' },
    { code: 'SBD', name: 'Seni Budaya', kkm: 75, category: 'Wajib' },
    { code: 'BIG', name: 'Bahasa Inggris', kkm: 72, category: 'Pilihan' },
    { code: 'MLK', name: 'Bahasa Daerah', kkm: 75, category: 'Muatan Lokal' },
  ],
  SMP: [
    { code: 'PAI', name: 'Pendidikan Agama & Budi Pekerti', kkm: 75, category: 'Wajib' },
    { code: 'PPK', name: 'Pendidikan Pancasila', kkm: 75, category: 'Wajib' },
    { code: 'BIN', name: 'Bahasa Indonesia', kkm: 75, category: 'Wajib' },
    { code: 'MTK', name: 'Matematika', kkm: 72, category: 'Wajib' },
    { code: 'IPA', name: 'Ilmu Pengetahuan Alam', kkm: 74, category: 'Wajib' },
    { code: 'IPS', name: 'Ilmu Pengetahuan Sosial', kkm: 75, category: 'Wajib' },
    { code: 'BIG', name: 'Bahasa Inggris', kkm: 72, category: 'Wajib' },
    { code: 'INF', name: 'Informatika', kkm: 75, category: 'Wajib' },
    { code: 'PJOK', name: 'PJOK', kkm: 76, category: 'Wajib' },
    { code: 'SBD', name: 'Seni & Prakarya', kkm: 75, category: 'Wajib' },
    { code: 'BSD', name: 'Bahasa Daerah', kkm: 75, category: 'Muatan Lokal' },
  ],
  SMA: [
    { code: 'PAI', name: 'Pendidikan Agama & Budi Pekerti', kkm: 75, category: 'Wajib' },
    { code: 'PPK', name: 'Pendidikan Pancasila', kkm: 75, category: 'Wajib' },
    { code: 'BIN', name: 'Bahasa Indonesia', kkm: 75, category: 'Wajib' },
    { code: 'MTK', name: 'Matematika', kkm: 75, category: 'Wajib' },
    { code: 'BIG', name: 'Bahasa Inggris', kkm: 75, category: 'Wajib' },
    { code: 'FIS', name: 'Fisika', kkm: 74, category: 'Pilihan' },
    { code: 'KIM', name: 'Kimia', kkm: 74, category: 'Pilihan' },
    { code: 'BIO', name: 'Biologi', kkm: 75, category: 'Pilihan' },
    { code: 'EKO', name: 'Ekonomi', kkm: 75, category: 'Pilihan' },
    { code: 'SEJ', name: 'Sejarah', kkm: 75, category: 'Wajib' },
    { code: 'PJOK', name: 'PJOK', kkm: 76, category: 'Wajib' },
    { code: 'INF', name: 'Informatika', kkm: 75, category: 'Pilihan' },
  ],
  SMK: [
    { code: 'PAI', name: 'Pendidikan Agama & Budi Pekerti', kkm: 75, category: 'Wajib' },
    { code: 'PPK', name: 'Pendidikan Pancasila', kkm: 75, category: 'Wajib' },
    { code: 'BIN', name: 'Bahasa Indonesia', kkm: 75, category: 'Wajib' },
    { code: 'MTK', name: 'Matematika', kkm: 75, category: 'Wajib' },
    { code: 'BIG', name: 'Bahasa Inggris', kkm: 75, category: 'Wajib' },
    { code: 'SEJ', name: 'Sejarah', kkm: 75, category: 'Wajib' },
    { code: 'PJOK', name: 'PJOK', kkm: 75, category: 'Wajib' },
    { code: 'INF', name: 'Informatika', kkm: 75, category: 'Wajib' },
    { code: 'DDK', name: 'Dasar-Dasar Program Keahlian', kkm: 78, category: 'Kejuruan' },
    { code: 'PKK', name: 'Projek Kreatif & Kewirausahaan', kkm: 78, category: 'Kejuruan' },
  ],
};

export function createDefaultSettings(uid: string, displayName?: string | null, email?: string | null): SchoolSettings {
  return {
    id: 'default',
    ownerId: uid,
    schoolName: 'SMP Negeri 2 Darmaraja',
    schoolNpsn: '',
    schoolAddress: 'Jl. Pendidikan No. 1, Darmaraja, Sumedang',
    schoolPhone: '',
    schoolEmail: email || '',
    cityName: 'Sumedang',
    principalName: '',
    principalNip: '',
    logoUrl: DEFAULT_LOGO_URL,
    level: 'SMP',
    className: 'VII-A',
    teacherName: displayName || 'Wali Kelas',
    teacherNip: '',
    semester: 'Ganjil',
    academicYear: '2026/2027',
    themeAccent: 'navy',
    colorMode: 'light',
  };
}
