import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Pencil, Plus, Printer, Trash2 } from 'lucide-react';
import {
  DAYS_OF_WEEK,
  type DayOfWeek,
  type ScheduleSlot,
  type SchoolSettings,
  type Subject,
} from '../../types/index.ts';
import { scheduleInputSchema } from '../../lib/validation.ts';
import { exportScheduleExcel, exportSchedulePdf } from '../../lib/exportUtils.ts';
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  ConfirmDialog,
  EmptyState,
  INPUT_CLS,
  LABEL_CLS,
  Modal,
  PageHeader,
  SchoolLogo,
} from '../ui/Common.tsx';

type ScheduleFormState = Omit<ScheduleSlot, 'id' | 'ownerId'>;

export function ScheduleView({
  settings,
  subjects,
  schedules,
  onSave,
  onDelete,
}: {
  settings: SchoolSettings;
  subjects: Subject[];
  schedules: ScheduleSlot[];
  onSave: (input: ScheduleFormState, existingId?: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [dayFilter, setDayFilter] = useState<'ALL' | DayOfWeek>('ALL');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ScheduleSlot | null>(null);
  const [form, setForm] = useState<ScheduleFormState>({
    day: 'Senin',
    periodNumber: 1,
    startTime: '07:00',
    endTime: '08:20',
    subjectId: '',
    subjectName: '',
    teacherName: '',
    room: settings.className,
    isBreak: false,
    notes: '',
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<ScheduleSlot | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const grouped = useMemo(() => {
    const days = dayFilter === 'ALL' ? DAYS_OF_WEEK : [dayFilter];
    return days.map((day) => ({
      day,
      slots: schedules
        .filter((s) => s.day === day)
        .sort((a, b) => a.periodNumber - b.periodNumber || a.startTime.localeCompare(b.startTime)),
    }));
  }, [schedules, dayFilter]);

  const openAdd = (day: DayOfWeek = 'Senin') => {
    const existingCount = schedules.filter((s) => s.day === day).length;
    setEditing(null);
    setForm({
      day,
      periodNumber: Math.min(15, existingCount + 1),
      startTime: '07:00',
      endTime: '08:20',
      subjectId: '',
      subjectName: '',
      teacherName: '',
      room: settings.className,
      isBreak: false,
      notes: '',
    });
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (slot: ScheduleSlot) => {
    setEditing(slot);
    const { id: _id, ownerId: _o, ...rest } = slot;
    setForm(rest);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSelectSubject = (subId: string) => {
    const found = subjects.find((s) => s.id === subId);
    if (found) {
      setForm((prev) => ({
        ...prev,
        subjectId: found.id,
        subjectName: found.name,
        teacherName: found.teacherName || prev.teacherName,
        isBreak: false,
      }));
    } else {
      setForm((prev) => ({ ...prev, subjectId: '' }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = scheduleInputSchema.safeParse({
      ...form,
      periodNumber: Number(form.periodNumber),
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Periksa kembali isian jadwal.');
      return;
    }
    setSaving(true);
    try {
      await onSave(parsed.data, editing?.id);
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan jadwal.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Jadwal Pelajaran"
        meta={`Kelas ${settings.className} · Semester ${settings.semester} ${settings.academicYear} · ${schedules.length} sesi terdaftar`}
        actions={
          <>
            <button
              type="button"
              onClick={() => window.print()}
              disabled={schedules.length === 0}
              className={BTN_SECONDARY}
            >
              <Printer className="w-4 h-4" />
              Cetak
            </button>
            <button
              type="button"
              onClick={() => void exportSchedulePdf(settings, schedules)}
              disabled={schedules.length === 0}
              className={BTN_SECONDARY}
            >
              <Download className="w-4 h-4" />
              PDF
            </button>
            <button
              type="button"
              onClick={() => void exportScheduleExcel(settings, schedules)}
              disabled={schedules.length === 0}
              className={BTN_SECONDARY}
            >
              <FileSpreadsheet className="w-4 h-4" />
              Excel
            </button>
            <button type="button" onClick={() => openAdd()} className={BTN_PRIMARY}>
              <Plus className="w-4 h-4" />
              Tambah Jam
            </button>
          </>
        }
      />

      {/* Print header */}
      <div className="hidden print-only mb-5 pb-3 border-b-2 border-slate-900">
        <div className="flex items-center gap-3">
          <SchoolLogo src={settings.logoUrl} schoolName={settings.schoolName} size="lg" />
          <div>
            <h2 className="text-lg font-bold uppercase">{settings.schoolName}</h2>
            <p className="text-xs text-slate-600">{settings.schoolAddress}</p>
            <p className="text-xs font-semibold mt-1">
              Jadwal Pelajaran Kelas {settings.className} · Semester {settings.semester}{' '}
              {settings.academicYear}
            </p>
          </div>
        </div>
      </div>

      {/* Day filter bar */}
      <div className="no-print mb-5 overflow-x-auto pb-1">
        <div className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
          {(['ALL', ...DAYS_OF_WEEK] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDayFilter(d)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                dayFilter === d
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {d === 'ALL' ? 'Semua Hari' : d}
            </button>
          ))}
        </div>
      </div>

      {schedules.length === 0 ? (
        <EmptyState
          title="Jadwal pelajaran masih kosong"
          description="Susun jadwal harian kelas dari hari Senin hingga Sabtu, lengkap dengan waktu, guru pengampu, ruang, dan jam istirahat."
          actionLabel="Tambah Jam Pertama"
          onAction={() => openAdd('Senin')}
        />
      ) : (
        <div
          className={`grid grid-cols-1 ${
            dayFilter === 'ALL' ? 'md:grid-cols-2 xl:grid-cols-3' : 'max-w-2xl'
          } gap-5`}
        >
          {grouped.map(({ day, slots }) => (
            <section
              key={day}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden print-break-inside-avoid flex flex-col"
            >
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">{day}</h2>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    {slots.filter((s) => !s.isBreak).length} jam pelajaran
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openAdd(day)}
                  className="no-print text-xs font-medium text-accent hover:underline cursor-pointer"
                >
                  + Tambah
                </button>
              </div>

              {slots.length === 0 ? (
                <p className="p-5 text-xs text-slate-400 text-center">Belum ada jadwal.</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800 flex-1">
                  {slots.map((slot) => (
                    <li
                      key={slot.id}
                      className={`px-4 py-3 flex items-start justify-between gap-2 ${
                        slot.isBreak ? 'bg-slate-50/70 dark:bg-slate-950/40' : ''
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                          <span>Jam {slot.periodNumber}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {slot.startTime}–{slot.endTime}
                          </span>
                        </div>
                        <p
                          className={`text-sm mt-0.5 ${
                            slot.isBreak
                              ? 'italic text-slate-500 dark:text-slate-400'
                              : 'font-semibold text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {slot.subjectName}
                        </p>
                        {!slot.isBreak && (slot.teacherName || slot.room) && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                            {[slot.teacherName, slot.room].filter(Boolean).join(' · ')}
                          </p>
                        )}
                        {slot.notes && (
                          <p className="text-[11px] text-slate-400 mt-0.5">{slot.notes}</p>
                        )}
                      </div>
                      <div className="no-print flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEdit(slot)}
                          aria-label={`Edit jadwal ${slot.subjectName}`}
                          className="w-7 h-7 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(slot)}
                          aria-label={`Hapus jadwal ${slot.subjectName}`}
                          className="w-7 h-7 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      )}

      <Modal
        open={formOpen}
        title={editing ? 'Edit Sesi Jadwal' : 'Tambah Sesi Jadwal'}
        onClose={() => setFormOpen(false)}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="px-3 py-2 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="col-span-2 sm:col-span-1">
              <label className={LABEL_CLS}>Hari *</label>
              <select
                value={form.day}
                onChange={(e) => setForm({ ...form, day: e.target.value as DayOfWeek })}
                className={INPUT_CLS}
              >
                {DAYS_OF_WEEK.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Jam Ke *</label>
              <input
                type="number"
                required
                min={1}
                max={15}
                value={form.periodNumber}
                onChange={(e) => setForm({ ...form, periodNumber: Number(e.target.value) })}
                className={`${INPUT_CLS} font-mono`}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Mulai *</label>
              <input
                type="time"
                required
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className={`${INPUT_CLS} font-mono`}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Selesai *</label>
              <input
                type="time"
                required
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                className={`${INPUT_CLS} font-mono`}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isBreak}
              onChange={(e) =>
                setForm({
                  ...form,
                  isBreak: e.target.checked,
                  subjectId: e.target.checked ? '' : form.subjectId,
                  subjectName: e.target.checked ? 'Istirahat' : form.subjectName,
                  teacherName: e.target.checked ? '' : form.teacherName,
                })
              }
              className="w-4 h-4 rounded"
            />
            Tandai sebagai jam istirahat
          </label>

          {!form.isBreak && subjects.length > 0 && (
            <div>
              <label className={LABEL_CLS}>Pilih dari Mata Pelajaran (Opsional)</label>
              <select
                value={form.subjectId}
                onChange={(e) => handleSelectSubject(e.target.value)}
                className={INPUT_CLS}
              >
                <option value="">-- Ketik manual / kegiatan lain --</option>
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.code} — {sub.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className={LABEL_CLS}>
              {form.isBreak ? 'Label Istirahat *' : 'Mata Pelajaran / Kegiatan *'}
            </label>
            <input
              required
              maxLength={100}
              value={form.subjectName}
              onChange={(e) => setForm({ ...form, subjectName: e.target.value })}
              placeholder={form.isBreak ? 'Istirahat Pertama' : 'Contoh: Matematika / Upacara'}
              className={INPUT_CLS}
            />
          </div>

          {!form.isBreak && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={LABEL_CLS}>Guru Pengampu</label>
                <input
                  maxLength={120}
                  value={form.teacherName}
                  onChange={(e) => setForm({ ...form, teacherName: e.target.value })}
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Ruang</label>
                <input
                  maxLength={60}
                  value={form.room}
                  onChange={(e) => setForm({ ...form, room: e.target.value })}
                  placeholder={settings.className}
                  className={INPUT_CLS}
                />
              </div>
            </div>
          )}

          <div>
            <label className={LABEL_CLS}>Catatan Singkat</label>
            <input
              maxLength={200}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Opsional (mis. bawa jas lab / pakaian olahraga)"
              className={INPUT_CLS}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={() => setFormOpen(false)} className={BTN_SECONDARY}>
              Batal
            </button>
            <button type="submit" disabled={saving} className={BTN_PRIMARY}>
              {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Jadwal'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Hapus Sesi Jadwal"
        message={`Hapus "${deleting?.subjectName || ''}" pada hari ${deleting?.day || ''}?`}
        busy={deleteBusy}
        onConfirm={async () => {
          if (!deleting) return;
          setDeleteBusy(true);
          try {
            await onDelete(deleting.id);
            setDeleting(null);
          } finally {
            setDeleteBusy(false);
          }
        }}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
