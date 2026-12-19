import { FormEvent, useMemo, useState } from 'react';
import { Pencil, Plus, Search } from 'lucide-react';
import { Gender, SchoolClass, TeacherRecord } from '../../types/school';
import { logAudit, saveTeacher } from '../../lib/schoolService';
import { todayIso } from '../../lib/format';
import { Modal } from '../Modal';

interface TeachersViewProps {
  teachers: TeacherRecord[];
  classes: SchoolClass[];
  actorName: string;
  actorRole: string;
  canManage: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function TeachersView({
  teachers,
  classes,
  actorName,
  actorRole,
  canManage,
  onRefresh,
  onNotify,
}: TeachersViewProps) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TeacherRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [subjectsText, setSubjectsText] = useState('');

  const [form, setForm] = useState({
    teacherCode: '',
    fullName: '',
    gender: 'Female' as Gender,
    phone: '',
    email: '',
    address: '',
    qualifications: '',
    assignedClassIds: [] as string[],
    employmentDate: todayIso(),
    status: 'Active' as TeacherRecord['status'],
    authUid: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return teachers;
    return teachers.filter(
      (t) =>
        t.fullName.toLowerCase().includes(q) ||
        t.teacherCode.toLowerCase().includes(q) ||
        t.phone.toLowerCase().includes(q)
    );
  }, [teachers, search]);

  const openCreate = () => {
    setEditing(null);
    setSubjectsText('Mathematics, English');
    setForm({
      teacherCode: `TCH-${String(teachers.length + 1).padStart(3, '0')}`,
      fullName: '',
      gender: 'Female',
      phone: '',
      email: '',
      address: '',
      qualifications: '',
      assignedClassIds: [],
      employmentDate: todayIso(),
      status: 'Active',
      authUid: '',
    });
    setModalOpen(true);
  };

  const openEdit = (t: TeacherRecord) => {
    setEditing(t);
    setSubjectsText((t.subjectNames || []).join(', '));
    setForm({
      teacherCode: t.teacherCode,
      fullName: t.fullName,
      gender: t.gender,
      phone: t.phone,
      email: t.email,
      address: t.address,
      qualifications: t.qualifications,
      assignedClassIds: t.assignedClassIds || [],
      employmentDate: t.employmentDate,
      status: t.status,
      authUid: t.authUid || '',
    });
    setModalOpen(true);
  };

