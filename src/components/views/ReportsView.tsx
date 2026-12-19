import { Download, Printer } from 'lucide-react';
import {
  AttendanceSheet,
  ExamResult,
  Expense,
  Invoice,
  ParentRecord,
  Payment,
  SchoolClass,
  Student,
  TeacherRecord,
} from '../../types/school';
import { downloadCsv, todayIso } from '../../lib/format';

interface ReportsViewProps {
  students: Student[];
  parents: ParentRecord[];
  teachers: TeacherRecord[];
  classes: SchoolClass[];
  attendance: AttendanceSheet[];
  examResults: ExamResult[];
  invoices: Invoice[];
  payments: Payment[];
  expenses: Expense[];
}

export function ReportsView(props: ReportsViewProps) {
  const reports = [
    {
      title: 'Student Registry Report',
      count: `${props.students.length} records`,
      desc: 'Full student IDs, classes, sections, guardians, and tuition fees.',
      onExport: () =>
        downloadCsv(
          `ikhlaas_students_${todayIso()}.csv`,
          ['ID', 'Name', 'Gender', 'Class', 'Section', 'Level', 'Guardian', 'Phone', 'Fee', 'Currency', 'Status'],
          props.students.map((s) => [s.studentCode, s.fullName, s.gender, s.className, s.section, s.level, s.guardianName, s.guardianPhone, s.monthlyFee, s.currency, s.status])
        ),
    },
    {
      title: 'Parents & Guardians List',
      count: `${props.parents.length} records`,
      desc: 'Contacts, relationship, linked children count, and portal status.',
      onExport: () =>
        downloadCsv(
          `ikhlaas_parents_${todayIso()}.csv`,
          ['Name', 'Relationship', 'Phone', 'Email', 'Children Count', 'Active'],
          props.parents.map((p) => [p.fullName, p.relationship, p.phone, p.email, p.studentIds.length, p.active ? 'Yes' : 'No'])
        ),
    },
    {
      title: 'Teachers Directory',
      count: `${props.teachers.length} records`,
      desc: 'Teacher IDs, qualifications, subjects, and employment status.',
      onExport: () =>
        downloadCsv(
          `ikhlaas_teachers_${todayIso()}.csv`,
          ['ID', 'Name', 'Phone', 'Email', 'Qualifications', 'Subjects', 'Status'],
          props.teachers.map((t) => [t.teacherCode, t.fullName, t.phone, t.email, t.qualifications, t.subjectNames.join('; '), t.status])
        ),
    },
    {
      title: 'Attendance Summary Report',
      count: `${props.attendance.length} sheets`,
      desc: 'Daily class attendance counts and percentage rates.',
      onExport: () =>
        downloadCsv(
          `ikhlaas_attendance_${todayIso()}.csv`,
          ['Date', 'Class', 'Present', 'Absent', 'Late', 'Excused', 'Total', 'Rate %'],
          props.attendance.map((a) => [a.date, a.className, a.presentCount, a.absentCount, a.lateCount, a.excusedCount, a.totalCount, a.totalCount > 0 ? Math.round(((a.presentCount + a.lateCount) / a.totalCount) * 100) : 0])
        ),
    },
    {
      title: 'Examination Results Report',
      count: `${props.examResults.length} results`,
      desc: 'Student totals, percentages, grades, and publish status.',
      onExport: () =>
        downloadCsv(
          `ikhlaas_exam_results_${todayIso()}.csv`,
          ['Student ID', 'Student', 'Class', 'Total', 'Max', 'Percent %', 'Grade', 'Remark', 'Published'],
          props.examResults.map((r) => [r.studentCode, r.studentName, r.className, r.totalMarks, r.maxTotal, r.percentage, r.grade, r.remark, r.published ? 'Yes' : 'No'])
        ),
    },
    {
      title: 'Fee Collections & Receipts',
      count: `${props.payments.length} receipts`,
      desc: 'Immutable payment ledger across USD & SLSH channels.',
      onExport: () =>
        downloadCsv(
          `ikhlaas_payments_${todayIso()}.csv`,
          ['Receipt #', 'Date', 'Student', 'Class', 'Amount', 'Currency', 'Method', 'Reference', 'Recorded By'],
          props.payments.map((p) => [p.receiptNumber, p.paidDate, p.studentName, p.className, p.amount, p.currency, p.method, p.reference, p.recordedBy])
        ),
    },
    {
      title: 'Outstanding Fee Balances',
      count: `${props.invoices.filter((i) => i.balance > 0).length} open`,
      desc: 'Unpaid and partially paid student invoices for follow-up.',
      onExport: () =>
        downloadCsv(
          `ikhlaas_outstanding_${todayIso()}.csv`,
          ['Invoice #', 'Student', 'Class', 'Month', 'Net', 'Paid', 'Balance', 'Currency', 'Status'],
          props.invoices.filter((i) => i.balance > 0).map((i) => [i.invoiceNumber, i.studentName, i.className, i.billingMonth, i.netAmount, i.amountPaid, i.balance, i.currency, i.status])
        ),
    },
    {
      title: 'Operational Expenses Report',
      count: `${props.expenses.length} vouchers`,
      desc: 'Salaries, rent, utilities, supplies, and maintenance spending.',
      onExport: () =>
        downloadCsv(
          `ikhlaas_expenses_${todayIso()}.csv`,
          ['Voucher #', 'Date', 'Category', 'Title', 'Vendor', 'Amount', 'Currency', 'Method', 'Status'],
          props.expenses.map((e) => [e.voucherNumber, e.expenseDate, e.category, e.title, e.vendor, e.amount, e.currency, e.method, e.status])
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-[#5B6660]">
          Export Excel-compatible CSV files or print formatted institutional PDF reports directly from your browser.
        </p>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] rounded-lg no-print cursor-pointer shrink-0"
        >
          <Printer className="w-3.5 h-3.5" />
          Print / Save PDF
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {reports.map((r) => (
          <div
            key={r.title}
            className="bg-white border border-[#E2E7EE] rounded-xl p-5 flex flex-col justify-between"
          >
            <div>
              <div className="text-xs font-mono font-semibold text-[#0B2A52]">{r.count}</div>
              <h3 className="font-display text-sm font-bold text-[#0F1F35] mt-1">{r.title}</h3>
              <p className="text-xs text-[#5B6660] mt-1.5 leading-relaxed">{r.desc}</p>
            </div>
            <button
              type="button"
              onClick={r.onExport}
              className="mt-4 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0B2A52] bg-[#EEF3F9] hover:bg-[#E1E9F4] border border-[#CBD6E6] rounded-lg cursor-pointer no-print"
            >
              <Download className="w-3.5 h-3.5" />
              Export Excel/CSV
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
