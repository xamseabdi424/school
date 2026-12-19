import { useMemo, useState } from 'react';
import { MessageSquare, Printer } from 'lucide-react';
import {
  Announcement,
  AttendanceSheet,
  ExamResult,
  Invoice,
  NavSection,
  Payment,
  SchoolClass,
  SchoolConfig,
  Student,
  TeacherRecord,
} from '../../types/school';
import { formatCurrency, formatShortDate } from '../../lib/format';

interface ParentPortalViewProps {
  childrenList: Student[];
  classes: SchoolClass[];
  teachers: TeacherRecord[];
  attendance: AttendanceSheet[];
  results: ExamResult[];
  invoices: Invoice[];
  payments: Payment[];
  announcements: Announcement[];
  config: SchoolConfig;
  onNavigate: (section: NavSection) => void;
}

export function ParentPortalView({
  childrenList,
  classes,
  teachers,
  attendance,
  results,
  invoices,
  payments,
  announcements,
  config,
  onNavigate,
}: ParentPortalViewProps) {
  const [selectedId, setSelectedId] = useState(childrenList[0]?.id || '');
  const activeChild =
    childrenList.find((c) => c.id === selectedId) || childrenList[0] || null;

  const childData = useMemo(() => {
    if (!activeChild) return null;
    const cls = classes.find((c) => c.id === activeChild.classId) || null;
    const teacher = teachers.find((t) => t.id === cls?.teacherId || t.assignedClassIds?.includes(activeChild.classId)) || null;
    const attLogs = attendance
      .filter((a) => a.records[activeChild.id])
      .map((a) => ({ date: a.date, status: a.records[activeChild.id] }))
      .slice(0, 20);
    const present = attLogs.filter((l) => l.status === 'Present' || l.status === 'Late').length;
    const attRate = attLogs.length > 0 ? Math.round((present / attLogs.length) * 100) : null;
    const childResults = results.filter((r) => r.studentId === activeChild.id && r.published);
    const childInvoices = invoices.filter((i) => i.studentId === activeChild.id);
    const childPayments = payments.filter((p) => p.studentId === activeChild.id);
    const balance = childInvoices
      .filter((i) => i.status === 'Unpaid' || i.status === 'Partial')
      .reduce((sum, i) => sum + i.balance, 0);
    return { cls, teacher, attLogs, attRate, childResults, childInvoices, childPayments, balance };
  }, [activeChild, classes, teachers, attendance, results, invoices, payments]);

  if (!activeChild || !childData) {
    return (
      <div className="bg-white border border-[#E2E7EE] rounded-xl p-12 text-center">
        <h2 className="font-display text-lg font-bold text-[#0F1F35]">
          No Linked Children Yet
        </h2>
        <p className="text-sm text-[#5B6660] mt-2 max-w-md mx-auto">
          Please ask the IKHLAAS SCHOOL Administrator to link your children to your parent account in Parents Management.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Child Switcher */}
      <div className="bg-white border border-[#E2E7EE] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {childrenList.map((child) => (
            <button
              key={child.id}
              type="button"
              onClick={() => setSelectedId(child.id)}
              className={`px-4 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                child.id === activeChild.id
                  ? 'bg-[#0B2A52] text-white border-[#0B2A52]'
                  : 'bg-white text-[#37413C] border-[#D8DFDB] hover:bg-[#F5F7F6]'
              }`}
            >
              {child.fullName} · {child.className}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => onNavigate('messages')}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0B2A52] bg-[#EEF3F9] border border-[#CBD6E6] hover:bg-[#E1E9F4] rounded-lg cursor-pointer"
        >
          <MessageSquare className="w-4 h-4" />
          Message Teacher
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E7EE] rounded-xl p-5">
          <div className="text-xs text-[#64706A]">Class &amp; Teacher</div>
          <div className="mt-1.5 font-display text-lg font-bold text-[#0F1F35]">
            {activeChild.className} ({activeChild.section})
          </div>
          <div className="text-xs text-[#5B6660] mt-0.5">
            {childData.teacher?.fullName || childData.cls?.teacherName || 'Assigned Teacher'}
          </div>
        </div>
        <div className="bg-white border border-[#E2E7EE] rounded-xl p-5">
          <div className="text-xs text-[#64706A]">Attendance Rate</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-[#0B2A52] tabular-nums">
            {childData.attRate !== null ? `${childData.attRate}%` : '—'}
          </div>
          <div className="text-xs text-[#5B6660] mt-0.5">
            {childData.attLogs.length} recorded days
          </div>
        </div>
        <div className="bg-white border border-[#E2E7EE] rounded-xl p-5">
          <div className="text-xs text-[#64706A]">Published Exams</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-[#0F1F35] tabular-nums">
            {childData.childResults.length}
          </div>
          <div className="text-xs text-[#5B6660] mt-0.5">Latest report cards ready</div>
        </div>
        <div className="bg-white border border-[#E2E7EE] rounded-xl p-5">
          <div className="text-xs text-[#64706A]">Fee Balance</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-[#D97706] tabular-nums">
            {formatCurrency(childData.balance, activeChild.currency || config.defaultCurrency)}
          </div>
          <div className="text-xs text-[#5B6660] mt-0.5">
            {childData.childPayments.length} receipts on file
          </div>
        </div>
      </div>

      {/* Results & Attendance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white border border-[#E2E7EE] rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-sm font-bold text-[#0F1F35]">
              Examination Results
            </h3>
            {childData.childResults.length > 0 && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B2A52] hover:underline no-print cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Report
              </button>
            )}
          </div>
          {childData.childResults.length === 0 ? (
            <p className="text-xs text-[#6B7670]">No published exam results yet.</p>
          ) : (
            <div className="space-y-3">
              {childData.childResults.map((res) => (
                <div key={res.id} className="p-3.5 rounded-lg bg-[#F8FAF9] border border-[#E6EBE8]">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm text-[#0F1F35]">{res.className}</span>
                    <span className="font-mono text-sm font-bold text-[#0B2A52] tabular-nums">
                      {res.percentage}% · Grade {res.grade}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-[#5B6660] tabular-nums">
                    Total: {res.totalMarks} / {res.maxTotal} · {res.remark}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white border border-[#E2E7EE] rounded-xl p-5">
          <h3 className="font-display text-sm font-bold text-[#0F1F35] mb-4">
            Recent Attendance
          </h3>
          {childData.attLogs.length === 0 ? (
            <p className="text-xs text-[#6B7670]">No attendance recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#F1F4F2]">
              {childData.attLogs.slice(0, 8).map((log) => (
                <div key={log.date} className="py-2 flex items-center justify-between text-xs">
                  <span className="font-mono text-[#37413C] tabular-nums">
                    {formatShortDate(log.date)}
                  </span>
                  <span
                    className={`font-semibold ${
                      log.status === 'Present'
                        ? 'text-[#0B2A52]'
                        : log.status === 'Absent'
                          ? 'text-[#B91C1C]'
                          : 'text-[#D97706]'
                    }`}
                  >
                    {log.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Announcements */}
      <section className="bg-white border border-[#E2E7EE] rounded-xl p-5">
        <h3 className="font-display text-sm font-bold text-[#0F1F35] mb-3">
          School Announcements
        </h3>
        {announcements.length === 0 ? (
          <p className="text-xs text-[#6B7670]">No announcements at this time.</p>
        ) : (
          <div className="space-y-3">
            {announcements.slice(0, 4).map((a) => (
              <div key={a.id} className="pb-3 border-b border-[#F1F4F2] last:border-0 last:pb-0">
                <div className="text-sm font-semibold text-[#0F1F35]">{a.title}</div>
                <p className="text-xs text-[#5B6660] mt-0.5">{a.body}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