  const toggleClass = (clsId: string) => {
    setForm((prev) => ({
      ...prev,
      assignedClassIds: prev.assignedClassIds.includes(clsId)
        ? prev.assignedClassIds.filter((id) => id !== clsId)
        : [...prev.assignedClassIds, clsId],
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const subjectNames = subjectsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    setSaving(true);
    try {
      await saveTeacher({ ...form, subjectNames }, editing?.id);
      await logAudit(
        editing ? 'Updated teacher profile' : 'Registered teacher',
        'Teachers',
        `${form.fullName} (${form.assignedClassIds.length} class(es) assigned)`,
        actorName,
        actorRole
      );
      await onRefresh();
      setModalOpen(false);
      onNotify(editing ? 'Teacher profile updated.' : 'Teacher registered.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save teacher.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E2E7EE] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-[#6B7670] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search teacher name, ID, phone…"
            className="w-full h-9 pl-9 pr-3 text-xs bg-[#F7F9F8] border border-[#DCE2DE] rounded-lg focus:outline-none focus:border-[#0B2A52]"
          />
        </div>
        {canManage && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] rounded-lg cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Register Teacher
          </button>
        )}
      </div>

      <div className="bg-white border border-[#E2E7EE] rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center text-sm text-[#5B6660]">
            No teachers registered yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E8ECEA] bg-[#F8FAFC] text-xs font-semibold text-[#5B6660]">
                  <th className="py-3 px-6">Teacher</th>
                  <th className="py-3 px-3">Contact</th>
                  <th className="py-3 px-3">Subjects</th>
                  <th className="py-3 px-3">Assigned Classes</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F4F2]">
                {filtered.map((t) => {
                  const classNames = classes
                    .filter((c) => t.assignedClassIds?.includes(c.id))
                    .map((c) => c.name);
                  return (
                    <tr key={t.id} className="hover:bg-[#FAFBF9]">
                      <td className="py-3.5 px-6">
                        <div className="font-semibold text-[#0F1F35]">{t.fullName}</div>
                        <div className="text-xs font-mono text-[#6B7670]">
                          {t.teacherCode} · {t.qualifications || t.gender}
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="font-mono text-xs text-[#0F1F35] tabular-nums">{t.phone}</div>
                        <div className="text-xs text-[#6B7670]">{t.email || '—'}</div>
                      </td>
                      <td className="py-3.5 px-3 text-xs text-[#37413C]">
                        {(t.subjectNames || []).join(', ') || '—'}
                      </td>
                      <td className="py-3.5 px-3 text-xs text-[#37413C]">
                        {classNames.join(', ') || 'Unassigned'}
                      </td>
                      <td className="py-3.5 px-3 text-xs font-semibold">
                        <span
                          className={
                            t.status === 'Active'
                              ? 'text-[#0B2A52]'
                              : t.status === 'On Leave'
                                ? 'text-[#D97706]'
                                : 'text-[#B91C1C]'
                          }
                        >
                          {t.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        {canManage && (
                          <button
                            type="button"
                            onClick={() => openEdit(t)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B2A52] hover:underline cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        size="lg"
        title={editing ? `Edit ${editing.fullName}` : 'Register Teacher'}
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
              form="teacher-form"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {saving ? 'Saving…' : 'Save Teacher'}
            </button>
          </>
        }
      >
        <form id="teacher-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Teacher ID</span>
              <input
                type="text"
                required
                value={form.teacherCode}
                onChange={(e) => setForm({ ...form, teacherCode: e.target.value })}
                className="mt-1.5 w-full h-10 px-3 text-sm font-mono bg-white border border-[#D8DFDB] rounded-lg"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-semibold text-[#37413C]">Full Name</span>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
              />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Gender</span>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value as Gender })}
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Phone</span>
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="mt-1.5 w-full h-10 px-3 text-sm font-mono bg-white border border-[#D8DFDB] rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Email</span>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
              />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Qualifications</span>
              <input
                type="text"
                placeholder="e.g. B.Ed Science & Math"
                value={form.qualifications}
                onChange={(e) => setForm({ ...form, qualifications: e.target.value })}
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Subjects (comma-separated)</span>
              <input
                type="text"
                value={subjectsText}
                onChange={(e) => setSubjectsText(e.target.value)}
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
              />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Employment Date</span>
              <input
                type="date"
                value={form.employmentDate}
                onChange={(e) => setForm({ ...form, employmentDate: e.target.value })}
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Status</span>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as TeacherRecord['status'] })}
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
              >
                <option value="Active">Active</option>
                <option value="On Leave">On Leave</option>
                <option value="Inactive">Inactive</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Login UID (Optional)</span>
              <input
                type="text"
                value={form.authUid}
                onChange={(e) => setForm({ ...form, authUid: e.target.value })}
                className="mt-1.5 w-full h-10 px-3 text-xs font-mono bg-white border border-[#D8DFDB] rounded-lg"
              />
            </label>
          </div>
          <div>
            <span className="text-xs font-semibold text-[#37413C]">Assign Classes</span>
            <div className="mt-2 flex flex-wrap gap-2">
              {classes.map((c) => {
                const checked = form.assignedClassIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleClass(c.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                      checked
                        ? 'bg-[#0B2A52] text-white border-[#0B2A52]'
                        : 'bg-white text-[#37413C] border-[#D8DFDB] hover:bg-[#F5F7F6]'
                    }`}
                  >
                    {c.name}
                  </button>
                );
              })}
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
