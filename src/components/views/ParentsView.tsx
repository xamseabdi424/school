import { FormEvent, useMemo, useState } from 'react';
import { Pencil, Plus, Search } from 'lucide-react';
import { ParentRecord, Student } from '../../types/school';
import { logAudit, saveParent } from '../../lib/schoolService';
import { Modal } from '../Modal';

interface ParentsViewProps {
  parents: ParentRecord[];
  students: Student[];
  actorName: string;
  actorRole: string;
  canManage: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function ParentsView({
  parents,
  students,
  actorName,
  actorRole,
  canManage,
  onRefresh,
  onNotify,
}: ParentsViewProps) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ParentRecord | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    fullName: '',
    relationship: 'Father' as ParentRecord['relationship'],
    phone: '',
    altPhone: '',
    email: '',
    address: '',
    authUid: '',
    primaryContact: true,
    notifyAttendance: true,
    notifyFees: true,
    notifyMessages: true,
    active: true,
    studentIds: [] as string[],
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return parents;
    return parents.filter(
      (p) =>
        p.fullName.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q)
    );
  }, [parents, search]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      fullName: '',
      relationship: 'Father',
      phone: '',
      altPhone: '',
      email: '',
      address: '',
      authUid: '',
      primaryContact: true,
      notifyAttendance: true,
      notifyFees: true,
      notifyMessages: true,
      active: true,
      studentIds: [],
    });
    setModalOpen(true);
  };

  const openEdit = (p: ParentRecord) => {
    setEditing(p);
    setForm({
      fullName: p.fullName,
      relationship: p.relationship,
      phone: p.phone,
      altPhone: p.altPhone,
      email: p.email,
      address: p.address,
      authUid: p.authUid,
      primaryContact: p.primaryContact,
      notifyAttendance: p.notifyAttendance,
      notifyFees: p.notifyFees,
      notifyMessages: p.notifyMessages,
      active: p.active,
      studentIds: p.studentIds || [],
    });
    setModalOpen(true);
  };

  const toggleStudent = (stuId: string) => {
    setForm((prev) => ({
      ...prev,
      studentIds: prev.studentIds.includes(stuId)
        ? prev.studentIds.filter((id) => id !== stuId)
        : [...prev.studentIds, stuId],
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveParent(form, editing?.id);
      await logAudit(
        editing ? 'Updated parent record' : 'Registered parent',
        'Parents',
        `${form.fullName} (${form.studentIds.length} child(ren) linked)`,
        actorName,
        actorRole
      );
      await onRefresh();
      setModalOpen(false);
      onNotify(editing ? 'Parent updated.' : 'Parent registered and children linked.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save parent.', 'error');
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
            placeholder="Search parent name, phone, email…"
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
            Register Parent
          </button>
        )}
      </div>

      <div className="bg-white border border-[#E2E7EE] rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center text-sm text-[#5B6660]">
            No parent records found. Register a parent and link one or more children.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E8ECEA] bg-[#F8FAFC] text-xs font-semibold text-[#5B6660]">
                  <th className="py-3 px-6">Parent / Guardian</th>
                  <th className="py-3 px-3">Contact</th>
                  <th className="py-3 px-3">Linked Children</th>
                  <th className="py-3 px-3">Portal Login</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F4F2]">
                {filtered.map((p) => {
                  const kids = students.filter((s) => p.studentIds?.includes(s.id));
                  return (
                    <tr key={p.id} className="hover:bg-[#FAFBF9]">
                      <td className="py-3.5 px-6">
                        <div className="font-semibold text-[#0F1F35]">{p.fullName}</div>
                        <div className="text-xs text-[#6B7670]">
                          {p.relationship} {p.primaryContact ? '· Primary Contact' : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="font-mono text-xs text-[#0F1F35] tabular-nums">{p.phone}</div>
                        <div className="text-xs text-[#6B7670]">{p.email || '—'}</div>
                      </td>
                      <td className="py-3.5 px-3 text-xs text-[#37413C]">
                        {kids.length === 0
                          ? 'No children linked'
                          : kids.map((k) => `${k.fullName} (${k.className})`).join(', ')}
                      </td>
                      <td className="py-3.5 px-3 text-xs">
                        {p.authUid ? (
                          <span className="text-[#0B2A52] font-medium">Linked</span>
                        ) : (
                          <span className="text-[#6B7670]">Not linked</span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-xs font-semibold">
                        <span className={p.active ? 'text-[#0B2A52]' : 'text-[#B91C1C]'}>
                          {p.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        {canManage && (
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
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
        title={editing ? `Edit ${editing.fullName}` : 'Register Parent / Guardian'}
        subtitle="Link one parent to multiple children and optionally bind their Google Account UID for Parent Portal access."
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
              form="parent-form"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {saving ? 'Saving…' : 'Save Parent'}
            </button>
          </>
        }
      >
        <form id="parent-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Relationship</span>
              <select
                value={form.relationship}
                onChange={(e) =>
                  setForm({ ...form, relationship: e.target.value as ParentRecord['relationship'] })
                }
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
              >
                <option value="Father">Father</option>
                <option value="Mother">Mother</option>
                <option value="Guardian">Guardian</option>
              </select>
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Phone Number</span>
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="mt-1.5 w-full h-10 px-3 text-sm font-mono bg-white border border-[#D8DFDB] rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Alternative Phone</span>
              <input
                type="tel"
                value={form.altPhone}
                onChange={(e) => setForm({ ...form, altPhone: e.target.value })}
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
              <span className="text-xs font-semibold text-[#37413C]">Address</span>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Portal User ID (Optional)</span>
              <input
                type="text"
                placeholder="Paste parent's Firebase Auth UID"
                value={form.authUid}
                onChange={(e) => setForm({ ...form, authUid: e.target.value })}
                className="mt-1.5 w-full h-10 px-3 text-xs font-mono bg-white border border-[#D8DFDB] rounded-lg"
              />
            </label>
          </div>

          <div>
            <span className="text-xs font-semibold text-[#37413C]">Link Children</span>
            <div className="mt-2 max-h-40 overflow-y-auto border border-[#E2E6E4] rounded-lg divide-y divide-[#F1F4F2]">
              {students.map((s) => (
                <label
                  key={s.id}
                  className="flex items-center justify-between px-3 py-2 text-xs hover:bg-[#F8FAF9] cursor-pointer"
                >
                  <span>
                    <span className="font-semibold text-[#0F1F35]">{s.fullName}</span> · {s.className} ({s.studentCode})
                  </span>
                  <input
                    type="checkbox"
                    checked={form.studentIds.includes(s.id)}
                    onChange={() => toggleStudent(s.id)}
                    className="rounded border-[#C5CFC9] text-[#0B2A52]"
                  />
                </label>
              ))}
              {students.length === 0 && (
                <div className="p-3 text-xs text-[#6B7670]">Enroll students first to link them.</div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-5 pt-1 text-xs text-[#37413C]">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.primaryContact}
                onChange={(e) => setForm({ ...form, primaryContact: e.target.checked })}
              />
              Primary contact
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.notifyAttendance}
                onChange={(e) => setForm({ ...form, notifyAttendance: e.target.checked })}
              />
              Attendance alerts
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.notifyFees}
                onChange={(e) => setForm({ ...form, notifyFees: e.target.checked })}
              />
              Fee reminders
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm({ ...form, active: e.target.checked })}
              />
              Active account
            </label>
          </div>
        </form>
      </Modal>
    </div>
  );
}
