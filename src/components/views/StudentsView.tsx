import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Archive, ArrowUpRight, Download, Pencil, Plus, Printer, Search } from 'lucide-react';
import {
  CurrencyCode,
  Gender,
  SchoolClass,
  SchoolConfig,
  Student,
  StudentStatus,
} from '../../types/school';
import { logAudit, saveStudent, updateStudentStatusOrClass } from '../../lib/schoolService';
import { downloadCsv, formatCurrency, todayIso } from '../../lib/format';
import { Modal } from '../Modal';

interface StudentsViewProps {
  classes: SchoolClass[];
  students: Student[];
  config: SchoolConfig;
  actorName: string;
  actorRole: string;
  canManage: boolean;
  openEnrollSignal: number;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function StudentsView({
  classes,
  students,
  config,
  actorName,
  actorRole,
  canManage,
  openEnrollSignal,
  onRefresh,
  onNotify,
}: StudentsViewProps) {
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | StudentStatus>('Active');
  const [modalOpen, setModalOpen] = useState(false);
  const [promoteStudent, setPromoteStudent] = useState<Student | null>(null);
  const [targetClassId, setTargetClassId] = useState('');
  const [editing, setEditing] = useState<Student | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    studentCode: '',
    fullName: '',
    gender: 'Male' as Gender,
    dateOfBirth: '2017-01-01',
    photoUrl: '',
    classId: '',
    section: 'A',
    academicYear: config.academicYear,
    guardianName: '',
    guardianPhone: '',
    emergencyContact: '',
    address: '',
    enrollmentDate: todayIso(),
    monthlyFee: '25',
    discountAmount: '0',
    currency: config.defaultCurrency,
    status: 'Active' as StudentStatus,
  });

  const openEnroll = () => {
    const def = classes[0];
    if (!def) {
      onNotify('Create at least one class first.', 'error');
      return;
    }
    setEditing(null);
    setForm({
      studentCode: `IKH-${new Date().getFullYear()}-${String(students.length + 1).padStart(3, '0')}`,
      fullName: '',
      gender: 'Male',
      dateOfBirth: def.level === 'KG' ? '2021-05-10' : '2016-05-10',
      photoUrl: '',
      classId: def.id,
      section: def.section || 'A',
      academicYear: config.academicYear,
      guardianName: '',
      guardianPhone: '',
      emergencyContact: '',
      address: '',
      enrollmentDate: todayIso(),
      monthlyFee: String(def.monthlyTuition),
      discountAmount: '0',
      currency: def.currency || config.defaultCurrency,
      status: 'Active',
    });
    setModalOpen(true);
  };

  useEffect(() => {
    if (openEnrollSignal > 0 && canManage) openEnroll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openEnrollSignal]);

  const openEdit = (s: Student) => {
    setEditing(s);
    setForm({
      studentCode: s.studentCode,
      fullName: s.fullName,
      gender: s.gender,
      dateOfBirth: s.dateOfBirth,
      photoUrl: s.photoUrl || '',
      classId: s.classId,
      section: s.section || 'A',
      academicYear: s.academicYear || config.academicYear,
      guardianName: s.guardianName,
      guardianPhone: s.guardianPhone,
      emergencyContact: s.emergencyContact || s.guardianPhone,
      address: s.address,
      enrollmentDate: s.enrollmentDate,
      monthlyFee: String(s.monthlyFee),
      discountAmount: String(s.discountAmount),
      currency: s.currency || 'USD',
      status: s.status,
    });
    setModalOpen(true);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (classFilter !== 'All' && s.classId !== classFilter) return false;
      if (statusFilter !== 'All' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        s.guardianName.toLowerCase().includes(q) ||
        s.guardianPhone.toLowerCase().includes(q)
      );
    });
  }, [students, search, classFilter, statusFilter]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cls = classes.find((c) => c.id === form.classId);
    if (!cls) return;
    setSaving(true);
    try {
      await saveStudent(
        {
          ...form,
          level: cls.level,
          className: cls.name,
          monthlyFee: Number(form.monthlyFee) || 0,
          discountAmount: Number(form.discountAmount) || 0,
          parentIds: editing?.parentIds || [],
        },
        editing?.id
      );
      await logAudit(
        editing ? 'Updated student profile' : 'Registered student',
        'Students',
        `${form.fullName} (${form.studentCode}) → ${cls.name}`,
        actorName,
        actorRole
      );
      await onRefresh();
      setModalOpen(false);
      onNotify(editing ? 'Student updated.' : 'Student registered.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save student.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePromote = async () => {
    if (!promoteStudent) return;
    const cls = classes.find((c) => c.id === targetClassId);
    if (!cls) return;
    await updateStudentStatusOrClass(promoteStudent.id, {
      classId: cls.id,
      className: cls.name,
      level: cls.level,
      section: cls.section,
      monthlyFee: cls.monthlyTuition,
    });
    await logAudit(
      'Promoted / transferred student',
      'Students',
      `${promoteStudent.fullName} moved from ${promoteStudent.className} to ${cls.name}`,
      actorName,
      actorRole
    );
    await onRefresh();
    setPromoteStudent(null);
    onNotify(`${promoteStudent.fullName} moved to ${cls.name}.`);
  };

  const handleArchive = async (s: Student) => {
    await updateStudentStatusOrClass(s.id, { status: 'Archived' });
    await logAudit('Archived student', 'Students', `${s.fullName} (${s.studentCode})`, actorName, actorRole);
    await onRefresh();
    onNotify(`${s.fullName} archived (soft-deleted safely).`);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E2E7EE] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-[#6B7670] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, ID, guardian…"
              className="w-full h-9 pl-9 pr-3 text-xs bg-[#F7F9F8] border border-[#DCE2DE] rounded-lg"
            />
          </div>
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="h-9 px-3 text-xs bg-white border border-[#DCE2DE] rounded-lg"
          >
            <option value="All">All Classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | StudentStatus)}
            className="h-9 px-3 text-xs bg-white border border-[#DCE2DE] rounded-lg"
          >
            <option value="Active">Active</option>
            <option value="All">All Statuses</option>
            <option value="Transferred">Transferred</option>
            <option value="Graduated">Graduated</option>
            <option value="Archived">Archived</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F1F35] bg-white border border-[#DCE2DE] rounded-lg cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                `ikhlaas_students_${todayIso()}.csv`,
                ['ID', 'Name', 'Gender', 'Class', 'Section', 'Guardian', 'Phone', 'Fee', 'Currency', 'Status'],
                filtered.map((s) => [s.studentCode, s.fullName, s.gender, s.className, s.section, s.guardianName, s.guardianPhone, s.monthlyFee, s.currency, s.status])
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F1F35] bg-white border border-[#DCE2DE] rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          {canManage && (
            <button
              type="button"
              onClick={openEnroll}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Register Student
            </button>
          )}
        </div>
      </div>

      <div className="bg-white border border-[#E2E7EE] rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center text-sm text-[#5B6660]">No matching students.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E8ECEA] text-xs font-semibold text-[#5B6660]">
                  <th className="py-3 px-6">Student</th>
                  <th className="py-3 px-3">Class &amp; Section</th>
                  <th className="py-3 px-3">Guardian</th>
                  <th className="py-3 px-3 text-right">Monthly Fee</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-6 text-right no-print">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F4F2]">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-[#FAFBF9]">
                    <td className="py-3.5 px-6">
                      <div className="font-semibold text-[#0F1F35]">{s.fullName}</div>
                      <div className="text-xs font-mono text-[#6B7670]">{s.studentCode} · {s.gender}</div>
                    </td>
                    <td className="py-3.5 px-3 text-xs text-[#37413C]">
                      <div className="font-semibold">{s.className} ({s.section})</div>
                      <div className="text-[#6B7670]">{s.level}</div>
                    </td>
                    <td className="py-3.5 px-3 text-xs">
                      <div className="text-[#0F1F35]">{s.guardianName}</div>
                      <div className="font-mono text-[#6B7670]">{s.guardianPhone}</div>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-xs font-semibold text-[#0B2A52] tabular-nums">
                      {formatCurrency(Math.max(0, s.monthlyFee - s.discountAmount), s.currency || 'USD')}
                    </td>
                    <td className="py-3.5 px-3 text-xs font-semibold">
                      <span className={s.status === 'Active' ? 'text-[#0B2A52]' : 'text-[#D97706]'}>
                        {s.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap no-print">
                      {canManage && (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(s)}
                            title="Edit student"
                            className="p-1.5 text-[#5B6660] hover:text-[#0F1F35] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPromoteStudent(s);
                              setTargetClassId(s.classId);
                            }}
                            title="Promote or transfer class"
                            className="p-1.5 text-[#5B6660] hover:text-[#0B2A52] cursor-pointer"
                          >
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                          {s.status !== 'Archived' && (
                            <button
                              type="button"
                              onClick={() => void handleArchive(s)}
                              title="Archive student"
                              className="p-1.5 text-[#5B6660] hover:text-[#D97706] cursor-pointer"
                            >
                              <Archive className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Enroll / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        size="lg"
        title={editing ? `Edit ${editing.fullName}` : 'Register New Student'}
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-xs font-semibold text-[#3B4640] bg-white border border-[#D8DFDB] rounded-lg cursor-pointer">
              Cancel
            </button>
            <button type="submit" form="stu-form" disabled={saving} className="px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] rounded-lg cursor-pointer">
              {saving ? 'Saving…' : 'Save Student'}
            </button>
          </>
        }
      >
        <form id="stu-form" onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Student ID</span>
              <input type="text" required value={form.studentCode} onChange={(e) => setForm({ ...form, studentCode: e.target.value })} className="mt-1 w-full h-10 px-3 text-sm font-mono bg-white border border-[#D8DFDB] rounded-lg" />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-semibold text-[#37413C]">Full Name</span>
              <input type="text" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="mt-1 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg" />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Gender</span>
              <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value as Gender })} className="mt-1 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg">
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Date of Birth</span>
              <input type="date" required value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} className="mt-1 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg" />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Class</span>
              <select required value={form.classId} onChange={(e) => {
                const c = classes.find((cl) => cl.id === e.target.value);
                setForm({ ...form, classId: e.target.value, section: c?.section || 'A', monthlyFee: !editing && c ? String(c.monthlyTuition) : form.monthlyFee, currency: !editing && c ? c.currency : form.currency });
              }} className="mt-1 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg">
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.level})</option>)}
              </select>
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Guardian Name</span>
              <input type="text" required value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })} className="mt-1 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg" />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Guardian Phone</span>
              <input type="tel" required value={form.guardianPhone} onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })} className="mt-1 w-full h-10 px-3 text-sm font-mono bg-white border border-[#D8DFDB] rounded-lg" />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Emergency Contact</span>
              <input type="tel" value={form.emergencyContact} onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })} className="mt-1 w-full h-10 px-3 text-sm font-mono bg-white border border-[#D8DFDB] rounded-lg" />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Monthly Fee</span>
              <input type="number" required min="0" step="0.01" value={form.monthlyFee} onChange={(e) => setForm({ ...form, monthlyFee: e.target.value })} className="mt-1 w-full h-10 px-3 text-sm font-mono bg-white border border-[#D8DFDB] rounded-lg" />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Currency</span>
              <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value as CurrencyCode })} className="mt-1 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg">
                <option value="USD">USD</option>
                <option value="SLSH">SLSH</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Discount</span>
              <input type="number" min="0" step="0.01" value={form.discountAmount} onChange={(e) => setForm({ ...form, discountAmount: e.target.value })} className="mt-1 w-full h-10 px-3 text-sm font-mono bg-white border border-[#D8DFDB] rounded-lg" />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Status</span>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as StudentStatus })} className="mt-1 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg">
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
                <option value="Transferred">Transferred</option>
                <option value="Graduated">Graduated</option>
                <option value="Archived">Archived</option>
              </select>
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-semibold text-[#37413C]">Address</span>
            <input type="text" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="mt-1 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg" />
          </label>
        </form>
      </Modal>

      {/* Promote / Transfer Modal */}
      <Modal
        open={Boolean(promoteStudent)}
        onClose={() => setPromoteStudent(null)}
        size="sm"
        title="Promote or Transfer Student"
        subtitle={promoteStudent ? `${promoteStudent.fullName} (currently ${promoteStudent.className})` : undefined}
        footer={
          <>
            <button type="button" onClick={() => setPromoteStudent(null)} className="px-4 py-2 text-xs font-semibold text-[#3B4640] bg-white border border-[#D8DFDB] rounded-lg cursor-pointer">
              Cancel
            </button>
            <button type="button" onClick={() => void handlePromote()} className="px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] rounded-lg cursor-pointer">
              Confirm Move
            </button>
          </>
        }
      >
        <label className="block">
          <span className="text-xs font-semibold text-[#37413C]">Select Destination Class</span>
          <select value={targetClassId} onChange={(e) => setTargetClassId(e.target.value)} className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg">
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.level})</option>)}
          </select>
        </label>
      </Modal>
    </div>
  );
}
