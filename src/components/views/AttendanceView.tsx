import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CheckCheck, Download, Save } from 'lucide-react';
import {
  AttendanceSheet,
  AttendanceStatus,
  DivisionOrAll,
  ParentRecord,
  SchoolClass,
  SchoolConfig,
  Student,
} from '../../types/school';
import { logAudit, saveAttendanceSheet } from '../../lib/schoolService';
import { downloadCsv, formatShortDate, todayIso } from '../../lib/format';

interface AttendanceViewProps {
  classes: SchoolClass[];
  students: Student[];
  parents: ParentRecord[];
  attendance: AttendanceSheet[];
  config: SchoolConfig;
  markedBy: string;
  actorRole: string;
  canEdit: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const STATUS_OPTIONS: AttendanceStatus[] = ['Present', 'Absent', 'Late', 'Excused'];

const STATUS_STYLES: Record<AttendanceStatus, string> = {
  Present: 'bg-[#0B2A52] text-white border-[#0B2A52]',
  Absent: 'bg-[#DC2626] text-white border-[#DC2626]',
  Late: 'bg-[#F38B21] text-white border-[#F38B21]',
  Excused: 'bg-[#475569] text-white border-[#475569]',
};

type ReportPeriod = 'daily' | 'weekly' | 'monthly';

function getWeekKey(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const day = dt.getDay();
  const diff = dt.getDate() - day + (day === 0 ? -6 : 1);
  const start = new Date(dt.setDate(diff));
  const wy = start.getFullYear();
  const wm = String(start.getMonth() + 1).padStart(2, '0');
  const wd = String(start.getDate()).padStart(2, '0');
  return `${wy}-${wm}-${wd}`;
}

export function AttendanceView({
  classes,
  students,
  parents,
  attendance,
  config,
  markedBy,
  actorRole,
  canEdit,
  onRefresh,
  onNotify,
}: AttendanceViewProps) {
  const [tab, setTab] = useState<'rollcall' | 'history'>('rollcall');
  const [selectedClassId, setSelectedClassId] = useState<string>(classes[0]?.id || '');
  const [selectedDate, setSelectedDate] = useState<string>(todayIso());
  const [records, setRecords] = useState<Record<string, AttendanceStatus>>({});
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const [historyLevel, setHistoryLevel] = useState<DivisionOrAll>('All');
  const [reportPeriod, setReportPeriod] = useState<ReportPeriod>('daily');

  useEffect(() => {
    if (!selectedClassId && classes.length > 0) {
      setSelectedClassId(classes[0].id);
    }
  }, [classes, selectedClassId]);

  const selectedClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) || null,
    [classes, selectedClassId]
  );

  const classStudents = useMemo(
    () =>
      students
        .filter((s) => s.classId === selectedClassId && s.status === 'Active')
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [students, selectedClassId]
  );

  const existingSheet = useMemo(
    () =>
      attendance.find(
        (sheet) => sheet.classId === selectedClassId && sheet.date === selectedDate
      ) || null,
    [attendance, selectedClassId, selectedDate]
  );

  useEffect(() => {
    const next: Record<string, AttendanceStatus> = {};
    for (const s of classStudents) {
      next[s.id] = existingSheet?.records?.[s.id] || 'Present';
    }
    setRecords(next);
    setNotes(existingSheet?.notes || '');
  }, [classStudents, existingSheet, selectedClassId, selectedDate]);

  const counts = useMemo(() => {
    let present = 0;
    let absent = 0;
    let late = 0;
    let excused = 0;
    for (const s of classStudents) {
      const st = records[s.id] || 'Present';
      if (st === 'Present') present += 1;
      else if (st === 'Absent') absent += 1;
      else if (st === 'Late') late += 1;
      else if (st === 'Excused') excused += 1;
    }
    const total = classStudents.length;
    const rate = total > 0 ? Math.round(((present + late) / total) * 100) : 0;
    return { present, absent, late, excused, total, rate };
  }, [classStudents, records]);

  const setStudentMark = (studentId: string, status: AttendanceStatus) => {
    if (!canEdit) return;
    setRecords((prev) => ({ ...prev, [studentId]: status }));
  };

  const markAllPresent = () => {
    if (!canEdit) return;
    const next: Record<string, AttendanceStatus> = {};
    for (const s of classStudents) {
      next[s.id] = 'Present';
    }
    setRecords(next);
  };

  const handleSave = async () => {
    if (!canEdit) return;
    if (!selectedClass) {
      onNotify('Please select a class first.', 'error');
      return;
    }
    if (classStudents.length === 0) {
      onNotify('No active students in this class to mark attendance.', 'error');
      return;
    }

    setSaving(true);
    try {
      const alertsSent = await saveAttendanceSheet({
        classId: selectedClass.id,
        className: selectedClass.name,
        level: selectedClass.level,
        date: selectedDate,
        records,
        notes,
        markedBy,
        exists: Boolean(existingSheet),
        students: classStudents,
        parents,
        config,
      });
      await logAudit(
        existingSheet ? 'Updated Attendance' : 'Recorded Attendance',
        'Attendance',
        `${selectedClass.name} (${selectedDate}): P:${counts.present} A:${counts.absent} L:${counts.late} E:${counts.excused}`,
        markedBy,
        actorRole
      );
      await onRefresh();
      onNotify(
        alertsSent > 0
          ? `Attendance saved. ${alertsSent} parent/staff alert(s) generated.`
          : `Attendance saved for ${selectedClass.name} on ${formatShortDate(selectedDate)}.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save attendance.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const filteredHistory = useMemo(
    () =>
      historyLevel === 'All'
        ? attendance
        : attendance.filter((a) => a.level === historyLevel),
    [attendance, historyLevel]
  );

  const chartData = useMemo(() => {
    const grouped = new Map<
      string,
      { key: string; label: string; present: number; absent: number; late: number }
    >();
    for (const sheet of filteredHistory) {
      let key = sheet.date;
      let label = formatShortDate(sheet.date).replace(/, \d{4}$/, '');
      if (reportPeriod === 'weekly') {
        key = getWeekKey(sheet.date);
        label = `Wk ${key.slice(5)}`;
      } else if (reportPeriod === 'monthly') {
        key = sheet.date.slice(0, 7);
        const [y, m] = key.split('-').map(Number);
        label = new Date(y, (m || 1) - 1, 1).toLocaleDateString('en-US', {
          month: 'short',
          year: '2-digit',
        });
      }
      const existing = grouped.get(key) || {
        key,
        label,
        present: 0,
        absent: 0,
        late: 0,
      };
      existing.present += sheet.presentCount;
      existing.absent += sheet.absentCount;
      existing.late += sheet.lateCount;
      grouped.set(key, existing);
    }
    return Array.from(grouped.values())
      .sort((a, b) => a.key.localeCompare(b.key))
      .slice(-14);
  }, [filteredHistory, reportPeriod]);

  const exportHistory = () => {
    downloadCsv(
      `ikhlaas_attendance_${todayIso()}.csv`,
      ['Date', 'Level', 'Class', 'Present', 'Absent', 'Late', 'Excused', 'Total', 'Rate %', 'Marked By', 'Notes'],
      filteredHistory.map((a) => [
        a.date,
        a.level,
        a.className,
        a.presentCount,
        a.absentCount,
        a.lateCount,
        a.excusedCount,
        a.totalCount,
        a.totalCount > 0 ? Math.round(((a.presentCount + a.lateCount) / a.totalCount) * 100) : 0,
        a.markedBy,
        a.notes,
      ])
    );
  };

  return (
    <div className="space-y-5">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-[#EEF2F6] rounded-lg">
          <button
            type="button"
            onClick={() => setTab('rollcall')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'rollcall'
                ? 'bg-white text-[#0F1F35] shadow-xs'
                : 'text-[#5B6660] hover:text-[#0F1F35]'
            }`}
          >
            Daily Roll Call
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'history'
                ? 'bg-white text-[#0F1F35] shadow-xs'
                : 'text-[#5B6660] hover:text-[#0F1F35]'
            }`}
          >
            History &amp; Reports
          </button>
        </div>

        {tab === 'history' && (
          <button
            type="button"
            onClick={exportHistory}
            disabled={filteredHistory.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F1F35] bg-white border border-[#DCE2DE] hover:bg-[#F5F7F6] disabled:opacity-50 rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Register CSV
          </button>
        )}
      </div>

      {tab === 'rollcall' ? (
        <>
          <div className="bg-white border border-[#E2E7EE] rounded-xl p-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="flex flex-wrap items-end gap-4">
              <label className="block min-w-[200px]">
                <span className="text-xs font-semibold text-[#44504A]">Classroom</span>
                <select
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg focus:outline-none focus:border-[#0B2A52]"
                >
                  {classes.length === 0 && <option value="">No classes available</option>}
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.level})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-[#44504A]">Date</span>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="mt-1.5 h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg focus:outline-none focus:border-[#0B2A52]"
                />
              </label>

              {canEdit && (
                <button
                  type="button"
                  onClick={markAllPresent}
                  disabled={classStudents.length === 0}
                  className="h-10 inline-flex items-center gap-1.5 px-3.5 text-xs font-semibold text-[#0F1F35] bg-[#EEF3F9] hover:bg-[#E1E9F4] border border-[#CBD6E6] disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <CheckCheck className="w-4 h-4 text-[#0B2A52]" />
                  Mark All Present
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
              <span className="text-[#0B2A52] font-semibold">Present: {counts.present}</span>
              <span className="text-[#DC2626] font-semibold">Absent: {counts.absent}</span>
              <span className="text-[#F38B21] font-semibold">Late: {counts.late}</span>
              <span className="text-[#475569] font-semibold">Excused: {counts.excused}</span>
              <span className="font-mono font-semibold text-[#0F1F35]">({counts.rate}%)</span>
            </div>
          </div>

          <div className="bg-white border border-[#E2E7EE] rounded-xl overflow-hidden">
            <div className="px-6 py-3.5 border-b border-[#EDF1F6] flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-[#5B6660]">
                {existingSheet
                  ? `Saved sheet for ${selectedClass?.name || ''} · Last updated by ${existingSheet.markedBy}`
                  : `New roll call draft for ${selectedClass?.name || 'selected class'} · ${formatShortDate(selectedDate)}`}
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving || classStudents.length === 0}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'Saving…' : existingSheet ? 'Update Roll Call' : 'Save Roll Call'}
                </button>
              )}
            </div>

            {classStudents.length === 0 ? (
              <div className="p-12 text-center">
                <h3 className="font-display text-base font-bold text-[#0F1F35]">
                  No active students in this class
                </h3>
                <p className="text-sm text-[#5B6660] mt-1">
                  Select another classroom or enroll students into {selectedClass?.name || 'a class'} first.
                </p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#E8ECEA] bg-[#F8FAFC] text-xs font-semibold text-[#5B6660]">
                        <th className="py-3 px-6 w-12">#</th>
                        <th className="py-3 px-3">Student</th>
                        <th className="py-3 px-3">Guardian Phone</th>
                        <th className="py-3 px-6 text-right">Attendance Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F4F2]">
                      {classStudents.map((student, idx) => {
                        const current = records[student.id] || 'Present';
                        return (
                          <tr key={student.id} className="hover:bg-[#FAFBF9]">
                            <td className="py-3 px-6 font-mono text-xs text-[#64706A] tabular-nums">
                              {String(idx + 1).padStart(2, '0')}
                            </td>
                            <td className="py-3 px-3">
                              <div className="font-semibold text-[#0F1F35]">{student.fullName}</div>
                              <div className="text-xs font-mono text-[#64706A]">
                                {student.studentCode}
                              </div>
                            </td>
                            <td className="py-3 px-3 font-mono text-xs text-[#5B6660] tabular-nums whitespace-nowrap">
                              {student.guardianPhone}
                            </td>
                            <td className="py-3 px-6 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                {STATUS_OPTIONS.map((status) => {
                                  const active = current === status;
                                  return (
                                    <button
                                      key={status}
                                      type="button"
                                      disabled={!canEdit}
                                      onClick={() => setStudentMark(student.id, status)}
                                      className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors ${
                                        canEdit ? 'cursor-pointer' : 'cursor-default opacity-80'
                                      } ${
                                        active
                                          ? STATUS_STYLES[status]
                                          : 'bg-white text-[#44504A] border-[#DCE2DE] hover:bg-[#F3F6F4]'
                                      }`}
                                    >
                                      {status}
                                    </button>
                                  );
                                })}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="px-6 py-4 bg-[#F8FAFC] border-t border-[#EDF1F6]">
                  <label className="block max-w-2xl">
                    <span className="text-xs font-semibold text-[#44504A]">Daily Notes (optional)</span>
                    <input
                      type="text"
                      maxLength={300}
                      disabled={!canEdit}
                      placeholder="e.g. Assembly held in morning, 2 students excused for clinic visit"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="mt-1.5 w-full h-9 px-3 text-xs bg-white border border-[#D7DDD9] rounded-lg focus:outline-none focus:border-[#0B2A52] disabled:bg-[#F4F6F9]"
                    />
                  </label>
                </div>
              </>
            )}
          </div>
        </>
      ) : (
        <div className="space-y-5">
          {/* History Filters: Level + Period */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#EEF2F6] rounded-lg w-fit">
              {(['All', 'KG', 'Primary'] as DivisionOrAll[]).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setHistoryLevel(lvl)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    historyLevel === lvl
                      ? 'bg-white text-[#0F1F35] shadow-xs'
                      : 'text-[#5B6660] hover:text-[#0F1F35]'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#EEF2F6] rounded-lg w-fit">
              {(['daily', 'weekly', 'monthly'] as ReportPeriod[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setReportPeriod(p)}
                  className={`px-3 py-1.5 text-xs font-semibold capitalize rounded-md transition-colors cursor-pointer ${
                    reportPeriod === p
                      ? 'bg-white text-[#0B2A52] shadow-xs'
                      : 'text-[#5B6660] hover:text-[#0F1F35]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {chartData.length > 0 && (
            <section className="bg-white border border-[#E2E7EE] rounded-xl p-6">
              <h3 className="font-display text-sm font-bold text-[#0F1F35] capitalize">
                {reportPeriod} Attendance Trend
              </h3>
              <p className="text-xs text-[#64706A] mt-0.5 mb-4">
                Present, late, and absent totals grouped by {reportPeriod} period
              </p>
              <div className="h-[230px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E9EDE9" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: '#5B6660', fontSize: 11 }} axisLine={{ stroke: '#E2E7EE' }} tickLine={false} />
                    <YAxis tick={{ fill: '#5B6660', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '8px',
                        border: '1px solid #DCE2DE',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="present" name="Present" stackId="a" fill="#0B2A52" maxBarSize={32} />
                    <Bar dataKey="late" name="Late" stackId="a" fill="#F38B21" maxBarSize={32} />
                    <Bar dataKey="absent" name="Absent" stackId="a" fill="#DC2626" radius={[4, 4, 0, 0]} maxBarSize={32} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          <div className="bg-white border border-[#E2E7EE] rounded-xl overflow-hidden">
            {filteredHistory.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-sm text-[#5B6660]">No attendance sheets recorded yet.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E8ECEA] bg-[#F8FAFC] text-xs font-semibold text-[#5B6660]">
                      <th className="py-3 px-6">Date</th>
                      <th className="py-3 px-3">Class</th>
                      <th className="py-3 px-3 text-right">Present</th>
                      <th className="py-3 px-3 text-right">Late</th>
                      <th className="py-3 px-3 text-right">Absent</th>
                      <th className="py-3 px-3 text-right">Excused</th>
                      <th className="py-3 px-3 text-right">Rate</th>
                      <th className="py-3 px-6 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F4F2]">
                    {filteredHistory.map((sheet) => {
                      const rate =
                        sheet.totalCount > 0
                          ? Math.round(((sheet.presentCount + sheet.lateCount) / sheet.totalCount) * 100)
                          : 0;
                      return (
                        <tr key={sheet.id} className="hover:bg-[#FAFBF9]">
                          <td className="py-3 px-6 text-xs font-mono text-[#0F1F35] whitespace-nowrap tabular-nums">
                            {formatShortDate(sheet.date)}
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-medium text-[#0F1F35]">{sheet.className}</div>
                            <div className="text-xs text-[#64706A]">{sheet.level}</div>
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-xs text-[#0B2A52] tabular-nums">
                            {sheet.presentCount}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-xs text-[#F38B21] tabular-nums">
                            {sheet.lateCount}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-xs text-[#DC2626] tabular-nums">
                            {sheet.absentCount}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-xs text-[#475569] tabular-nums">
                            {sheet.excusedCount}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-xs font-semibold text-[#0F1F35] tabular-nums">
                            {rate}%
                          </td>
                          <td className="py-3 px-6 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedClassId(sheet.classId);
                                setSelectedDate(sheet.date);
                                setTab('rollcall');
                              }}
                              className="text-xs font-semibold text-[#0B2A52] hover:underline cursor-pointer"
                            >
                              Open Sheet
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
