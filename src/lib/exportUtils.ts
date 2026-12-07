import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import writeXlsxFile, { type Row } from 'write-excel-file/browser';
import type {
  AchievementRecord,
  AttendanceRecord,
  DevelopmentNote,
  GradeRecord,
  ScheduleSlot,
  SchoolSettings,
  Student,
  Subject,
  ViolationRecord,
  WorkspaceData,
} from '../types/index.ts';
import { DAYS_OF_WEEK } from '../types/index.ts';
import { formatDateId, getTodayIso } from './validation.ts';

function safeSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40) || 'kelas';
}

async function resolveImageDataUrl(url: string): Promise<string | null> {
  if (!url) return null;
  if (url.startsWith('data:image/jpeg;base64,') || url.startsWith('data:image/png;base64,')) {
    return url;
  }
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed to load image'));
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

async function drawKopSurat(
  doc: jsPDF,
  settings: SchoolSettings,
  title: string,
  subtitle: string
): Promise<number> {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const logoData = await resolveImageDataUrl(settings.logoUrl);

  let textStartX = margin;
  if (logoData) {
    try {
      const fmt = logoData.includes('image/png') ? 'PNG' : 'JPEG';
      doc.addImage(logoData, fmt, margin, 11, 18, 18);
      textStartX = margin + 22;
    } catch {
      // Ignore invalid image format silently in PDF header
    }
  }

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(settings.schoolName.toUpperCase(), textStartX, 16.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  const metaParts = [
    `Jenjang ${settings.level}`,
    settings.schoolNpsn ? `NPSN ${settings.schoolNpsn}` : '',
    settings.schoolPhone ? `Telp. ${settings.schoolPhone}` : '',
    settings.schoolEmail ? settings.schoolEmail : '',
  ].filter(Boolean);
  doc.text(settings.schoolAddress || '-', textStartX, 21.5);
  if (metaParts.length > 0) {
    doc.text(metaParts.join('  ·  '), textStartX, 26);
  }

  // Double institutional hairline
  doc.setDrawColor(30, 58, 95);
  doc.setLineWidth(0.7);
  doc.line(margin, 32, pageWidth - margin, 32);
  doc.setLineWidth(0.2);
  doc.line(margin, 33.2, pageWidth - margin, 33.2);

  // Document title
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text(title.toUpperCase(), pageWidth / 2, 40, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(71, 85, 105);
  doc.text(subtitle, pageWidth / 2, 45, { align: 'center' });

  return 50;
}

function drawSignatures(doc: jsPDF, settings: SchoolSettings, startY: number, includeParent = false) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  let y = startY + 10;

  if (y + 34 > pageHeight - 10) {
    doc.addPage();
    y = 24;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);

  const cityDate = `${settings.cityName || 'Tempat'}, ${formatDateId(getTodayIso())}`;
  const rightX = pageWidth - margin - 58;

  if (includeParent) {
    const midX = pageWidth / 2 - 26;
    doc.text('Mengetahui,', margin, y);
    doc.text('Kepala Sekolah,', margin, y + 4.5);
    doc.setFont('helvetica', 'bold');
    doc.text(settings.principalName || '__________________________', margin, y + 23);
    doc.setFont('helvetica', 'normal');
    doc.text(settings.principalNip ? `NIP. ${settings.principalNip}` : 'NIP. -', margin, y + 27.5);

    doc.text('Orang Tua / Wali,', midX, y + 4.5);
    doc.setFont('helvetica', 'bold');
    doc.text('__________________________', midX, y + 23);

    doc.text(cityDate, rightX, y);
    doc.text(`Wali Kelas ${settings.className},`, rightX, y + 4.5);
    doc.setFont('helvetica', 'bold');
    doc.text(settings.teacherName || '__________________________', rightX, y + 23);
    doc.setFont('helvetica', 'normal');
    doc.text(settings.teacherNip ? `NIP. ${settings.teacherNip}` : 'NIP. -', rightX, y + 27.5);
    return;
  }

  doc.text('Mengetahui,', margin, y);
  doc.text('Kepala Sekolah,', margin, y + 4.5);
  doc.setFont('helvetica', 'bold');
  doc.text(settings.principalName || '__________________________', margin, y + 23);
  doc.setFont('helvetica', 'normal');
  doc.text(settings.principalNip ? `NIP. ${settings.principalNip}` : 'NIP. -', margin, y + 27.5);

  doc.text(cityDate, rightX, y);
  doc.text(`Wali Kelas ${settings.className},`, rightX, y + 4.5);
  doc.setFont('helvetica', 'bold');
  doc.text(settings.teacherName || '__________________________', rightX, y + 23);
  doc.setFont('helvetica', 'normal');
  doc.text(settings.teacherNip ? `NIP. ${settings.teacherNip}` : 'NIP. -', rightX, y + 27.5);
}

function getLastTableY(doc: jsPDF, fallback: number): number {
  const d = doc as jsPDF & { lastAutoTable?: { finalY?: number } };
  return d.lastAutoTable?.finalY ?? fallback;
}

function headerCell(value: string) {
  return {
    value,
    fontWeight: 'bold' as const,
    backgroundColor: '#1e3a5f',
    textColor: '#ffffff',
    align: 'center' as const,
    borderColor: '#cbd5e1',
  };
}

function titleRow(value: string, span: number): Row {
  return [
    {
      value,
      fontWeight: 'bold' as const,
      fontSize: 13,
      columnSpan: span,
      textColor: '#0f172a',
    },
  ];
}

function metaRow(value: string, span: number): Row {
  return [
    {
      value,
      fontSize: 10,
      columnSpan: span,
      textColor: '#475569',
    },
  ];
}

// 1. Students PDF & Excel
export async function exportStudentsPdf(settings: SchoolSettings, students: Student[]) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const startY = await drawKopSurat(
    doc,
    settings,
    `Daftar Data Siswa Kelas ${settings.className}`,
    `Semester ${settings.semester}  ·  Tahun Pelajaran ${settings.academicYear}  ·  Wali Kelas: ${settings.teacherName}`
  );

  autoTable(doc, {
    startY,
    head: [['No', 'NIS / NISN', 'Nama Lengkap', 'L/P', 'Tempat, Tgl Lahir', 'Alamat', 'Orang Tua / Wali', 'No. HP Ortu', 'Status']],
    body: students.map((s, i) => [
      i + 1,
      `${s.nis}${s.nisn ? `\n${s.nisn}` : ''}`,
      s.fullName,
      s.gender,
      `${s.birthPlace || '-'}${s.birthDate ? `, ${formatDateId(s.birthDate)}` : ''}`,
      s.address || '-',
      [s.fatherName && `Ayah: ${s.fatherName}`, s.motherName && `Ibu: ${s.motherName}`, s.guardianName && `Wali: ${s.guardianName}`]
        .filter(Boolean)
        .join('\n') || '-',
      s.fatherPhone || s.motherPhone || s.guardianPhone || s.phone || '-',
      s.status,
    ]),
    styles: { fontSize: 7.5, cellPadding: 2.2, textColor: [30, 41, 59] },
    headStyles: { fillColor: [30, 58, 95], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      3: { halign: 'center', cellWidth: 11 },
      8: { halign: 'center', cellWidth: 18 },
    },
  });

  drawSignatures(doc, settings, getLastTableY(doc, startY));
  doc.save(`data_siswa_${safeSlug(settings.className)}_${getTodayIso()}.pdf`);
}

export async function exportStudentsExcel(settings: SchoolSettings, students: Student[]) {
  const rows: Row[] = [
    titleRow(`${settings.schoolName} — Data Siswa Kelas ${settings.className}`, 14),
    metaRow(`Jenjang ${settings.level} | Semester ${settings.semester} | Tahun Pelajaran ${settings.academicYear} | Wali Kelas: ${settings.teacherName}`, 14),
    [],
    [
      headerCell('No'),
      headerCell('NIS'),
      headerCell('NISN'),
      headerCell('Nama Lengkap'),
      headerCell('L/P'),
      headerCell('Tempat Lahir'),
      headerCell('Tanggal Lahir'),
      headerCell('Agama'),
      headerCell('Alamat'),
      headerCell('No. HP Siswa'),
      headerCell('Nama Ayah'),
      headerCell('Nama Ibu'),
      headerCell('HP Orang Tua'),
      headerCell('Status'),
    ],
    ...students.map((s, idx) => [
      { type: Number, value: idx + 1, align: 'center' as const },
      s.nis,
      s.nisn || '-',
      s.fullName,
      { value: s.gender, align: 'center' as const },
      s.birthPlace || '-',
      s.birthDate || '-',
      s.religion || '-',
      s.address || '-',
      s.phone || '-',
      s.fatherName || '-',
      s.motherName || '-',
      s.fatherPhone || s.motherPhone || s.guardianPhone || '-',
      s.status,
    ]),
  ];

  await writeXlsxFile(rows, {
    sheet: 'Data Siswa',
    orientation: 'landscape',
    columns: [
      { width: 6 },
      { width: 14 },
      { width: 15 },
      { width: 28 },
      { width: 6 },
      { width: 16 },
      { width: 14 },
      { width: 12 },
      { width: 32 },
      { width: 15 },
      { width: 20 },
      { width: 20 },
      { width: 16 },
      { width: 12 },
    ],
  }).toFile(`data_siswa_${safeSlug(settings.className)}_${getTodayIso()}.xlsx`);
}

// 2. Attendance Recap PDF & Excel
export interface AttendanceRecapRow {
  student: Student;
  hadir: number;
  sakit: number;
  izin: number;
  alpa: number;
  total: number;
  rate: number;
}

export async function exportAttendanceRecapPdf(
  settings: SchoolSettings,
  periodLabel: string,
  rows: AttendanceRecapRow[]
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const startY = await drawKopSurat(
    doc,
    settings,
    `Rekapitulasi Kehadiran Siswa — ${periodLabel}`,
    `Kelas ${settings.className}  ·  Semester ${settings.semester}  ·  Tahun Pelajaran ${settings.academicYear}`
  );

  autoTable(doc, {
    startY,
    head: [['No', 'NIS', 'Nama Siswa', 'L/P', 'Hadir', 'Sakit', 'Izin', 'Alpa', 'Total', '% Hadir']],
    body: rows.map((r, idx) => [
      idx + 1,
      r.student.nis,
      r.student.fullName,
      r.student.gender,
      r.hadir,
      r.sakit,
      r.izin,
      r.alpa,
      r.total,
      r.total > 0 ? `${r.rate.toFixed(1)}%` : '-',
    ]),
    styles: { fontSize: 8, cellPadding: 2.3 },
    headStyles: { fillColor: [30, 58, 95], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      3: { halign: 'center', cellWidth: 10 },
      4: { halign: 'right', cellWidth: 14 },
      5: { halign: 'right', cellWidth: 14 },
      6: { halign: 'right', cellWidth: 14 },
      7: { halign: 'right', cellWidth: 14 },
      8: { halign: 'right', cellWidth: 14 },
      9: { halign: 'right', cellWidth: 18 },
    },
  });

  drawSignatures(doc, settings, getLastTableY(doc, startY));
  doc.save(`rekap_absensi_${safeSlug(settings.className)}_${safeSlug(periodLabel)}.pdf`);
}

export async function exportAttendanceRecapExcel(
  settings: SchoolSettings,
  periodLabel: string,
  rows: AttendanceRecapRow[]
) {
  const sheetRows: Row[] = [
    titleRow(`${settings.schoolName} — Rekap Absensi (${periodLabel})`, 10),
    metaRow(`Kelas ${settings.className} | Semester ${settings.semester} | Tahun Pelajaran ${settings.academicYear}`, 10),
    [],
    [
      headerCell('No'),
      headerCell('NIS'),
      headerCell('Nama Siswa'),
      headerCell('L/P'),
      headerCell('Hadir'),
      headerCell('Sakit'),
      headerCell('Izin'),
      headerCell('Alpa'),
      headerCell('Total Hari'),
      headerCell('Persentase Hadir (%)'),
    ],
    ...rows.map((r, idx) => [
      { type: Number, value: idx + 1, align: 'center' as const },
      r.student.nis,
      r.student.fullName,
      { value: r.student.gender, align: 'center' as const },
      { type: Number, value: r.hadir, align: 'right' as const },
      { type: Number, value: r.sakit, align: 'right' as const },
      { type: Number, value: r.izin, align: 'right' as const },
      { type: Number, value: r.alpa, align: 'right' as const },
      { type: Number, value: r.total, align: 'right' as const },
      { type: Number, value: Number(r.rate.toFixed(1)), align: 'right' as const },
    ]),
  ];

  await writeXlsxFile(sheetRows, {
    sheet: 'Rekap Absensi',
    columns: [
      { width: 6 },
      { width: 14 },
      { width: 28 },
      { width: 6 },
      { width: 10 },
      { width: 10 },
      { width: 10 },
      { width: 10 },
      { width: 12 },
      { width: 20 },
    ],
  }).toFile(`rekap_absensi_${safeSlug(settings.className)}_${safeSlug(periodLabel)}.xlsx`);
}

// 3. Development Notes PDF & Excel
export async function exportNotesPdf(
  settings: SchoolSettings,
  notes: DevelopmentNote[],
  studentMap: Map<string, Student>
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const startY = await drawKopSurat(
    doc,
    settings,
    `Catatan Perkembangan Siswa Kelas ${settings.className}`,
    `Semester ${settings.semester}  ·  Tahun Pelajaran ${settings.academicYear}`
  );

  autoTable(doc, {
    startY,
    head: [['No', 'Tanggal', 'Nama Siswa', 'Kategori', 'Judul', 'Uraian Perkembangan', 'Tindak Lanjut']],
    body: notes.map((n, idx) => [
      idx + 1,
      formatDateId(n.date),
      studentMap.get(n.studentId)?.fullName || '-',
      n.category,
      n.title,
      n.description,
      n.followUp || '-',
    ]),
    styles: { fontSize: 7.8, cellPadding: 2.3 },
    headStyles: { fillColor: [30, 58, 95], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: { 0: { halign: 'center', cellWidth: 10 }, 1: { cellWidth: 26 }, 3: { cellWidth: 24 } },
  });

  drawSignatures(doc, settings, getLastTableY(doc, startY));
  doc.save(`catatan_perkembangan_${safeSlug(settings.className)}_${getTodayIso()}.pdf`);
}

export async function exportNotesExcel(
  settings: SchoolSettings,
  notes: DevelopmentNote[],
  studentMap: Map<string, Student>
) {
  const rows: Row[] = [
    titleRow(`${settings.schoolName} — Catatan Perkembangan Kelas ${settings.className}`, 7),
    metaRow(`Semester ${settings.semester} | Tahun Pelajaran ${settings.academicYear}`, 7),
    [],
    [
      headerCell('No'),
      headerCell('Tanggal'),
      headerCell('Nama Siswa'),
      headerCell('Kategori'),
      headerCell('Judul'),
      headerCell('Uraian'),
      headerCell('Tindak Lanjut'),
    ],
    ...notes.map((n, idx) => [
      { type: Number, value: idx + 1, align: 'center' as const },
      n.date,
      studentMap.get(n.studentId)?.fullName || '-',
      n.category,
      n.title,
      n.description,
      n.followUp || '-',
    ]),
  ];

  await writeXlsxFile(rows, {
    sheet: 'Catatan Perkembangan',
    orientation: 'landscape',
    columns: [
      { width: 6 },
      { width: 13 },
      { width: 26 },
      { width: 14 },
      { width: 26 },
      { width: 42 },
      { width: 32 },
    ],
  }).toFile(`catatan_perkembangan_${safeSlug(settings.className)}_${getTodayIso()}.xlsx`);
}

// 4. Violations PDF & Excel
export async function exportViolationsPdf(
  settings: SchoolSettings,
  violations: ViolationRecord[],
  studentMap: Map<string, Student>
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const startY = await drawKopSurat(
    doc,
    settings,
    `Catatan Pelanggaran & Pembinaan Kelas ${settings.className}`,
    `Semester ${settings.semester}  ·  Tahun Pelajaran ${settings.academicYear}`
  );

  autoTable(doc, {
    startY,
    head: [['No', 'Tanggal', 'Nama Siswa', 'Pelanggaran', 'Tingkat', 'Poin', 'Pembinaan / Tindak Lanjut', 'Ortu Dihubungi', 'Status']],
    body: violations.map((v, idx) => [
      idx + 1,
      formatDateId(v.date),
      studentMap.get(v.studentId)?.fullName || '-',
      `${v.violationType}\n${v.description}`,
      v.severity,
      v.points,
      v.coachingAction || '-',
      v.parentNotified ? 'Sudah' : 'Belum',
      v.status,
    ]),
    styles: { fontSize: 7.6, cellPadding: 2.2 },
    headStyles: { fillColor: [30, 58, 95], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      5: { halign: 'right', cellWidth: 12 },
      7: { halign: 'center', cellWidth: 20 },
      8: { halign: 'center', cellWidth: 25 },
    },
  });

  drawSignatures(doc, settings, getLastTableY(doc, startY));
  doc.save(`pelanggaran_pembinaan_${safeSlug(settings.className)}_${getTodayIso()}.pdf`);
}

export async function exportViolationsExcel(
  settings: SchoolSettings,
  violations: ViolationRecord[],
  studentMap: Map<string, Student>
) {
  const rows: Row[] = [
    titleRow(`${settings.schoolName} — Pelanggaran & Pembinaan Kelas ${settings.className}`, 9),
    metaRow(`Semester ${settings.semester} | Tahun Pelajaran ${settings.academicYear}`, 9),
    [],
    [
      headerCell('No'),
      headerCell('Tanggal'),
      headerCell('Nama Siswa'),
      headerCell('Jenis Pelanggaran'),
      headerCell('Tingkat'),
      headerCell('Poin'),
      headerCell('Kronologi'),
      headerCell('Pembinaan'),
      headerCell('Status'),
    ],
    ...violations.map((v, idx) => [
      { type: Number, value: idx + 1, align: 'center' as const },
      v.date,
      studentMap.get(v.studentId)?.fullName || '-',
      v.violationType,
      v.severity,
      { type: Number, value: v.points, align: 'right' as const },
      v.description,
      v.coachingAction || '-',
      v.status,
    ]),
  ];

  await writeXlsxFile(rows, {
    sheet: 'Pelanggaran',
    orientation: 'landscape',
    columns: [
      { width: 6 },
      { width: 13 },
      { width: 25 },
      { width: 28 },
      { width: 12 },
      { width: 8 },
      { width: 34 },
      { width: 32 },
      { width: 18 },
    ],
  }).toFile(`pelanggaran_pembinaan_${safeSlug(settings.className)}_${getTodayIso()}.xlsx`);
}

// 5. Achievements PDF & Excel
export async function exportAchievementsPdf(
  settings: SchoolSettings,
  achievements: AchievementRecord[],
  studentMap: Map<string, Student>
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const startY = await drawKopSurat(
    doc,
    settings,
    `Data Prestasi Siswa Kelas ${settings.className}`,
    `Semester ${settings.semester}  ·  Tahun Pelajaran ${settings.academicYear}`
  );

  autoTable(doc, {
    startY,
    head: [['No', 'Tanggal', 'Nama Siswa', 'Kategori', 'Nama Prestasi / Lomba', 'Tingkat', 'Peringkat', 'Penyelenggara']],
    body: achievements.map((a, idx) => [
      idx + 1,
      formatDateId(a.date),
      studentMap.get(a.studentId)?.fullName || '-',
      a.category,
      a.title,
      a.level,
      a.rank,
      a.organizer || '-',
    ]),
    styles: { fontSize: 8, cellPadding: 2.3 },
    headStyles: { fillColor: [30, 58, 95], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: { 0: { halign: 'center', cellWidth: 10 }, 1: { cellWidth: 26 } },
  });

  drawSignatures(doc, settings, getLastTableY(doc, startY));
  doc.save(`prestasi_siswa_${safeSlug(settings.className)}_${getTodayIso()}.pdf`);
}

export async function exportAchievementsExcel(
  settings: SchoolSettings,
  achievements: AchievementRecord[],
  studentMap: Map<string, Student>
) {
  const rows: Row[] = [
    titleRow(`${settings.schoolName} — Prestasi Siswa Kelas ${settings.className}`, 8),
    metaRow(`Semester ${settings.semester} | Tahun Pelajaran ${settings.academicYear}`, 8),
    [],
    [
      headerCell('No'),
      headerCell('Tanggal'),
      headerCell('Nama Siswa'),
      headerCell('Kategori'),
      headerCell('Nama Prestasi'),
      headerCell('Tingkat'),
      headerCell('Peringkat'),
      headerCell('Penyelenggara'),
    ],
    ...achievements.map((a, idx) => [
      { type: Number, value: idx + 1, align: 'center' as const },
      a.date,
      studentMap.get(a.studentId)?.fullName || '-',
      a.category,
      a.title,
      a.level,
      a.rank,
      a.organizer || '-',
    ]),
  ];

  await writeXlsxFile(rows, {
    sheet: 'Prestasi Siswa',
    orientation: 'landscape',
    columns: [
      { width: 6 },
      { width: 13 },
      { width: 25 },
      { width: 15 },
      { width: 32 },
      { width: 18 },
      { width: 16 },
      { width: 28 },
    ],
  }).toFile(`prestasi_siswa_${safeSlug(settings.className)}_${getTodayIso()}.xlsx`);
}

// 6. Grades Leger PDF & Excel
export async function exportGradesLegerPdf(
  settings: SchoolSettings,
  students: Student[],
  subjects: Subject[],
  grades: GradeRecord[]
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const startY = await drawKopSurat(
    doc,
    settings,
    `Leger Rekap Nilai Siswa Kelas ${settings.className}`,
    `Semester ${settings.semester}  ·  Tahun Pelajaran ${settings.academicYear}`
  );

  const gradeLookup = new Map<string, GradeRecord>();
  for (const g of grades) {
    if (g.semester === settings.semester && g.academicYear === settings.academicYear) {
      gradeLookup.set(`${g.studentId}_${g.subjectId}`, g);
    }
  }

  const scored = students.map((stu) => {
    const scores = subjects.map((sub) => gradeLookup.get(`${stu.id}_${sub.id}`)?.finalScore ?? null);
    const valid = scores.filter((v): v is number => v !== null);
    const total = valid.reduce((a, b) => a + b, 0);
    const avg = valid.length > 0 ? total / valid.length : 0;
    return { stu, scores, total, avg, count: valid.length };
  });

  const sortedForRank = [...scored].sort((a, b) => b.avg - a.avg);
  const rankMap = new Map<string, number>();
  sortedForRank.forEach((item, idx) => {
    if (item.count > 0) rankMap.set(item.stu.id, idx + 1);
  });

  autoTable(doc, {
    startY,
    head: [['No', 'NIS', 'Nama Siswa', ...subjects.map((s) => s.code), 'Jumlah', 'Rata-rata', 'Rank']],
    body: scored.map((row, idx) => [
      idx + 1,
      row.stu.nis,
      row.stu.fullName,
      ...row.scores.map((v) => (v !== null ? v.toFixed(1) : '-')),
      row.count > 0 ? row.total.toFixed(1) : '-',
      row.count > 0 ? row.avg.toFixed(1) : '-',
      rankMap.get(row.stu.id) ?? '-',
    ]),
    styles: { fontSize: 7.4, cellPadding: 2 },
    headStyles: { fillColor: [30, 58, 95], textColor: 255, fontStyle: 'bold', halign: 'center' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { halign: 'center', cellWidth: 9 },
      1: { cellWidth: 18 },
      2: { cellWidth: 42 },
    },
  });

  drawSignatures(doc, settings, getLastTableY(doc, startY));
  doc.save(`leger_nilai_${safeSlug(settings.className)}_${settings.semester.toLowerCase()}.pdf`);
}

export async function exportGradesLegerExcel(
  settings: SchoolSettings,
  students: Student[],
  subjects: Subject[],
  grades: GradeRecord[]
) {
  const gradeLookup = new Map<string, GradeRecord>();
  for (const g of grades) {
    if (g.semester === settings.semester && g.academicYear === settings.academicYear) {
      gradeLookup.set(`${g.studentId}_${g.subjectId}`, g);
    }
  }

  const colCount = 6 + subjects.length;
  const rows: Row[] = [
    titleRow(`${settings.schoolName} — Leger Nilai Kelas ${settings.className}`, colCount),
    metaRow(`Semester ${settings.semester} | Tahun Pelajaran ${settings.academicYear}`, colCount),
    [],
    [
      headerCell('No'),
      headerCell('NIS'),
      headerCell('Nama Siswa'),
      ...subjects.map((s) => headerCell(`${s.code} (KKM ${s.kkm})`)),
      headerCell('Jumlah'),
      headerCell('Rata-rata'),
      headerCell('Mapel Dinilai'),
    ],
    ...students.map((stu, idx) => {
      const vals = subjects.map((sub) => gradeLookup.get(`${stu.id}_${sub.id}`)?.finalScore ?? null);
      const valid = vals.filter((v): v is number => v !== null);
      const total = valid.reduce((a, b) => a + b, 0);
      const avg = valid.length > 0 ? total / valid.length : 0;
      return [
        { type: Number, value: idx + 1, align: 'center' as const },
        stu.nis,
        stu.fullName,
        ...vals.map((v) =>
          v !== null
            ? { type: Number, value: Number(v.toFixed(1)), align: 'right' as const }
            : { value: '-', align: 'center' as const }
        ),
        { type: Number, value: Number(total.toFixed(1)), align: 'right' as const },
        { type: Number, value: Number(avg.toFixed(1)), align: 'right' as const },
        { type: Number, value: valid.length, align: 'center' as const },
      ];
    }),
  ];

  await writeXlsxFile(rows, {
    sheet: 'Leger Nilai',
    orientation: 'landscape',
    columns: [
      { width: 6 },
      { width: 14 },
      { width: 28 },
      ...subjects.map(() => ({ width: 12 })),
      { width: 11 },
      { width: 12 },
      { width: 13 },
    ],
  }).toFile(`leger_nilai_${safeSlug(settings.className)}_${settings.semester.toLowerCase()}.xlsx`);
}

// 7. Schedule PDF & Excel
export async function exportSchedulePdf(settings: SchoolSettings, schedules: ScheduleSlot[]) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const startY = await drawKopSurat(
    doc,
    settings,
    `Jadwal Pelajaran Kelas ${settings.className}`,
    `Semester ${settings.semester}  ·  Tahun Pelajaran ${settings.academicYear}  ·  Wali Kelas: ${settings.teacherName}`
  );

  const ordered = [...schedules].sort((a, b) => {
    const da = DAYS_OF_WEEK.indexOf(a.day);
    const db = DAYS_OF_WEEK.indexOf(b.day);
    if (da !== db) return da - db;
    return a.periodNumber - b.periodNumber || a.startTime.localeCompare(b.startTime);
  });

  autoTable(doc, {
    startY,
    head: [['Hari', 'Jam Ke', 'Waktu', 'Mata Pelajaran / Kegiatan', 'Guru Pengampu', 'Ruang']],
    body: ordered.map((s) => [
      s.day,
      s.periodNumber,
      `${s.startTime} - ${s.endTime}`,
      s.isBreak ? `[Istirahat] ${s.subjectName}` : s.subjectName,
      s.teacherName || '-',
      s.room || '-',
    ]),
    styles: { fontSize: 8.2, cellPadding: 2.3 },
    headStyles: { fillColor: [30, 58, 95], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: { 1: { halign: 'center', cellWidth: 16 }, 2: { cellWidth: 28 } },
  });

  drawSignatures(doc, settings, getLastTableY(doc, startY));
  doc.save(`jadwal_pelajaran_${safeSlug(settings.className)}.pdf`);
}

export async function exportScheduleExcel(settings: SchoolSettings, schedules: ScheduleSlot[]) {
  const ordered = [...schedules].sort((a, b) => {
    const da = DAYS_OF_WEEK.indexOf(a.day);
    const db = DAYS_OF_WEEK.indexOf(b.day);
    if (da !== db) return da - db;
    return a.periodNumber - b.periodNumber || a.startTime.localeCompare(b.startTime);
  });

  const rows: Row[] = [
    titleRow(`${settings.schoolName} — Jadwal Pelajaran Kelas ${settings.className}`, 7),
    metaRow(`Semester ${settings.semester} | Tahun Pelajaran ${settings.academicYear}`, 7),
    [],
    [
      headerCell('Hari'),
      headerCell('Jam Ke'),
      headerCell('Mulai'),
      headerCell('Selesai'),
      headerCell('Mata Pelajaran / Kegiatan'),
      headerCell('Guru Pengampu'),
      headerCell('Ruang'),
    ],
    ...ordered.map((s) => [
      s.day,
      { type: Number, value: s.periodNumber, align: 'center' as const },
      s.startTime,
      s.endTime,
      s.isBreak ? `Istirahat — ${s.subjectName}` : s.subjectName,
      s.teacherName || '-',
      s.room || '-',
    ]),
  ];

  await writeXlsxFile(rows, {
    sheet: 'Jadwal Pelajaran',
    columns: [
      { width: 12 },
      { width: 9 },
      { width: 10 },
      { width: 10 },
      { width: 32 },
      { width: 24 },
      { width: 16 },
    ],
  }).toFile(`jadwal_pelajaran_${safeSlug(settings.className)}.xlsx`);
}

// 8. Individual Student Comprehensive Progress Report PDF
export async function exportStudentReportPdf(
  settings: SchoolSettings,
  student: Student,
  data: WorkspaceData,
  teacherRecommendation: string
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = await drawKopSurat(
    doc,
    settings,
    'Laporan Perkembangan Peserta Didik',
    `Semester ${settings.semester}  ·  Tahun Pelajaran ${settings.academicYear}`
  );

  // Student identity table
  autoTable(doc, {
    startY: y,
    theme: 'plain',
    body: [
      ['Nama Lengkap', `: ${student.fullName}`, 'Kelas / Jenjang', `: ${settings.className} (${settings.level})`],
      ['NIS / NISN', `: ${student.nis} / ${student.nisn || '-'}`, 'Jenis Kelamin', `: ${student.gender === 'L' ? 'Laki-laki' : 'Perempuan'}`],
      [
        'Tempat, Tgl Lahir',
        `: ${student.birthPlace || '-'}${student.birthDate ? `, ${formatDateId(student.birthDate)}` : ''}`,
        'Agama',
        `: ${student.religion || '-'}`,
      ],
      ['Orang Tua / Wali', `: ${student.fatherName || student.motherName || student.guardianName || '-'}`, 'No. HP Ortu', `: ${student.fatherPhone || student.motherPhone || student.guardianPhone || '-'}`],
      ['Alamat', `: ${student.address || '-'}`, 'Status Siswa', `: ${student.status}`],
    ],
    styles: { fontSize: 8.4, cellPadding: 1.4, textColor: [30, 41, 59] },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 30 },
      1: { cellWidth: 66 },
      2: { fontStyle: 'bold', cellWidth: 28 },
    },
  });
  y = getLastTableY(doc, y) + 5;

  // Grades
  const stuGrades = data.grades.filter(
    (g) => g.studentId === student.id && g.semester === settings.semester && g.academicYear === settings.academicYear
  );
  const gradeMap = new Map(stuGrades.map((g) => [g.subjectId, g]));

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('A. Rekapitulasi Capaian Nilai Akademik', 14, y);
  y += 2.5;

  autoTable(doc, {
    startY: y,
    head: [['No', 'Mata Pelajaran', 'KKM', 'UH', 'Tugas', 'STS', 'SAS', 'Nilai Akhir', 'Predikat', 'Keterangan']],
    body:
      data.subjects.length > 0
        ? data.subjects.map((sub, i) => {
            const g = gradeMap.get(sub.id);
            return [
              i + 1,
              sub.name,
              sub.kkm,
              g ? g.dailyAvg : '-',
              g ? g.assignmentAvg : '-',
              g ? g.midterm : '-',
              g ? g.finalExam : '-',
              g ? g.finalScore.toFixed(1) : '-',
              g ? g.predicate : '-',
              g ? (g.finalScore >= sub.kkm ? 'Tuntas' : 'Belum Tuntas') : 'Belum dinilai',
            ];
          })
        : [['-', 'Belum ada mata pelajaran terdaftar', '-', '-', '-', '-', '-', '-', '-', '-']],
    styles: { fontSize: 7.7, cellPadding: 2 },
    headStyles: { fillColor: [30, 58, 95], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { halign: 'center', cellWidth: 9 },
      2: { halign: 'right', cellWidth: 11 },
      3: { halign: 'right', cellWidth: 11 },
      4: { halign: 'right', cellWidth: 12 },
      5: { halign: 'right', cellWidth: 11 },
      6: { halign: 'right', cellWidth: 11 },
      7: { halign: 'right', cellWidth: 17, fontStyle: 'bold' },
      8: { halign: 'center', cellWidth: 14 },
    },
  });
  y = getLastTableY(doc, y) + 6;

  // Attendance
  const stuAtt = data.attendance.filter(
    (a) => a.studentId === student.id && a.semester === settings.semester && a.academicYear === settings.academicYear
  );
  const hadir = stuAtt.filter((a) => a.status === 'Hadir').length;
  const sakit = stuAtt.filter((a) => a.status === 'Sakit').length;
  const izin = stuAtt.filter((a) => a.status === 'Izin').length;
  const alpa = stuAtt.filter((a) => a.status === 'Alpa').length;
  const totalAtt = stuAtt.length;
  const rate = totalAtt > 0 ? `${((hadir / totalAtt) * 100).toFixed(1)}%` : '-';

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('B. Rekapitulasi Kehadiran Semester', 14, y);
  y += 2.5;

  autoTable(doc, {
    startY: y,
    head: [['Hadir', 'Sakit', 'Izin', 'Tanpa Keterangan (Alpa)', 'Total Hari Tercatat', 'Persentase Kehadiran']],
    body: [[hadir, sakit, izin, alpa, totalAtt, rate]],
    styles: { fontSize: 8.2, halign: 'center', cellPadding: 2.4 },
    headStyles: { fillColor: [30, 58, 95], textColor: 255, fontStyle: 'bold' },
  });
  y = getLastTableY(doc, y) + 6;

  // Achievements
  const stuAch = data.achievements.filter((a) => a.studentId === student.id);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('C. Prestasi Akademik & Nonakademik', 14, y);
  y += 2.5;

  autoTable(doc, {
    startY: y,
    head: [['Tanggal', 'Kategori', 'Nama Prestasi', 'Tingkat', 'Peringkat']],
    body:
      stuAch.length > 0
        ? stuAch.map((a) => [formatDateId(a.date), a.category, a.title, a.level, a.rank])
        : [['-', '-', 'Belum ada catatan prestasi pada periode ini', '-', '-']],
    styles: { fontSize: 7.8, cellPadding: 2 },
    headStyles: { fillColor: [30, 58, 95], textColor: 255, fontStyle: 'bold' },
  });
  y = getLastTableY(doc, y) + 6;

  // Notes & Violations
  const stuNotes = data.notes.filter((n) => n.studentId === student.id);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('D. Catatan Perkembangan & Perilaku', 14, y);
  y += 2.5;

  autoTable(doc, {
    startY: y,
    head: [['Tanggal', 'Kategori', 'Judul & Uraian', 'Tindak Lanjut']],
    body:
      stuNotes.length > 0
        ? stuNotes.map((n) => [formatDateId(n.date), n.category, `${n.title}: ${n.description}`, n.followUp || '-'])
        : [['-', '-', 'Tidak ada catatan khusus; perkembangan berjalan baik.', '-']],
    styles: { fontSize: 7.8, cellPadding: 2 },
    headStyles: { fillColor: [30, 58, 95], textColor: 255, fontStyle: 'bold' },
  });
  y = getLastTableY(doc, y) + 6;

  const stuVio = data.violations.filter((v) => v.studentId === student.id);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('E. Catatan Pembinaan Kedisiplinan', 14, y);
  y += 2.5;

  autoTable(doc, {
    startY: y,
    head: [['Tanggal', 'Pelanggaran', 'Tingkat / Poin', 'Pembinaan', 'Status']],
    body:
      stuVio.length > 0
        ? stuVio.map((v) => [
            formatDateId(v.date),
            v.violationType,
            `${v.severity} (${v.points} poin)`,
            v.coachingAction || '-',
            v.status,
          ])
        : [['-', 'Tidak ada catatan pelanggaran kedisiplinan.', '-', '-', '-']],
    styles: { fontSize: 7.8, cellPadding: 2 },
    headStyles: { fillColor: [30, 58, 95], textColor: 255, fontStyle: 'bold' },
  });
  y = getLastTableY(doc, y) + 6;

  // Teacher recommendation box
  if (teacherRecommendation.trim()) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('F. Catatan & Rekomendasi Wali Kelas', 14, y);
    y += 2.5;
    autoTable(doc, {
      startY: y,
      theme: 'grid',
      body: [[teacherRecommendation.trim()]],
      styles: { fontSize: 8.3, cellPadding: 3.5, textColor: [30, 41, 59] },
    });
    y = getLastTableY(doc, y) + 2;
  }

  drawSignatures(doc, settings, y, true);
  doc.save(`laporan_${safeSlug(student.fullName)}_${settings.semester.toLowerCase()}.pdf`);
}

