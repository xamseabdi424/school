import { FormEvent, useMemo, useState } from 'react';
import { Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import {
  CurrencyCode,
  EducationLevel,
  SchoolClass,
  SchoolConfig,
  Student,
  Subject,
  TeacherRecord,
} from '../../types/school';
import {
  addStandardKGToClass8,
  deleteSchoolClass,
  deleteSubject,
  saveSchoolClass,
  saveSubject,
} from '../../lib/schoolService';
import { formatCurrency } from '../../lib/format';
import { Modal } from '../Modal';

interface ClassesViewProps {
  classes: SchoolClass[];
  subjects: Subject[];
  teachers: TeacherRecord[];
  students: Student[];
  config: SchoolConfig;
  canManage: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function ClassesView({
  classes,
  subjects,
  teachers,
  students,
  config,
  canManage,
  onRefresh,
  onNotify,
}: ClassesViewProps) {
  const [tab, setTab] = useState<'classes' | 'subjects'>('classes');
  const [modalOpen, setModalOpen] = useState(false);
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [editing, setEditing] = useState<SchoolClass | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    level: 'Primary' as EducationLevel,
    section: 'A',
    roomNumber: '',
    teacherId: '',
    monthlyTuition: '25',
    currency: config.defaultCurrency,
    capacity: '35',
    academicYear: config.academicYear,
  });

  const [subForm, setSubForm] = useState({
    name: '',
    code: '',
    classId: classes[0]?.id || '',
    teacherId: '',
  });

  const studentCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of students) {
      if (s.status === 'Active') map.set(s.classId, (map.get(s.classId) || 0) + 1);
    }
    return map;
  }, [students]);

  const handleAddK8 = async () => {
    setSaving(true);
    try {
      const existingNames = new Set(classes.map((c) => c.name.toLowerCase()));
      const added = await addStandardKGToClass8(existingNames, config.academicYear, config.defaultCurrency);
      await onRefresh();
      onNotify(
        added > 0
          ? `Added ${added} class(es) for KG & Class 1–8.`
          : 'KG and Class 1–8 already exist.'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to add classes.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openCreateClass = () => {
    setEditing(null);
    setForm({
      name: '',
      level: 'Primary',
      section: 'A',
      roomNumber: 'Room 1A',
      teacherId: '',
      monthlyTuition: '25',
      currency: config.defaultCurrency,
      capacity: '35',
      academicYear: config.academicYear,
    });
    setModalOpen(true);
  };

  const openEditClass = (cls: SchoolClass) => {
    setEditing(cls);
    setForm({
      name: cls.name,
      level: cls.level,
      section: cls.section,
      roomNumber: cls.roomNumber,
      teacherId: cls.teacherId || '',
      monthlyTuition: String(cls.monthlyTuition),
      currency: cls.currency || 'USD',
      capacity: String(cls.capacity),
      academicYear: cls.academicYear,
    });
    setModalOpen(true);
  };

  const submitClass = async (e: FormEvent) => {
    e.preventDefault();
    const tch = teachers.find((t) => t.id === form.teacherId);
    setSaving(true);
    try {
      await saveSchoolClass(
        {
          name: form.name,
          level: form.level,
          section: form.section,
          roomNumber: form.roomNumber,
          teacherId: tch?.id || '',
          teacherName: tch?.fullName || 'Unassigned',
          monthlyTuition: Number(form.monthlyTuition) || 0,
          currency: form.currency,
          capacity: Number(form.capacity) || 35,
          academicYear: form.academicYear,
        },
        editing?.id
      );
      await onRefresh();
      setModalOpen(false);
      onNotify(editing ? 'Class updated.' : 'Class created.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save class.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const submitSubject = async (e: FormEvent) => {
    e.preventDefault();
    const cls = classes.find((c) => c.id === subForm.classId);
    const tch = teachers.find((t) => t.id === subForm.teacherId);
    if (!cls) return;
    setSaving(true);
    try {
      await saveSubject({
        name: subForm.name,
        code: subForm.code,
        classId: cls.id,
        className: cls.name,
        teacherId: tch?.id || '',
        teacherName: tch?.fullName || 'Unassigned',
      });
      await onRefresh();
      setSubModalOpen(false);
      onNotify('Subject assigned.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save subject.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#E8ECEA] rounded-lg">
          <button
            type="button"
            onClick={() => setTab('classes')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              tab === 'classes' ? 'bg-white text-[#0F1F35] shadow-xs' : 'text-[#5B6660]'
            }`}
          >
            Classes &amp; Sections ({classes.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('subjects')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              tab === 'subjects' ? 'bg-white text-[#0F1F35] shadow-xs' : 'text-[#5B6660]'
            }`}
          >
            Subjects ({subjects.length})
          </button>
        </div>

        {canManage && tab === 'classes' && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleAddK8()}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B2A52] bg-[#EEF3F9] border border-[#CBD6E6] hover:bg-[#E1E9F4] rounded-lg cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Setup KG &amp; Class 1–8
            </button>
            <button
              type="button"
              onClick={openCreateClass}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Class
            </button>
          </div>
        )}

        {canManage && tab === 'subjects' && (
          <button
            type="button"
            onClick={() => {
              setSubForm({ name: '', code: '', classId: classes[0]?.id || '', teacherId: '' });
              setSubModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] rounded-lg cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Subject
          </button>
        )}
      </div>

      {tab === 'classes' ? (
        classes.length === 0 ? (
          <div className="bg-white border border-[#E2E7EE] rounded-xl p-12 text-center text-sm text-[#5B6660]">
            No classes yet. Click <strong>Setup KG &amp; Class 1–8</strong> or create a custom class.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {classes.map((cls) => {
              const enrolled = studentCounts.get(cls.id) || 0;
              return (
                <div key={cls.id} className="bg-white border border-[#E2E7EE] rounded-xl p-5">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-xs text-[#64706A]">
                        {cls.level} · Section {cls.section} · {cls.roomNumber}
                      </div>
                      <h3 className="font-display text-lg font-bold text-[#0F1F35] mt-0.5">
                        {cls.name}
                      </h3>
                    </div>
                    {canManage && (
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => openEditClass(cls)}
                          className="p-1.5 text-[#5B6660] hover:text-[#0F1F35] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteSchoolClass(cls.id).then(onRefresh)}
                          className="p-1.5 text-[#5B6660] hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="mt-4 pt-3 border-t border-[#F1F4F2] space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#64706A]">Class Teacher</span>
                      <span className="font-medium text-[#0F1F35]">{cls.teacherName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#64706A]">Tuition</span>
                      <span className="font-mono font-semibold text-[#0B2A52] tabular-nums">
                        {formatCurrency(cls.monthlyTuition, cls.currency)}/mo
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#64706A]">Enrollment</span>
                      <span className="font-mono text-[#0F1F35] tabular-nums">
                        {enrolled} / {cls.capacity}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="bg-white border border-[#E2E7EE] rounded-xl overflow-hidden">
          {subjects.length === 0 ? (
            <div className="p-12 text-center text-sm text-[#5B6660]">
              No subjects assigned yet. Add subjects for each class to customize exam mark sheets.
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E8ECEA] text-xs font-semibold text-[#5B6660]">
                  <th className="py-3 px-6">Subject</th>
                  <th className="py-3 px-3">Code</th>
                  <th className="py-3 px-3">Class</th>
                  <th className="py-3 px-3">Teacher</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F4F2]">
                {subjects.map((sub) => (
                  <tr key={sub.id}>
                    <td className="py-3 px-6 font-semibold text-[#0F1F35]">{sub.name}</td>
                    <td className="py-3 px-3 font-mono text-xs text-[#5B6660]">{sub.code}</td>
                    <td className="py-3 px-3 text-xs text-[#37413C]">{sub.className}</td>
                    <td className="py-3 px-3 text-xs text-[#37413C]">{sub.teacherName}</td>
                    <td className="py-3 px-6 text-right">
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => void deleteSubject(sub.id).then(onRefresh)}
                          className="text-xs text-[#B91C1C] hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Class Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Create Class'}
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
              form="cls-form"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] rounded-lg cursor-pointer"
            >
              Save Class
            </button>
          </>
        }
      >
        <form id="cls-form" onSubmit={submitClass} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <label className="block col-span-2">
              <span className="text-xs font-semibold text-[#37413C]">Class Name</span>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Section</span>
              <input
                type="text"
                required
                value={form.section}
                onChange={(e) => setForm({ ...form, section: e.target.value })}
                className="mt-1 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Education Level</span>
              <select
                value={form.level}
                onChange={(e) => setForm({ ...form, level: e.target.value as EducationLevel })}
                className="mt-1 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
              >
                <option value="KG">Kindergarten (KG)</option>
                <option value="Primary">Primary (Class 1–8)</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Class Teacher</span>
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
          </div>
          <div className="grid grid-cols-3 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Tuition Fee</span>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={form.monthlyTuition}
                onChange={(e) => setForm({ ...form, monthlyTuition: e.target.value })}
                className="mt-1 w-full h-10 px-3 text-sm font-mono bg-white border border-[#D8DFDB] rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Currency</span>
              <select
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value as CurrencyCode })}
                className="mt-1 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
              >
                <option value="USD">USD</option>
                <option value="SLSH">SLSH</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Room</span>
              <input
                type="text"
                value={form.roomNumber}
                onChange={(e) => setForm({ ...form, roomNumber: e.target.value })}
                className="mt-1 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
              />
            </label>
          </div>
        </form>
      </Modal>

      {/* Subject Modal */}
      <Modal
        open={subModalOpen}
        onClose={() => setSubModalOpen(false)}
        size="sm"
        title="Add Subject"
        footer={
          <>
            <button
              type="button"
              onClick={() => setSubModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-[#3B4640] bg-white border border-[#D8DFDB] rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="sub-form"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] rounded-lg cursor-pointer"
            >
              Save Subject
            </button>
          </>
        }
      >
        <form id="sub-form" onSubmit={submitSubject} className="space-y-3.5">
          <label className="block">
            <span className="text-xs font-semibold text-[#37413C]">Subject Name</span>
            <input
              type="text"
              required
              placeholder="e.g. Mathematics"
              value={subForm.name}
              onChange={(e) => setSubForm({ ...subForm, name: e.target.value })}
              className="mt-1 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-[#37413C]">Code</span>
            <input
              type="text"
              placeholder="MATH"
              value={subForm.code}
              onChange={(e) => setSubForm({ ...subForm, code: e.target.value })}
              className="mt-1 w-full h-10 px-3 text-sm font-mono bg-white border border-[#D8DFDB] rounded-lg"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-[#37413C]">Class</span>
            <select
              required
              value={subForm.classId}
              onChange={(e) => setSubForm({ ...subForm, classId: e.target.value })}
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
            <span className="text-xs font-semibold text-[#37413C]">Teacher</span>
            <select
              value={subForm.teacherId}
              onChange={(e) => setSubForm({ ...subForm, teacherId: e.target.value })}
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
        </form>
      </Modal>
    </div>
  );
}
