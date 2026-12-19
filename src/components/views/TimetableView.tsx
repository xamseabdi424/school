import { FormEvent, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  DayOfWeek,
  DAYS_OF_WEEK,
  SchoolClass,
  TeacherRecord,
  TimetableSlot,
} from '../../types/school';
import { deleteTimetableSlot, saveTimetableSlot } from '../../lib/schoolService';
import { Modal } from '../Modal';

interface TimetableViewProps {
  slots: TimetableSlot[];
  classes: SchoolClass[];
  teachers: TeacherRecord[];
  canManage: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function TimetableView({
  slots,
  classes,
  teachers,
  canManage,
  onRefresh,
  onNotify,
}: TimetableViewProps) {
  const [classFilter, setClassFilter] = useState(classes[0]?.id || 'All');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    classId: classes[0]?.id || '',
    day: 'Saturday' as DayOfWeek,
    startTime: '08:00',
    endTime: '08:45',
    subjectName: '',
    teacherId: '',
    room: '',
  });

  const filtered = useMemo(
    () =>
      (classFilter === 'All' ? slots : slots.filter((s) => s.classId === classFilter)).sort(
        (a, b) => a.startTime.localeCompare(b.startTime)
      ),
    [slots, classFilter]
  );

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const cls = classes.find((c) => c.id === form.classId);
    if (!cls) {
      onNotify('Select a valid class.', 'error');
      return;
    }
    const teacher = teachers.find((t) => t.id === form.teacherId);
    // Conflict warning check for same teacher, day, overlapping time
    const conflict = slots.find(
      (s) =>
        s.teacherId &&
        form.teacherId &&
        s.teacherId === form.teacherId &&
        s.day === form.day &&
        s.startTime < form.endTime &&
        form.startTime < s.endTime
    );
    if (conflict) {
      onNotify(
        `Schedule conflict: ${teacher?.fullName || 'Teacher'} is already assigned to ${conflict.className} (${conflict.startTime}–${conflict.endTime}).`,
        'error'
      );
      return;
    }

    setSaving(true);
    try {
      await saveTimetableSlot({
        classId: cls.id,
        className: cls.name,
        day: form.day,
        startTime: form.startTime,
        endTime: form.endTime,
        subjectName: form.subjectName,
        teacherId: teacher?.id || '',
        teacherName: teacher?.fullName || 'Assigned Teacher',
        room: form.room || cls.roomNumber,
      });
      await onRefresh();
      setModalOpen(false);
      onNotify('Timetable period added.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to add period.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E2E7EE] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="h-9 px-3 text-xs bg-white border border-[#D8DFDB] rounded-lg"
        >
          <option value="All">All Classes</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        {canManage && (
          <button
            type="button"
            onClick={() => {
              setForm((f) => ({ ...f, classId: classes[0]?.id || '', room: classes[0]?.roomNumber || '' }));
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] rounded-lg cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Period
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {DAYS_OF_WEEK.map((day) => {
          const daySlots = filtered.filter((s) => s.day === day);
          return (
            <section
              key={day}
              className="bg-white border border-[#E2E7EE] rounded-xl overflow-hidden"
            >
              <div className="px-4 py-3 bg-[#F8FAFC] border-b border-[#EDF1F6] font-display text-sm font-bold text-[#0F1F35]">
                {day}
              </div>
              {daySlots.length === 0 ? (
                <div className="p-5 text-xs text-[#7A8680]">No lessons scheduled</div>
              ) : (
                <div className="divide-y divide-[#F1F4F2]">
                  {daySlots.map((slot) => (
                    <div key={slot.id} className="p-3.5 flex items-start justify-between gap-2">
                      <div>
                        <div className="font-mono text-[11px] font-semibold text-[#0B2A52] tabular-nums">
                          {slot.startTime} – {slot.endTime} · {slot.room}
                        </div>
                        <div className="text-sm font-semibold text-[#0F1F35] mt-0.5">
                          {slot.subjectName}
                        </div>
                        <div className="text-xs text-[#5B6660]">
                          {slot.className} · {slot.teacherName}
                        </div>
                      </div>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => void deleteTimetableSlot(slot.id).then(onRefresh)}
                          aria-label="Remove slot"
                          className="p-1 text-[#7A8680] hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        size="sm"
        title="Add Timetable Period"
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-[#3B4640] bg-white border border-[#D8DFDB] rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="tt-form"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] rounded-lg cursor-pointer"
            >
              Save Period
            </button>
          </>
        }
      >
        <form id="tt-form" onSubmit={handleSave} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Class</span>
              <select
                required
                value={form.classId}
                onChange={(e) => setForm({ ...form, classId: e.target.value })}
                className="mt-1 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Day</span>
              <select
                value={form.day}
                onChange={(e) => setForm({ ...form, day: e.target.value as DayOfWeek })}
                className="mt-1 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
              >
                {DAYS_OF_WEEK.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Start</span>
              <input
                type="time"
                required
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className="mt-1 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">End</span>
              <input
                type="time"
                required
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                className="mt-1 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
              />
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-semibold text-[#37413C]">Subject</span>
            <input
              type="text"
              required
              placeholder="e.g. Mathematics"
              value={form.subjectName}
              onChange={(e) => setForm({ ...form, subjectName: e.target.value })}
              className="mt-1 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Teacher</span>
              <select
                value={form.teacherId}
                onChange={(e) => setForm({ ...form, teacherId: e.target.value })}
                className="mt-1 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
              >
                <option value="">Unassigned</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Room</span>
              <input
                type="text"
                value={form.room}
                onChange={(e) => setForm({ ...form, room: e.target.value })}
                className="mt-1 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
              />
            </label>
          </div>
        </form>
      </Modal>
    </div>
  );
}