// 9. Multi-sheet Complete Class Workbook Excel
export async function exportFullWorkbookExcel(data: WorkspaceData) {
  const { settings, students, attendance, notes, violations, achievements, subjects, grades, schedules } = data;
  const studentMap = new Map(students.map((s) => [s.id, s]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  const studentsSheet: Row[] = [
    [
      headerCell('No'),
      headerCell('NIS'),
      headerCell('NISN'),
      headerCell('Nama Lengkap'),
      headerCell('L/P'),
      headerCell('Tempat Lahir'),
      headerCell('Tgl Lahir'),
      headerCell('Alamat'),
      headerCell('Nama Ayah'),
      headerCell('Nama Ibu'),
      headerCell('HP Ortu'),
      headerCell('Status'),
    ],
    ...students.map((s, i) => [
      { type: Number, value: i + 1 },
      s.nis,
      s.nisn || '-',
      s.fullName,
      s.gender,
      s.birthPlace || '-',
      s.birthDate || '-',
      s.address || '-',
      s.fatherName || '-',
      s.motherName || '-',
      s.fatherPhone || s.motherPhone || s.guardianPhone || '-',
      s.status,
    ]),
  ];

  const attendanceSheet: Row[] = [
    [
      headerCell('Tanggal'),
      headerCell('NIS'),
      headerCell('Nama Siswa'),
      headerCell('Status'),
      headerCell('Keterangan'),
      headerCell('Semester'),
      headerCell('Tahun Pelajaran'),
    ],
    ...[...attendance]
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((a) => [
        a.date,
        studentMap.get(a.studentId)?.nis || '-',
        studentMap.get(a.studentId)?.fullName || '-',
        a.status,
        a.note || '-',
        a.semester,
        a.academicYear,
      ]),
  ];

  const gradesSheet: Row[] = [
    [
      headerCell('Semester'),
      headerCell('Tahun'),
      headerCell('Nama Siswa'),
      headerCell('Mata Pelajaran'),
      headerCell('KKM'),
      headerCell('UH'),
      headerCell('Tugas'),
      headerCell('STS'),
      headerCell('SAS'),
      headerCell('Praktik'),
      headerCell('Nilai Akhir'),
      headerCell('Predikat'),
    ],
    ...grades.map((g) => [
      g.semester,
      g.academicYear,
      studentMap.get(g.studentId)?.fullName || '-',
      subjectMap.get(g.subjectId)?.name || '-',
      { type: Number, value: subjectMap.get(g.subjectId)?.kkm ?? 75 },
      { type: Number, value: g.dailyAvg },
      { type: Number, value: g.assignmentAvg },
      { type: Number, value: g.midterm },
      { type: Number, value: g.finalExam },
      { type: Number, value: g.practical },
      { type: Number, value: g.finalScore },
      g.predicate,
    ]),
  ];

  const notesSheet: Row[] = [
    [headerCell('Tanggal'), headerCell('Nama Siswa'), headerCell('Kategori'), headerCell('Judul'), headerCell('Uraian'), headerCell('Tindak Lanjut')],
    ...notes.map((n) => [n.date, studentMap.get(n.studentId)?.fullName || '-', n.category, n.title, n.description, n.followUp || '-']),
  ];

  const violationsSheet: Row[] = [
    [headerCell('Tanggal'), headerCell('Nama Siswa'), headerCell('Pelanggaran'), headerCell('Tingkat'), headerCell('Poin'), headerCell('Pembinaan'), headerCell('Status')],
    ...violations.map((v) => [
      v.date,
      studentMap.get(v.studentId)?.fullName || '-',
      v.violationType,
      v.severity,
      { type: Number, value: v.points },
      v.coachingAction || '-',
      v.status,
    ]),
  ];

  const achievementsSheet: Row[] = [
    [headerCell('Tanggal'), headerCell('Nama Siswa'), headerCell('Kategori'), headerCell('Prestasi'), headerCell('Tingkat'), headerCell('Peringkat'), headerCell('Penyelenggara')],
    ...achievements.map((a) => [a.date, studentMap.get(a.studentId)?.fullName || '-', a.category, a.title, a.level, a.rank, a.organizer || '-']),
  ];

  const scheduleSheet: Row[] = [
    [headerCell('Hari'), headerCell('Jam Ke'), headerCell('Mulai'), headerCell('Selesai'), headerCell('Pelajaran'), headerCell('Guru'), headerCell('Ruang')],
    ...schedules.map((s) => [s.day, { type: Number, value: s.periodNumber }, s.startTime, s.endTime, s.subjectName, s.teacherName || '-', s.room || '-']),
  ];

  await writeXlsxFile([
    { sheet: 'Data Siswa', data: studentsSheet, columns: [{ width: 6 }, { width: 13 }, { width: 15 }, { width: 26 }, { width: 6 }, { width: 16 }, { width: 12 }, { width: 28 }, { width: 20 }, { width: 20 }, { width: 16 }, { width: 11 }] },
    { sheet: 'Absensi', data: attendanceSheet, columns: [{ width: 12 }, { width: 13 }, { width: 26 }, { width: 10 }, { width: 28 }, { width: 10 }, { width: 14 }] },
    { sheet: 'Nilai', data: gradesSheet, columns: [{ width: 10 }, { width: 12 }, { width: 26 }, { width: 26 }, { width: 8 }, { width: 8 }, { width: 8 }, { width: 8 }, { width: 8 }, { width: 9 }, { width: 11 }, { width: 10 }] },
    { sheet: 'Catatan', data: notesSheet, columns: [{ width: 12 }, { width: 24 }, { width: 14 }, { width: 26 }, { width: 38 }, { width: 30 }] },
    { sheet: 'Pelanggaran', data: violationsSheet, columns: [{ width: 12 }, { width: 24 }, { width: 26 }, { width: 12 }, { width: 8 }, { width: 32 }, { width: 16 }] },
    { sheet: 'Prestasi', data: achievementsSheet, columns: [{ width: 12 }, { width: 24 }, { width: 14 }, { width: 30 }, { width: 16 }, { width: 14 }, { width: 24 }] },
    { sheet: 'Jadwal', data: scheduleSheet, columns: [{ width: 11 }, { width: 8 }, { width: 9 }, { width: 9 }, { width: 28 }, { width: 22 }, { width: 14 }] },
  ]).toFile(`administrasi_lengkap_${safeSlug(settings.className)}_${getTodayIso()}.xlsx`);
}
