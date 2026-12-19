import { FormEvent, useEffect, useState } from 'react';
import { Database, Plus, Save, Trash2, UserCheck } from 'lucide-react';
import {
  CurrencyCode,
  GradingBand,
  SchoolConfig,
  StaffProfile,
  StaffRole,
} from '../../types/school';
import {
  fetchStaffProfiles,
  logAudit,
  saveSchoolConfig,
  saveStaffProfile,
} from '../../lib/schoolService';
import { Modal } from '../Modal';

interface SettingsViewProps {
  config: SchoolConfig;
  isSuperAdmin: boolean;
  actorName: string;
  actorRole: string;
  seeding: boolean;
  onSeedData: () => Promise<void>;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const ROLE_OPTIONS: StaffRole[] = [
  'Super Admin',
  'School Administrator',
  'Teacher',
  'Accountant',
  'Parent',
];

export function SettingsView({
  config,
  isSuperAdmin,
  actorName,
  actorRole,
  seeding,
  onSeedData,
  onRefresh,
  onNotify,
}: SettingsViewProps) {
  const [form, setForm] = useState<SchoolConfig>(config);
  const [saving, setSaving] = useState(false);

  const [staff, setStaff] = useState<StaffProfile[]>([]);
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffProfile | null>(null);
  const [staffForm, setStaffForm] = useState({
    userId: '',
    displayName: '',
    email: '',
    role: 'Teacher' as StaffRole,
    linkedRecordId: '',
    active: true,
  });

  useEffect(() => {
    setForm(config);
  }, [config]);

  useEffect(() => {
    if (!isSuperAdmin) return;
    fetchStaffProfiles()
      .then((list) => setStaff(list))
      .catch(() => {
        /* ignore if unavailable */
      });
  }, [isSuperAdmin]);

  const handleSaveConfig = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSchoolConfig(form);
      await logAudit(
        'Updated School Settings',
        'Settings',
        `Academic Year ${form.academicYear}, ${form.currentTerm}, rate ${form.slshPerUsd} SLSH/USD`,
        actorName,
        actorRole
      );
      await onRefresh();
      onNotify('School settings saved.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const updateGradeBand = (idx: number, patch: Partial<GradingBand>) => {
    setForm((prev) => ({
      ...prev,
      gradingScale: prev.gradingScale.map((b, i) => (i === idx ? { ...b, ...patch } : b)),
    }));
  };

  const addGradeBand = () => {
    setForm((prev) => ({
      ...prev,
      gradingScale: [...prev.gradingScale, { grade: 'E', minPercent: 40, remark: 'Fair' }],
    }));
  };

  const removeGradeBand = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      gradingScale: prev.gradingScale.filter((_, i) => i !== idx),
    }));
  };

  const openAddStaff = () => {
    setEditingStaff(null);
    setStaffForm({
      userId: '',
      displayName: '',
      email: '',
      role: 'Teacher',
      linkedRecordId: '',
      active: true,
    });
    setStaffModalOpen(true);
  };

  const openEditStaff = (member: StaffProfile) => {
    setEditingStaff(member);
    setStaffForm({
      userId: member.userId,
      displayName: member.displayName,
      email: member.email,
      role: member.role,
      linkedRecordId: member.linkedRecordId || '',
      active: member.active,
    });
    setStaffModalOpen(true);
  };

  const submitStaff = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await saveStaffProfile({
        ...staffForm,
        exists: Boolean(editingStaff),
      });
      await logAudit(
        editingStaff ? 'Updated User Role' : 'Granted User Access',
        'Settings',
        `${staffForm.displayName} (${staffForm.email}) → ${staffForm.role}`,
        actorName,
        actorRole
      );
      const list = await fetchStaffProfiles();
      setStaff(list);
      setStaffModalOpen(false);
      onNotify(editingStaff ? 'User profile updated.' : 'User access granted.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save user profile.', 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* School Identity, Currency, Alerts & Grading Scale */}
      <form onSubmit={handleSaveConfig} className="space-y-6">
        <section className="bg-white border border-[#E2E7EE] rounded-xl p-6">
          <div className="pb-4 border-b border-[#EDF1F6]">
            <h2 className="font-display text-base font-bold text-[#0F1F35]">
              School Profile &amp; Academic Term
            </h2>
            <p className="text-xs text-[#64706A] mt-0.5">
              Displayed on official fee receipts, exam report cards, and portal headers.
            </p>
          </div>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block sm:col-span-2">
              <span className="text-xs font-semibold text-[#44504A]">School Name</span>
              <input
                type="text"
                required
                disabled={!isSuperAdmin}
                maxLength={120}
                value={form.schoolName}
                onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg disabled:bg-[#F4F6F9] focus:outline-none focus:border-[#0B2A52]"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-semibold text-[#44504A]">Motto</span>
              <input
                type="text"
                disabled={!isSuperAdmin}
                maxLength={160}
                value={form.motto}
                onChange={(e) => setForm({ ...form, motto: e.target.value })}
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg disabled:bg-[#F4F6F9] focus:outline-none focus:border-[#0B2A52]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#44504A]">Phone Number</span>
              <input
                type="text"
                disabled={!isSuperAdmin}
                maxLength={40}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="mt-1.5 w-full h-10 px-3 text-sm font-mono bg-white border border-[#D7DDD9] rounded-lg disabled:bg-[#F4F6F9] focus:outline-none focus:border-[#0B2A52]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#44504A]">Official Email</span>
              <input
                type="email"
                required
                disabled={!isSuperAdmin}
                maxLength={160}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg disabled:bg-[#F4F6F9] focus:outline-none focus:border-[#0B2A52]"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-semibold text-[#44504A]">Campus Address</span>
              <input
                type="text"
                disabled={!isSuperAdmin}
                maxLength={200}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg disabled:bg-[#F4F6F9] focus:outline-none focus:border-[#0B2A52]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#44504A]">Academic Year</span>
              <input
                type="text"
                required
                disabled={!isSuperAdmin}
                pattern="[0-9]{4}-[0-9]{4}"
                value={form.academicYear}
                onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
                className="mt-1.5 w-full h-10 px-3 text-sm font-mono bg-white border border-[#D7DDD9] rounded-lg disabled:bg-[#F4F6F9] focus:outline-none focus:border-[#0B2A52]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#44504A]">Current Term</span>
              <input
                type="text"
                required
                disabled={!isSuperAdmin}
                maxLength={40}
                value={form.currentTerm}
                onChange={(e) => setForm({ ...form, currentTerm: e.target.value })}
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg disabled:bg-[#F4F6F9] focus:outline-none focus:border-[#0B2A52]"
              />
            </label>
          </div>
        </section>

        {/* Dual Currency Settings */}
        <section className="bg-white border border-[#E2E7EE] rounded-xl p-6">
          <div className="pb-4 border-b border-[#EDF1F6]">
            <h2 className="font-display text-base font-bold text-[#0F1F35]">
              Currency &amp; Exchange Rate (USD / SLSH)
            </h2>
            <p className="text-xs text-[#64706A] mt-0.5">
              Used for dual-currency tuition billing and consolidated USD-equivalent dashboard totals.
            </p>
          </div>
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-semibold text-[#44504A]">Default Billing Currency</span>
              <select
                disabled={!isSuperAdmin}
                value={form.defaultCurrency}
                onChange={(e) =>
                  setForm({ ...form, defaultCurrency: e.target.value as CurrencyCode })
                }
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg disabled:bg-[#F4F6F9]"
              >
                <option value="USD">USD ($)</option>
                <option value="SLSH">SLSH (Somaliland Shillings)</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#44504A]">Exchange Rate (SLSH per 1 USD)</span>
              <input
                type="number"
                min={1}
                step={1}
                required
                disabled={!isSuperAdmin}
                value={form.slshPerUsd}
                onChange={(e) =>
                  setForm({ ...form, slshPerUsd: Math.max(1, Number(e.target.value) || 8500) })
                }
                className="mt-1.5 w-full h-10 px-3 text-sm font-mono bg-white border border-[#D7DDD9] rounded-lg disabled:bg-[#F4F6F9] focus:outline-none focus:border-[#0B2A52]"
              />
            </label>
          </div>
        </section>

        {/* Attendance Notification Rules */}
        <section className="bg-white border border-[#E2E7EE] rounded-xl p-6">
          <div className="pb-4 border-b border-[#EDF1F6]">
            <h2 className="font-display text-base font-bold text-[#0F1F35]">
              Automatic Notification Rules
            </h2>
            <p className="text-xs text-[#64706A] mt-0.5">
              Choose which school events automatically create parent and staff alerts.
            </p>
          </div>
          <div className="mt-4 space-y-3">
            <label className="flex items-center gap-2.5 text-sm text-[#0F1F35]">
              <input
                type="checkbox"
                disabled={!isSuperAdmin}
                checked={form.notifyOnAbsent}
                onChange={(e) => setForm({ ...form, notifyOnAbsent: e.target.checked })}
                className="rounded border-[#C5CFC9] text-[#0B2A52]"
              />
              Alert parents/staff automatically when a student is marked <strong>Absent</strong>
            </label>
            <label className="flex items-center gap-2.5 text-sm text-[#0F1F35]">
              <input
                type="checkbox"
                disabled={!isSuperAdmin}
                checked={form.notifyOnLate}
                onChange={(e) => setForm({ ...form, notifyOnLate: e.target.checked })}
                className="rounded border-[#C5CFC9] text-[#0B2A52]"
              />
              Alert parents/staff automatically when a student is marked <strong>Late</strong>
            </label>
            <label className="flex items-center gap-2.5 text-sm text-[#0F1F35]">
              <input
                type="checkbox"
                disabled={!isSuperAdmin}
                checked={form.notifyOnFeeDue}
                onChange={(e) => setForm({ ...form, notifyOnFeeDue: e.target.checked })}
                className="rounded border-[#C5CFC9] text-[#0B2A52]"
              />
              Flag unpaid/overdue fee reminders in school notifications
            </label>
          </div>
        </section>

        {/* Configurable Grading Scale */}
        <section className="bg-white border border-[#E2E7EE] rounded-xl p-6">
          <div className="pb-4 border-b border-[#EDF1F6] flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#0F1F35]">
                Examination Grading Scale
              </h2>
              <p className="text-xs text-[#64706A] mt-0.5">
                Applied automatically when teachers enter marks and publish report cards.
              </p>
            </div>
            {isSuperAdmin && (
              <button
                type="button"
                onClick={addGradeBand}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#0B2A52] bg-[#EEF3F9] border border-[#CBD6E6] rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Band
              </button>
            )}
          </div>
          <div className="mt-4 space-y-2.5">
            {form.gradingScale.map((band, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2.5 items-center">
                <input
                  type="text"
                  disabled={!isSuperAdmin}
                  maxLength={5}
                  value={band.grade}
                  onChange={(e) => updateGradeBand(idx, { grade: e.target.value })}
                  aria-label="Grade label"
                  className="col-span-2 h-9 px-3 text-sm font-bold text-center bg-white border border-[#D7DDD9] rounded-lg disabled:bg-[#F4F6F9]"
                />
                <input
                  type="number"
                  disabled={!isSuperAdmin}
                  min={0}
                  max={100}
                  value={band.minPercent}
                  onChange={(e) =>
                    updateGradeBand(idx, { minPercent: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })
                  }
                  aria-label="Minimum percentage"
                  className="col-span-3 h-9 px-3 text-sm font-mono bg-white border border-[#D7DDD9] rounded-lg disabled:bg-[#F4F6F9]"
                />
                <input
                  type="text"
                  disabled={!isSuperAdmin}
                  maxLength={60}
                  value={band.remark}
                  onChange={(e) => updateGradeBand(idx, { remark: e.target.value })}
                  aria-label="Grade remark"
                  className="col-span-6 h-9 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg disabled:bg-[#F4F6F9]"
                />
                {isSuperAdmin && (
                  <button
                    type="button"
                    disabled={form.gradingScale.length <= 2}
                    onClick={() => removeGradeBand(idx)}
                    aria-label="Remove grade band"
                    className="col-span-1 h-9 flex items-center justify-center text-[#64706A] hover:text-[#DC2626] disabled:opacity-40 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        {isSuperAdmin && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] disabled:opacity-60 rounded-lg cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving…' : 'Save All Settings'}
            </button>
          </div>
        )}
      </form>

      {/* 5-Role User & Staff Access Management */}
      {isSuperAdmin && (
        <section className="bg-white border border-[#E2E7EE] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#EDF1F6] flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#0F1F35]">
                User Roles &amp; Access Control
              </h2>
              <p className="text-xs text-[#64706A] mt-0.5">
                Assign Super Admin, School Administrator, Teacher, Accountant, or Parent access by Google User ID.
              </p>
            </div>
            <button
              type="button"
              onClick={openAddStaff}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add User Role
            </button>
          </div>

          {staff.length === 0 ? (
            <div className="p-8 text-center">
              <UserCheck className="w-6 h-6 text-[#64706A] mx-auto mb-2" />
              <p className="text-sm text-[#44504A]">No additional user profiles registered yet.</p>
              <p className="text-xs text-[#64706A] mt-1">
                When a teacher, accountant, admin, or parent signs in, add their User ID here to grant role access.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E8ECEA] bg-[#F8FAFC] text-xs font-semibold text-[#5B6660]">
                    <th className="py-2.5 px-6">User</th>
                    <th className="py-2.5 px-3">Role</th>
                    <th className="py-2.5 px-3">Linked Record ID</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-6 text-right">Edit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F4F2]">
                  {staff.map((m) => (
                    <tr key={m.id}>
                      <td className="py-3 px-6">
                        <div className="font-medium text-[#0F1F35]">{m.displayName}</div>
                        <div className="text-xs text-[#64706A]">{m.email}</div>
                      </td>
                      <td className="py-3 px-3 text-xs font-medium text-[#0F1F35]">{m.role}</td>
                      <td className="py-3 px-3 text-xs font-mono text-[#64706A]">
                        {m.linkedRecordId || '—'}
                      </td>
                      <td className="py-3 px-3 text-xs font-semibold">
                        <span className={m.active ? 'text-[#0B2A52]' : 'text-[#DC2626]'}>
                          {m.active ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      <td className="py-3 px-6 text-right">
                        <button
                          type="button"
                          onClick={() => openEditStaff(m)}
                          className="text-xs font-semibold text-[#0B2A52] hover:underline cursor-pointer"
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Starter Seed Helper */}
      {isSuperAdmin && !config.seeded && (
        <section className="bg-white border border-[#E2E7EE] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-sm font-bold text-[#0F1F35]">
              Starter Sample Data
            </h3>
            <p className="text-xs text-[#64706A] mt-0.5">
              Load starter records covering KG, Class 4, Class 8, a teacher, a parent, 2 students, an invoice, and an announcement.
            </p>
          </div>
          <button
            type="button"
            onClick={onSeedData}
            disabled={seeding}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0F1F35] bg-[#EEF3F9] hover:bg-[#E1E9F4] border border-[#CBD6E6] disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Database className="w-3.5 h-3.5 text-[#0B2A52]" />
            {seeding ? 'Loading…' : 'Load Starter Data'}
          </button>
        </section>
      )}

      <Modal
        open={staffModalOpen}
        onClose={() => setStaffModalOpen(false)}
        size="sm"
        title={editingStaff ? 'Manage User Role' : 'Add User Role'}
        footer={
          <>
            <button
              type="button"
              onClick={() => setStaffModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-[#44504A] bg-white border border-[#D7DDD9] rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="staff-form"
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] rounded-lg cursor-pointer"
            >
              Save Access
            </button>
          </>
        }
      >
        <form id="staff-form" onSubmit={submitStaff} className="space-y-4">
          <label className="block">
            <span className="text-xs font-semibold text-[#44504A]">Firebase User ID</span>
            <input
              type="text"
              required
              disabled={Boolean(editingStaff)}
              value={staffForm.userId}
              onChange={(e) => setStaffForm({ ...staffForm, userId: e.target.value })}
              className="mt-1.5 w-full h-10 px-3 text-xs font-mono bg-white border border-[#D7DDD9] rounded-lg disabled:bg-[#F4F6F9]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-[#44504A]">Full Name</span>
            <input
              type="text"
              required
              value={staffForm.displayName}
              onChange={(e) => setStaffForm({ ...staffForm, displayName: e.target.value })}
              className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-[#44504A]">Email</span>
            <input
              type="email"
              required
              value={staffForm.email}
              onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
              className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-[#44504A]">Role</span>
            <select
              value={staffForm.role}
              onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value as StaffRole })}
              className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg"
            >
              {ROLE_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-[#44504A]">
              Linked Teacher / Parent Record ID (optional)
            </span>
            <input
              type="text"
              value={staffForm.linkedRecordId}
              onChange={(e) => setStaffForm({ ...staffForm, linkedRecordId: e.target.value })}
              placeholder="e.g. tch_seed_01 or par_seed_01"
              className="mt-1.5 w-full h-10 px-3 text-xs font-mono bg-white border border-[#D7DDD9] rounded-lg"
            />
          </label>
          <label className="flex items-center gap-2 text-xs font-medium text-[#0F1F35]">
            <input
              type="checkbox"
              checked={staffForm.active}
              onChange={(e) => setStaffForm({ ...staffForm, active: e.target.checked })}
              className="rounded border-[#C5CFC9] text-[#0B2A52]"
            />
            Account active (allowed to access school records)
          </label>
        </form>
      </Modal>
    </div>
  );
}
