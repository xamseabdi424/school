import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Database } from 'lucide-react';
import {
  AttendanceSheet,
  AuditLog,
  Expense,
  Invoice,
  NavSection,
  ParentRecord,
  Payment,
  SchoolClass,
  SchoolConfig,
  Student,
  TeacherRecord,
} from '../../types/school';
import { AppLanguage, t } from '../../lib/i18n';
import {
  formatCurrency,
  formatShortDate,
  formatTimestampDateTime,
  todayIso,
  toUsdEquivalent,
} from '../../lib/format';

interface DashboardViewProps {
  classes: SchoolClass[];
  students: Student[];
  parents: ParentRecord[];
  teachers: TeacherRecord[];
  attendance: AttendanceSheet[];
  invoices: Invoice[];
  payments: Payment[];
  expenses: Expense[];
  auditLogs: AuditLog[];
  config: SchoolConfig;
  lang: AppLanguage;
  isAdmin: boolean;
  seeding: boolean;
  onSeedData: () => Promise<void>;
  onNavigate: (section: NavSection) => void;
  onQuickEnroll: () => void;
}

export function DashboardView({
  classes,
  students,
  parents,
  teachers,
  attendance,
  invoices,
  payments,
  expenses,
  auditLogs,
  config,
  lang,
  isAdmin,
  seeding,
  onSeedData,
  onNavigate,
  onQuickEnroll,
}: DashboardViewProps) {
  const today = todayIso();

  const stats = useMemo(() => {
    const activeStudents = students.filter((s) => s.status === 'Active');
    const todaySheets = attendance.filter((a) => a.date === today);
    const presentToday = todaySheets.reduce((s, a) => s + a.presentCount, 0);
    const absentToday = todaySheets.reduce((s, a) => s + a.absentCount, 0);
    const lateToday = todaySheets.reduce((s, a) => s + a.lateCount, 0);

    const totalCollectedUsd = payments.reduce(
      (s, p) => s + toUsdEquivalent(p.amount, p.currency || 'USD', config.slshPerUsd),
      0
    );
    const totalExpensesUsd = expenses.reduce(
      (s, e) => s + toUsdEquivalent(e.amount, e.currency || 'USD', config.slshPerUsd),
      0
    );
    const totalOutstandingUsd = invoices
      .filter((i) => i.status === 'Unpaid' || i.status === 'Partial')
      .reduce((s, i) => s + toUsdEquivalent(i.balance, i.currency || 'USD', config.slshPerUsd), 0);

    const monthsMap = new Map<string, { month: string; income: number; expense: number }>();
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthsMap.set(key, {
        month: d.toLocaleDateString('en-US', { month: 'short' }),
        income: 0,
        expense: 0,
      });
    }
    for (const p of payments) {
      const e = monthsMap.get(p.paidDate.slice(0, 7));
      if (e) e.income += toUsdEquivalent(p.amount, p.currency || 'USD', config.slshPerUsd);
    }
    for (const ex of expenses) {
      const e = monthsMap.get(ex.expenseDate.slice(0, 7));
      if (e) e.expense += toUsdEquivalent(ex.amount, ex.currency || 'USD', config.slshPerUsd);
    }

    return {
      activeStudents: activeStudents.length,
      presentToday,
      absentToday,
      lateToday,
      totalCollectedUsd,
      totalExpensesUsd,
      totalOutstandingUsd,
      cashFlow: Array.from(monthsMap.values()),
    };
  }, [students, attendance, payments, expenses, invoices, config.slshPerUsd, today]);

  const showStarterBanner =
    isAdmin && !config.seeded && students.length === 0 && classes.length === 0;

  return (
    <div className="space-y-6">
      {showStarterBanner && (
        <div className="bg-white border border-[#CBD6E6] rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#0F1F35]">
              Initialize IKHLAAS SCHOOL Workspace
            </h2>
            <p className="text-sm text-[#5B6660] mt-1">
              Load starter KG, Class 4, and Class 8 records, teacher, parent, students, invoice, and announcement to explore immediately.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onQuickEnroll}
              className="px-4 py-2 text-xs font-semibold text-[#0F1F35] bg-[#F1F4F2] hover:bg-[#E4EAE6] rounded-lg cursor-pointer"
            >
              Start Manually
            </button>
            <button
              type="button"
              onClick={() => void onSeedData()}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] disabled:opacity-60 rounded-lg cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" />
              {seeding ? 'Loading…' : 'Load Starter Records'}
            </button>
          </div>
        </div>
      )}

      {/* Top Row: People & Structure */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E7EE] rounded-xl p-5">
          <div className="text-xs font-medium text-[#64706A]">{t(lang, 'totalStudents')}</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-[#0F1F35] tabular-nums">
            {stats.activeStudents}
          </div>
        </div>
        <div className="bg-white border border-[#E2E7EE] rounded-xl p-5">
          <div className="text-xs font-medium text-[#64706A]">{t(lang, 'totalTeachers')}</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-[#0F1F35] tabular-nums">
            {teachers.length}
          </div>
        </div>
        <div className="bg-white border border-[#E2E7EE] rounded-xl p-5">
          <div className="text-xs font-medium text-[#64706A]">{t(lang, 'totalParents')}</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-[#0F1F35] tabular-nums">
            {parents.length}
          </div>
        </div>
        <div className="bg-white border border-[#E2E7EE] rounded-xl p-5">
          <div className="text-xs font-medium text-[#64706A]">{t(lang, 'totalClasses')}</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-[#0F1F35] tabular-nums">
            {classes.length}
          </div>
        </div>
      </div>

      {/* Attendance & Financial KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        <div className="bg-white border border-[#E2E7EE] rounded-xl p-4">
          <div className="text-[11px] font-medium text-[#64706A]">{t(lang, 'presentToday')}</div>
          <div className="mt-1 font-mono text-xl font-bold text-[#0B2A52] tabular-nums">
            {stats.presentToday}
          </div>
        </div>
        <div className="bg-white border border-[#E2E7EE] rounded-xl p-4">
          <div className="text-[11px] font-medium text-[#64706A]">{t(lang, 'absentToday')}</div>
          <div className="mt-1 font-mono text-xl font-bold text-[#B91C1C] tabular-nums">
            {stats.absentToday}
          </div>
        </div>
        <div className="bg-white border border-[#E2E7EE] rounded-xl p-4">
          <div className="text-[11px] font-medium text-[#64706A]">{t(lang, 'lateToday')}</div>
          <div className="mt-1 font-mono text-xl font-bold text-[#D97706] tabular-nums">
            {stats.lateToday}
          </div>
        </div>
        <div className="bg-white border border-[#E2E7EE] rounded-xl p-4">
          <div className="text-[11px] font-medium text-[#64706A]">{t(lang, 'feeCollections')}</div>
          <div className="mt-1 font-mono text-lg font-bold text-[#0B2A52] tabular-nums">
            {formatCurrency(stats.totalCollectedUsd, 'USD')}
          </div>
        </div>
        <div className="bg-white border border-[#E2E7EE] rounded-xl p-4">
          <div className="text-[11px] font-medium text-[#64706A]">{t(lang, 'outstandingFees')}</div>
          <div className="mt-1 font-mono text-lg font-bold text-[#D97706] tabular-nums">
            {formatCurrency(stats.totalOutstandingUsd, 'USD')}
          </div>
        </div>
        <div className="bg-white border border-[#E2E7EE] rounded-xl p-4">
          <div className="text-[11px] font-medium text-[#64706A]">{t(lang, 'monthlyExpenses')}</div>
          <div className="mt-1 font-mono text-lg font-bold text-[#B91C1C] tabular-nums">
            {formatCurrency(stats.totalExpensesUsd, 'USD')}
          </div>
        </div>
      </div>

      {/* Chart + Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section className="lg:col-span-8 bg-white border border-[#E2E7EE] rounded-xl p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-display text-base font-bold text-[#0F1F35]">
                Collections vs. Expenses (USD equiv.)
              </h2>
              <p className="text-xs text-[#64706A]">6-month cash flow trend</p>
            </div>
          </div>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.cashFlow} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECF0ED" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: '#5B6660', fontSize: 12 }} axisLine={{ stroke: '#E2E7EE' }} tickLine={false} />
                <YAxis tick={{ fill: '#5B6660', fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${v}`} />
                <Tooltip
                  formatter={(value) =>
                    formatCurrency(Number(Array.isArray(value) ? value[0] : value ?? 0), 'USD')
                  }
                />
                <Bar dataKey="income" name="Collections" fill="#0B2A52" radius={[4, 4, 0, 0]} maxBarSize={32} />
                <Bar dataKey="expense" name="Expenses" fill="#F38B21" radius={[4, 4, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-4 bg-white border border-[#E2E7EE] rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-sm font-bold text-[#0F1F35]">
              {t(lang, 'recentActivities')}
            </h2>
            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigate('audit')}
                className="text-xs font-semibold text-[#0B2A52] hover:underline cursor-pointer"
              >
                All Logs
              </button>
            )}
          </div>
          {auditLogs.length === 0 ? (
            <div className="text-xs text-[#6B7670] py-6">
              Activity logs will appear as staff register students, take attendance, and collect payments.
            </div>
          ) : (
            <div className="divide-y divide-[#F1F4F2] flex-1">
              {auditLogs.slice(0, 6).map((log) => (
                <div key={log.id} className="py-2.5 text-xs">
                  <div className="font-semibold text-[#0F1F35]">{log.action}</div>
                  <div className="text-[#64706A] truncate">{log.details}</div>
                  <div className="text-[11px] text-[#7A8680] mt-0.5">
                    {log.actorName} · {formatTimestampDateTime(log.createdAt)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recent Payments & Registrations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white border border-[#E2E7EE] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#EDF1F6] flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-[#0F1F35]">
              {t(lang, 'recentPayments')}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('finance')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B2A52] hover:underline cursor-pointer"
            >
              Finance <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {payments.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#6B7670]">No payments recorded yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <tbody className="divide-y divide-[#F1F4F2]">
                  {payments.slice(0, 5).map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 px-6">
                        <div className="font-semibold text-[#0F1F35]">{p.studentName}</div>
                        <div className="text-[#6B7670]">{p.receiptNumber} · {p.method}</div>
                      </td>
                      <td className="py-3 px-3 text-[#5B6660] tabular-nums">{formatShortDate(p.paidDate)}</td>
                      <td className="py-3 px-6 text-right font-mono font-semibold text-[#0B2A52] tabular-nums">
                        {formatCurrency(p.amount, p.currency || 'USD')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="bg-white border border-[#E2E7EE] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#EDF1F6] flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-[#0F1F35]">
              {t(lang, 'recentRegistrations')}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('students')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B2A52] hover:underline cursor-pointer"
            >
              Students <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {students.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#6B7670]">No students enrolled yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <tbody className="divide-y divide-[#F1F4F2]">
                  {students.slice(0, 5).map((s) => (
                    <tr key={s.id}>
                      <td className="py-3 px-6">
                        <div className="font-semibold text-[#0F1F35]">{s.fullName}</div>
                        <div className="text-[#6B7670] font-mono">{s.studentCode}</div>
                      </td>
                      <td className="py-3 px-3 text-[#44504A]">{s.className} ({s.section})</td>
                      <td className="py-3 px-6 text-right text-[#5B6660] tabular-nums">
                        {formatShortDate(s.enrollmentDate)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
