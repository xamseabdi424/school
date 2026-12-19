import { FormEvent, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Banknote,
  Download,
  FilePlus2,
  Layers,
  Pencil,
  Plus,
  Printer,
  Search,
} from 'lucide-react';
import {
  CurrencyCode,
  DivisionOrAll,
  EXPENSE_CATEGORIES,
  EXPENSE_METHODS,
  Expense,
  ExpenseCategory,
  ExpenseMethod,
  ExpenseStatus,
  FEE_TYPES,
  FeeType,
  Invoice,
  InvoiceStatus,
  PAYMENT_METHODS,
  Payment,
  PaymentMethod,
  SCHOOL_LOGO_URL,
  SchoolConfig,
  Student,
} from '../../types/school';
import {
  createInvoice,
  generateBulkTuitionInvoices,
  logAudit,
  recordAtomicPayment,
  saveExpense,
  waiveInvoice,
} from '../../lib/schoolService';
import {
  currentYearMonth,
  downloadCsv,
  formatCurrency,
  formatMonthLabel,
  formatShortDate,
  todayIso,
  toUsdEquivalent,
} from '../../lib/format';
import { Modal } from '../Modal';

const CREST_EMBLEM = SCHOOL_LOGO_URL;

type FinanceTab = 'overview' | 'invoices' | 'payments' | 'expenses';

interface FinanceViewProps {
  students: Student[];
  invoices: Invoice[];
  payments: Payment[];
  expenses: Expense[];
  config: SchoolConfig;
  canManage: boolean;
  isAdmin: boolean;
  recordedBy: string;
  actorRole: string;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function FinanceView({
  students,
  invoices,
  payments,
  expenses,
  config,
  canManage,
  isAdmin,
  recordedBy,
  actorRole,
  onRefresh,
  onNotify,
}: FinanceViewProps) {
  const [tab, setTab] = useState<FinanceTab>('overview');
  const [search, setSearch] = useState('');
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<'All' | InvoiceStatus>('All');
  const [expenseCategoryFilter, setExpenseCategoryFilter] = useState<'All' | ExpenseCategory>('All');
  const [methodFilter, setMethodFilter] = useState<'All' | PaymentMethod>('All');

  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [paymentModalInvoice, setPaymentModalInvoice] = useState<Invoice | null>(null);
  const [receiptPayment, setReceiptPayment] = useState<Payment | null>(null);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [busy, setBusy] = useState(false);

  const [invForm, setInvForm] = useState({
    studentId: '',
    billingMonth: currentYearMonth(),
    feeType: 'Tuition' as FeeType,
    description: '',
    currency: config.defaultCurrency as CurrencyCode,
    amountDue: '30',
    discount: '0',
    dueDate: todayIso(),
  });

  const [bulkForm, setBulkForm] = useState({
    billingMonth: currentYearMonth(),
    dueDate: todayIso(),
  });

  const [payForm, setPayForm] = useState({
    amount: '',
    method: 'ZAAD' as PaymentMethod,
    reference: '',
    description: '',
    paidDate: todayIso(),
  });

  const [expForm, setExpForm] = useState({
    category: 'Salaries' as ExpenseCategory,
    title: '',
    vendor: '',
    level: 'All' as DivisionOrAll,
    currency: config.defaultCurrency as CurrencyCode,
    amount: '',
    method: 'Bank Transfer' as ExpenseMethod,
    expenseDate: todayIso(),
    status: 'Paid' as ExpenseStatus,
    notes: '',
  });

  const rate = config.slshPerUsd > 0 ? config.slshPerUsd : 8500;

  const summary = useMemo(() => {
    const totalBilledUsd = invoices
      .filter((i) => i.status !== 'Waived')
      .reduce((sum, i) => sum + toUsdEquivalent(i.netAmount, i.currency, rate), 0);
    const totalCollectedUsd = payments.reduce(
      (sum, p) => sum + toUsdEquivalent(p.amount, p.currency, rate),
      0
    );
    const totalOutstandingUsd = invoices
      .filter((i) => i.status === 'Unpaid' || i.status === 'Partial')
      .reduce((sum, i) => sum + toUsdEquivalent(i.balance, i.currency, rate), 0);
    const totalExpensesUsd = expenses.reduce(
      (sum, e) => sum + toUsdEquivalent(e.amount, e.currency, rate),
      0
    );
    const netProfitUsd = totalCollectedUsd - totalExpensesUsd;
    const collectionRate =
      totalBilledUsd > 0 ? Math.round((totalCollectedUsd / totalBilledUsd) * 100) : 0;

    const months = new Map<string, { month: string; revenue: number; expenses: number }>();
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      months.set(key, {
        month: d.toLocaleDateString('en-US', { month: 'short' }),
        revenue: 0,
        expenses: 0,
      });
    }
    for (const p of payments) {
      const m = months.get(p.paidDate.slice(0, 7));
      if (m) m.revenue += toUsdEquivalent(p.amount, p.currency, rate);
    }
    for (const e of expenses) {
      const m = months.get(e.expenseDate.slice(0, 7));
      if (m) m.expenses += toUsdEquivalent(e.amount, e.currency, rate);
    }

    const methodTotals = new Map<string, number>();
    for (const p of payments) {
      const val = toUsdEquivalent(p.amount, p.currency, rate);
      methodTotals.set(p.method, (methodTotals.get(p.method) || 0) + val);
    }

    const categoryTotals = new Map<string, number>();
    for (const e of expenses) {
      const val = toUsdEquivalent(e.amount, e.currency, rate);
      categoryTotals.set(e.category, (categoryTotals.get(e.category) || 0) + val);
    }

    return {
      totalBilledUsd,
      totalCollectedUsd,
      totalOutstandingUsd,
      totalExpensesUsd,
      netProfitUsd,
      collectionRate,
      monthlyData: Array.from(months.values()).map((row) => ({
        ...row,
        revenue: Math.round(row.revenue * 100) / 100,
        expenses: Math.round(row.expenses * 100) / 100,
      })),
      methodList: Array.from(methodTotals.entries())
        .map(([method, total]) => ({
          method,
          total,
          pct: totalCollectedUsd > 0 ? Math.round((total / totalCollectedUsd) * 100) : 0,
        }))
        .sort((a, b) => b.total - a.total),
      categoryList: Array.from(categoryTotals.entries())
        .map(([category, total]) => ({
          category,
          total,
          pct: totalExpensesUsd > 0 ? Math.round((total / totalExpensesUsd) * 100) : 0,
        }))
        .sort((a, b) => b.total - a.total),
    };
  }, [invoices, payments, expenses, rate]);

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (invoiceStatusFilter !== 'All' && inv.status !== invoiceStatusFilter) return false;
      if (!q) return true;
      return (
        inv.studentName.toLowerCase().includes(q) ||
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.studentCode.toLowerCase().includes(q) ||
        inv.className.toLowerCase().includes(q)
      );
    });
  }, [invoices, invoiceStatusFilter, search]);

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((p) => {
      if (methodFilter !== 'All' && p.method !== methodFilter) return false;
      if (!q) return true;
      return (
        p.studentName.toLowerCase().includes(q) ||
        p.receiptNumber.toLowerCase().includes(q) ||
        p.reference.toLowerCase().includes(q) ||
        p.className.toLowerCase().includes(q)
      );
    });
  }, [payments, methodFilter, search]);

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter((e) => {
      if (expenseCategoryFilter !== 'All' && e.category !== expenseCategoryFilter) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.vendor.toLowerCase().includes(q) ||
        e.voucherNumber.toLowerCase().includes(q)
      );
    });
  }, [expenses, expenseCategoryFilter, search]);

  const openNewInvoice = () => {
    const first = students.find((s) => s.status === 'Active') || students[0];
    if (!first) {
      onNotify('Enroll a student before creating an invoice.', 'error');
      return;
    }
    setInvForm({
      studentId: first.id,
      billingMonth: currentYearMonth(),
      feeType: 'Tuition',
      description: `Monthly tuition for ${currentYearMonth()}`,
      currency: first.currency || config.defaultCurrency,
      amountDue: String(first.monthlyFee),
      discount: String(first.discountAmount),
      dueDate: todayIso(),
    });
    setInvoiceModalOpen(true);
  };

  const handleInvoiceStudentChange = (studentId: string) => {
    const s = students.find((st) => st.id === studentId);
    setInvForm((prev) => ({
      ...prev,
      studentId,
      currency: s?.currency || prev.currency,
      amountDue: s && prev.feeType === 'Tuition' ? String(s.monthlyFee) : prev.amountDue,
      discount: s && prev.feeType === 'Tuition' ? String(s.discountAmount) : prev.discount,
    }));
  };

  const submitInvoice = async (e: FormEvent) => {
    e.preventDefault();
    const student = students.find((s) => s.id === invForm.studentId);
    if (!student) {
      onNotify('Please select a valid student.', 'error');
      return;
    }
    setBusy(true);
    try {
      await createInvoice({
        student,
        billingMonth: invForm.billingMonth,
        feeType: invForm.feeType,
        description: invForm.description || `${invForm.feeType} fee`,
        currency: invForm.currency,
        amountDue: Number(invForm.amountDue) || 0,
        discount: Number(invForm.discount) || 0,
        dueDate: invForm.dueDate,
      });
      await logAudit(
        'Issued Invoice',
        'Finance',
        `${student.fullName} — ${invForm.feeType} (${formatCurrency(Number(invForm.amountDue) || 0, invForm.currency)})`,
        recordedBy,
        actorRole
      );
      await onRefresh();
      setInvoiceModalOpen(false);
      onNotify(`Invoice issued for ${student.fullName}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to issue invoice.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const submitBulkInvoices = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const count = await generateBulkTuitionInvoices({
        students,
        existingInvoices: invoices,
        billingMonth: bulkForm.billingMonth,
        dueDate: bulkForm.dueDate,
      });
      if (count > 0) {
        await logAudit(
          'Bulk Billing Run',
          'Finance',
          `Generated ${count} tuition invoices for ${bulkForm.billingMonth}`,
          recordedBy,
          actorRole
        );
      }
      await onRefresh();
      setBulkModalOpen(false);
      onNotify(
        count > 0
          ? `Generated ${count} tuition invoice(s) for ${formatMonthLabel(bulkForm.billingMonth)}.`
          : `All active students already have tuition invoices for ${formatMonthLabel(bulkForm.billingMonth)}.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Bulk billing failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const openCollectPayment = (inv: Invoice) => {
    setPaymentModalInvoice(inv);
    setPayForm({
      amount: String(inv.balance),
      method: 'ZAAD',
      reference: '',
      description: inv.description || `${inv.feeType} (${inv.billingMonth})`,
      paidDate: todayIso(),
    });
  };

  const submitPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!paymentModalInvoice) return;
    setBusy(true);
    try {
      const amount = Number(payForm.amount) || 0;
      const receiptNumber = await recordAtomicPayment({
        invoice: paymentModalInvoice,
        amount,
        method: payForm.method,
        reference: payForm.reference,
        description: payForm.description,
        paidDate: payForm.paidDate,
        recordedBy,
      });
      await logAudit(
        'Recorded Payment',
        'Finance',
        `${receiptNumber}: ${paymentModalInvoice.studentName} paid ${formatCurrency(amount, paymentModalInvoice.currency)} via ${payForm.method}`,
        recordedBy,
        actorRole
      );
      await onRefresh();
      setPaymentModalInvoice(null);
      onNotify(
        `Payment recorded (${receiptNumber}) — ${formatCurrency(amount, paymentModalInvoice.currency)}.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not record payment.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleWaive = async (inv: Invoice) => {
    try {
      await waiveInvoice(inv.id);
      await logAudit(
        'Waived Invoice',
        'Finance',
        `Waived ${inv.invoiceNumber} (${inv.studentName})`,
        recordedBy,
        actorRole
      );
      await onRefresh();
      onNotify(`${inv.invoiceNumber} waived.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to waive invoice.', 'error');
    }
  };

  const openNewExpense = () => {
    setEditingExpense(null);
    setExpForm({
      category: 'Salaries',
      title: '',
      vendor: '',
      level: 'All',
      currency: config.defaultCurrency,
      amount: '',
      method: 'Bank Transfer',
      expenseDate: todayIso(),
      status: 'Paid',
      notes: '',
    });
    setExpenseModalOpen(true);
  };

  const openEditExpense = (exp: Expense) => {
    setEditingExpense(exp);
    setExpForm({
      category: exp.category,
      title: exp.title,
      vendor: exp.vendor,
      level: exp.level,
      currency: exp.currency || config.defaultCurrency,
      amount: String(exp.amount),
      method: exp.method,
      expenseDate: exp.expenseDate,
      status: exp.status,
      notes: exp.notes,
    });
    setExpenseModalOpen(true);
  };

  const submitExpense = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await saveExpense(
        {
          category: expForm.category,
          title: expForm.title,
          vendor: expForm.vendor,
          level: expForm.level,
          currency: expForm.currency,
          amount: Number(expForm.amount) || 0,
          method: expForm.method,
          expenseDate: expForm.expenseDate,
          status: expForm.status,
          notes: expForm.notes,
          recordedBy,
        },
        editingExpense || undefined
      );
      await logAudit(
        editingExpense ? 'Updated Expense' : 'Recorded Expense',
        'Finance',
        `${expForm.title} — ${formatCurrency(Number(expForm.amount) || 0, expForm.currency)} (${expForm.category})`,
        recordedBy,
        actorRole
      );
      await onRefresh();
      setExpenseModalOpen(false);
      onNotify(editingExpense ? 'Expense voucher updated.' : 'Expense recorded.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save expense.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const exportCurrentCsv = () => {
    if (tab === 'overview') {
      downloadCsv(
        `ikhlaas_pnl_summary_${todayIso()}.csv`,
        ['Metric (USD Equivalent)', 'Amount USD'],
        [
          ['Total Billed (excl. waived)', summary.totalBilledUsd.toFixed(2)],
          ['Total Tuition Collected', summary.totalCollectedUsd.toFixed(2)],
          ['Outstanding Balance', summary.totalOutstandingUsd.toFixed(2)],
          ['Total Operational Expenses', summary.totalExpensesUsd.toFixed(2)],
          ['Net Surplus / (Deficit)', summary.netProfitUsd.toFixed(2)],
          ['Exchange Rate (SLSH per 1 USD)', rate],
        ]
      );
    } else if (tab === 'invoices') {
      downloadCsv(
        `ikhlaas_invoices_${todayIso()}.csv`,
        ['Invoice #', 'Student ID', 'Student', 'Class', 'Level', 'Month', 'Type', 'Currency', 'Due', 'Discount', 'Net', 'Paid', 'Balance', 'Status'],
        filteredInvoices.map((i) => [
          i.invoiceNumber,
          i.studentCode,
          i.studentName,
          i.className,
          i.level,
          i.billingMonth,
          i.feeType,
          i.currency,
          i.amountDue,
          i.discount,
          i.netAmount,
          i.amountPaid,
          i.balance,
          i.status,
        ])
      );
    } else if (tab === 'payments') {
      downloadCsv(
        `ikhlaas_payments_ledger_${todayIso()}.csv`,
        ['Receipt #', 'Paid Date', 'Student ID', 'Student', 'Class', 'Method', 'Reference', 'Currency', 'Amount', 'Recorded By'],
        filteredPayments.map((p) => [
          p.receiptNumber,
          p.paidDate,
          p.studentCode,
          p.studentName,
          p.className,
          p.method,
          p.reference,
          p.currency,
          p.amount,
          p.recordedBy,
        ])
      );
    } else {
      downloadCsv(
        `ikhlaas_expenses_${todayIso()}.csv`,
        ['Voucher #', 'Date', 'Category', 'Title', 'Vendor', 'Level', 'Method', 'Status', 'Currency', 'Amount'],
        filteredExpenses.map((e) => [
          e.voucherNumber,
          e.expenseDate,
          e.category,
          e.title,
          e.vendor,
          e.level,
          e.method,
          e.status,
          e.currency,
          e.amount,
        ])
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-1 p-1 bg-[#EEF2F6] rounded-lg overflow-x-auto">
          {(
            [
              { id: 'overview', label: 'Overview & P&L' },
              { id: 'invoices', label: 'Invoices' },
              { id: 'payments', label: 'Payments Ledger' },
              { id: 'expenses', label: 'Expenses' },
            ] as Array<{ id: FinanceTab; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setSearch('');
              }}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id
                  ? 'bg-white text-[#0F1F35] shadow-xs'
                  : 'text-[#5B6660] hover:text-[#0F1F35]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={exportCurrentCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F1F35] bg-white border border-[#DCE2DE] hover:bg-[#F5F7F6] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>

          {canManage && tab === 'invoices' && (
            <>
              <button
                type="button"
                onClick={() => setBulkModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F1F35] bg-[#EEF3F9] hover:bg-[#E1E9F4] border border-[#CBD6E6] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-[#0B2A52]" />
                Generate Monthly Tuition
              </button>
              <button
                type="button"
                onClick={openNewInvoice}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                New Invoice
              </button>
            </>
          )}

          {canManage && tab === 'expenses' && (
            <button
              type="button"
              onClick={openNewExpense}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Expense
            </button>
          )}
        </div>
      </div>

      {/* Tab 1: Overview & P&L */}
      {tab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E2E7EE] rounded-xl p-5">
              <div className="text-xs font-medium text-[#5B6660]">Total Revenue Collected</div>
              <div className="mt-2 font-mono text-2xl font-semibold text-[#0B2A52] tabular-nums">
                {formatCurrency(summary.totalCollectedUsd, 'USD')}
              </div>
              <div className="mt-1.5 text-xs text-[#64706A] tabular-nums">
                {summary.collectionRate}% of billed tuition
              </div>
            </div>

            <div className="bg-white border border-[#E2E7EE] rounded-xl p-5">
              <div className="text-xs font-medium text-[#5B6660]">Operational Expenses</div>
              <div className="mt-2 font-mono text-2xl font-semibold text-[#DC2626] tabular-nums">
                {formatCurrency(summary.totalExpensesUsd, 'USD')}
              </div>
              <div className="mt-1.5 text-xs text-[#64706A] tabular-nums">
                {expenses.length} recorded vouchers
              </div>
            </div>

            <div className="bg-white border border-[#E2E7EE] rounded-xl p-5">
              <div className="text-xs font-medium text-[#5B6660]">Net Surplus / (Deficit)</div>
              <div
                className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
                  summary.netProfitUsd >= 0 ? 'text-[#0B2A52]' : 'text-[#DC2626]'
                }`}
              >
                {formatCurrency(summary.netProfitUsd, 'USD')}
              </div>
              <div className="mt-1.5 text-xs text-[#64706A] tabular-nums">
                Consolidated USD eq. (1 USD = {rate.toLocaleString()} SLSH)
              </div>
            </div>

            <div className="bg-white border border-[#E2E7EE] rounded-xl p-5">
              <div className="text-xs font-medium text-[#5B6660]">Receivables (Unpaid)</div>
              <div className="mt-2 font-mono text-2xl font-semibold text-[#F38B21] tabular-nums">
                {formatCurrency(summary.totalOutstandingUsd, 'USD')}
              </div>
              <div className="mt-1.5 text-xs text-[#64706A] tabular-nums">
                Total billed: {formatCurrency(summary.totalBilledUsd, 'USD')}
              </div>
            </div>
          </div>

          <section className="bg-white border border-[#E2E7EE] rounded-xl p-6">
            <h3 className="font-display text-base font-bold text-[#0F1F35]">
              Monthly Revenue vs. Expenses (USD Equivalent)
            </h3>
            <p className="text-xs text-[#64706A] mt-0.5 mb-5">
              6-month institutional income statement across USD &amp; SLSH accounts
            </p>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.monthlyData} barGap={6}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E9EDE9" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: '#5B6660', fontSize: 12 }} axisLine={{ stroke: '#E2E7EE' }} tickLine={false} />
                  <YAxis tick={{ fill: '#5B6660', fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${v}`} />
                  <Tooltip
                    formatter={(v) =>
                      formatCurrency(Number(Array.isArray(v) ? v[0] : v ?? 0), 'USD')
                    }
                    contentStyle={{ borderRadius: '8px', border: '1px solid #DCE2DE', fontSize: '12px' }}
                  />
                  <Bar dataKey="revenue" name="Revenue" fill="#0B2A52" radius={[4, 4, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="expenses" name="Expenses" fill="#F38B21" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="bg-white border border-[#E2E7EE] rounded-xl p-6">
              <h3 className="font-display text-sm font-bold text-[#0F1F35] mb-4">
                Collections by Payment Channel (USD eq.)
              </h3>
              {summary.methodList.length === 0 ? (
                <p className="text-xs text-[#64706A]">No payments collected yet.</p>
              ) : (
                <div className="space-y-3.5">
                  {summary.methodList.map((m) => (
                    <div key={m.method}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-semibold text-[#0F1F35]">{m.method}</span>
                        <span className="font-mono text-[#44504A] tabular-nums">
                          {formatCurrency(m.total, 'USD')} · {m.pct}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#ECF0ED] overflow-hidden">
                        <div className="h-full bg-[#0B2A52]" style={{ width: `${m.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-white border border-[#E2E7EE] rounded-xl p-6">
              <h3 className="font-display text-sm font-bold text-[#0F1F35] mb-4">
                Expenses by Category (USD eq.)
              </h3>
              {summary.categoryList.length === 0 ? (
                <p className="text-xs text-[#64706A]">No expenses recorded yet.</p>
              ) : (
                <div className="space-y-3.5">
                  {summary.categoryList.map((c) => (
                    <div key={c.category}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-semibold text-[#0F1F35]">{c.category}</span>
                        <span className="font-mono text-[#44504A] tabular-nums">
                          {formatCurrency(c.total, 'USD')} · {c.pct}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#ECF0ED] overflow-hidden">
                        <div className="h-full bg-[#F38B21]" style={{ width: `${c.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Tab 2: Invoices & Billing */}
      {tab === 'invoices' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#E2E7EE] rounded-xl p-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-[#64706A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student, invoice #, class…"
                className="w-full h-9 pl-9 pr-3 text-xs bg-[#F8FAF9] border border-[#DCE2DE] rounded-lg focus:outline-none focus:border-[#0B2A52]"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#EEF2F6] rounded-lg">
              {(['All', 'Unpaid', 'Partial', 'Paid', 'Waived'] as Array<'All' | InvoiceStatus>).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setInvoiceStatusFilter(st)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      invoiceStatusFilter === st
                        ? 'bg-white text-[#0F1F35] shadow-xs'
                        : 'text-[#5B6660] hover:text-[#0F1F35]'
                    }`}
                  >
                    {st}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="bg-white border border-[#E2E7EE] rounded-xl overflow-hidden">
            {filteredInvoices.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-sm text-[#5B6660]">No invoices match your view.</p>
                {canManage && (
                  <button
                    type="button"
                    onClick={openNewInvoice}
                    className="mt-3 text-xs font-semibold text-[#0B2A52] hover:underline cursor-pointer"
                  >
                    Issue First Invoice
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E8ECEA] bg-[#F8FAFC] text-xs font-semibold text-[#5B6660]">
                      <th className="py-3 px-6">Invoice</th>
                      <th className="py-3 px-3">Student</th>
                      <th className="py-3 px-3">Fee</th>
                      <th className="py-3 px-3 text-right">Net</th>
                      <th className="py-3 px-3 text-right">Paid</th>
                      <th className="py-3 px-3 text-right">Balance</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-6 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F4F2]">
                    {filteredInvoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-[#FAFBF9]">
                        <td className="py-3 px-6">
                          <div className="font-mono text-xs font-semibold text-[#0F1F35]">
                            {inv.invoiceNumber}
                          </div>
                          <div className="text-[11px] text-[#64706A] tabular-nums">
                            Due {formatShortDate(inv.dueDate)}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-medium text-[#0F1F35]">{inv.studentName}</div>
                          <div className="text-xs text-[#64706A]">
                            {inv.className} · {inv.level}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-xs text-[#44504A] whitespace-nowrap">
                          {inv.feeType} · {inv.billingMonth}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                          {formatCurrency(inv.netAmount, inv.currency)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs text-[#0B2A52] tabular-nums whitespace-nowrap">
                          {formatCurrency(inv.amountPaid, inv.currency)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs font-semibold text-[#0F1F35] tabular-nums whitespace-nowrap">
                          {formatCurrency(inv.balance, inv.currency)}
                        </td>
                        <td className="py-3 px-3 text-xs font-semibold whitespace-nowrap">
                          <span
                            className={
                              inv.status === 'Paid'
                                ? 'text-[#0B2A52]'
                                : inv.status === 'Partial'
                                  ? 'text-[#F38B21]'
                                  : inv.status === 'Waived'
                                    ? 'text-[#64706A]'
                                    : 'text-[#DC2626]'
                            }
                          >
                            {inv.status}
                          </span>
                        </td>
                        <td className="py-3 px-6 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            {canManage && (inv.status === 'Unpaid' || inv.status === 'Partial') && (
                              <button
                                type="button"
                                onClick={() => openCollectPayment(inv)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] rounded-md cursor-pointer"
                              >
                                <Banknote className="w-3.5 h-3.5" />
                                Collect
                              </button>
                            )}
                            {isAdmin && inv.status === 'Unpaid' && inv.amountPaid === 0 && (
                              <button
                                type="button"
                                onClick={() => handleWaive(inv)}
                                className="text-xs font-medium text-[#5B6660] hover:text-[#0F1F35] cursor-pointer"
                              >
                                Waive
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Payments Ledger */}
      {tab === 'payments' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#E2E7EE] rounded-xl p-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-[#64706A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search receipt #, student, reference…"
                className="w-full h-9 pl-9 pr-3 text-xs bg-[#F8FAF9] border border-[#DCE2DE] rounded-lg focus:outline-none focus:border-[#0B2A52]"
              />
            </div>

            <select
              aria-label="Filter by payment method"
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value as 'All' | PaymentMethod)}
              className="h-9 px-3 text-xs bg-white border border-[#DCE2DE] rounded-lg focus:outline-none focus:border-[#0B2A52]"
            >
              <option value="All">All Channels</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-white border border-[#E2E7EE] rounded-xl overflow-hidden">
            {filteredPayments.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-sm text-[#5B6660]">No payment receipts recorded yet.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E8ECEA] bg-[#F8FAFC] text-xs font-semibold text-[#5B6660]">
                      <th className="py-3 px-6">Receipt</th>
                      <th className="py-3 px-3">Student</th>
                      <th className="py-3 px-3">Channel</th>
                      <th className="py-3 px-3">Reference</th>
                      <th className="py-3 px-3">Date</th>
                      <th className="py-3 px-3 text-right">Amount</th>
                      <th className="py-3 px-6 text-right">Print</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F4F2]">
                    {filteredPayments.map((p) => (
                      <tr key={p.id} className="hover:bg-[#FAFBF9]">
                        <td className="py-3 px-6 font-mono text-xs font-semibold text-[#0F1F35] whitespace-nowrap">
                          {p.receiptNumber}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-medium text-[#0F1F35]">{p.studentName}</div>
                          <div className="text-xs text-[#64706A]">
                            {p.className} · {p.studentCode}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-xs text-[#44504A] whitespace-nowrap">
                          {p.method}
                        </td>
                        <td className="py-3 px-3 text-xs font-mono text-[#64706A]">
                          {p.reference || '—'}
                        </td>
                        <td className="py-3 px-3 text-xs text-[#5B6660] whitespace-nowrap tabular-nums">
                          {formatShortDate(p.paidDate)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs font-semibold text-[#0B2A52] tabular-nums whitespace-nowrap">
                          {formatCurrency(p.amount, p.currency)}
                        </td>
                        <td className="py-3 px-6 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setReceiptPayment(p)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B2A52] hover:underline cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            Receipt
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 4: Expenses */}
      {tab === 'expenses' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#E2E7EE] rounded-xl p-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-[#64706A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search voucher, title, vendor…"
                className="w-full h-9 pl-9 pr-3 text-xs bg-[#F8FAF9] border border-[#DCE2DE] rounded-lg focus:outline-none focus:border-[#0B2A52]"
              />
            </div>
            <select
              aria-label="Filter by category"
              value={expenseCategoryFilter}
              onChange={(e) => setExpenseCategoryFilter(e.target.value as 'All' | ExpenseCategory)}
              className="h-9 px-3 text-xs bg-white border border-[#DCE2DE] rounded-lg focus:outline-none focus:border-[#0B2A52]"
            >
              <option value="All">All Categories</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-white border border-[#E2E7EE] rounded-xl overflow-hidden">
            {filteredExpenses.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-sm text-[#5B6660]">No expenses recorded yet.</p>
                {canManage && (
                  <button
                    type="button"
                    onClick={openNewExpense}
                    className="mt-3 text-xs font-semibold text-[#0B2A52] hover:underline cursor-pointer"
                  >
                    Record First Expense
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E8ECEA] bg-[#F8FAFC] text-xs font-semibold text-[#5B6660]">
                      <th className="py-3 px-6">Voucher</th>
                      <th className="py-3 px-3">Description</th>
                      <th className="py-3 px-3">Category</th>
                      <th className="py-3 px-3">Method</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3 text-right">Amount</th>
                      <th className="py-3 px-6 text-right">Edit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F4F2]">
                    {filteredExpenses.map((exp) => (
                      <tr key={exp.id} className="hover:bg-[#FAFBF9]">
                        <td className="py-3 px-6 whitespace-nowrap">
                          <div className="font-mono text-xs font-semibold text-[#0F1F35]">
                            {exp.voucherNumber}
                          </div>
                          <div className="text-[11px] text-[#64706A] tabular-nums">
                            {formatShortDate(exp.expenseDate)}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-medium text-[#0F1F35]">{exp.title}</div>
                          <div className="text-xs text-[#64706A]">
                            {exp.vendor || 'Internal'} · {exp.level}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-xs text-[#44504A] whitespace-nowrap">
                          {exp.category}
                        </td>
                        <td className="py-3 px-3 text-xs text-[#44504A] whitespace-nowrap">
                          {exp.method}
                        </td>
                        <td className="py-3 px-3 text-xs font-semibold whitespace-nowrap">
                          <span
                            className={
                              exp.status === 'Paid'
                                ? 'text-[#0B2A52]'
                                : exp.status === 'Approved'
                                  ? 'text-[#334155]'
                                  : 'text-[#F38B21]'
                            }
                          >
                            {exp.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs font-semibold text-[#DC2626] tabular-nums whitespace-nowrap">
                          {formatCurrency(exp.amount, exp.currency)}
                        </td>
                        <td className="py-3 px-6 text-right whitespace-nowrap">
                          {canManage && (isAdmin || exp.status !== 'Paid') && (
                            <button
                              type="button"
                              onClick={() => openEditExpense(exp)}
                              aria-label={`Edit ${exp.voucherNumber}`}
                              className="p-1.5 rounded-md text-[#5B6660] hover:text-[#0F1F35] hover:bg-[#EDF1EE] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* New Invoice Modal */}
      <Modal
        open={invoiceModalOpen}
        onClose={() => setInvoiceModalOpen(false)}
        title="Issue Student Invoice"
        subtitle="Create a tuition, admission, exam, books, uniform, or transport invoice in USD or SLSH."
        footer={
          <>
            <button
              type="button"
              onClick={() => setInvoiceModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-[#44504A] bg-white border border-[#D7DDD9] rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="invoice-form"
              disabled={busy}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {busy ? 'Issuing…' : 'Issue Invoice'}
            </button>
          </>
        }
      >
        <form id="invoice-form" onSubmit={submitInvoice} className="space-y-4">
          <label className="block">
            <span className="text-xs font-semibold text-[#44504A]">Student</span>
            <select
              required
              value={invForm.studentId}
              onChange={(e) => handleInvoiceStudentChange(e.target.value)}
              className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} — {s.className} ({s.studentCode})
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-[#44504A]">Fee Type</span>
              <select
                value={invForm.feeType}
                onChange={(e) => setInvForm({ ...invForm, feeType: e.target.value as FeeType })}
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg"
              >
                {FEE_TYPES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#44504A]">Currency</span>
              <select
                value={invForm.currency}
                onChange={(e) =>
                  setInvForm({ ...invForm, currency: e.target.value as CurrencyCode })
                }
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg"
              >
                <option value="USD">USD</option>
                <option value="SLSH">SLSH</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#44504A]">Billing Month</span>
              <input
                type="month"
                required
                value={invForm.billingMonth}
                onChange={(e) => setInvForm({ ...invForm, billingMonth: e.target.value })}
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg"
              />
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-semibold text-[#44504A]">Description</span>
            <input
              type="text"
              maxLength={200}
              value={invForm.description}
              onChange={(e) => setInvForm({ ...invForm, description: e.target.value })}
              className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg"
            />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-[#44504A]">Amount Due</span>
              <input
                type="number"
                min={0}
                step="any"
                required
                value={invForm.amountDue}
                onChange={(e) => setInvForm({ ...invForm, amountDue: e.target.value })}
                className="mt-1.5 w-full h-10 px-3 text-sm font-mono bg-white border border-[#D7DDD9] rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#44504A]">Discount</span>
              <input
                type="number"
                min={0}
                step="any"
                value={invForm.discount}
                onChange={(e) => setInvForm({ ...invForm, discount: e.target.value })}
                className="mt-1.5 w-full h-10 px-3 text-sm font-mono bg-white border border-[#D7DDD9] rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#44504A]">Due Date</span>
              <input
                type="date"
                required
                value={invForm.dueDate}
                onChange={(e) => setInvForm({ ...invForm, dueDate: e.target.value })}
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg"
              />
            </label>
          </div>
        </form>
      </Modal>

      {/* Bulk Monthly Billing Modal */}
      <Modal
        open={bulkModalOpen}
        onClose={() => setBulkModalOpen(false)}
        size="sm"
        title="Generate Monthly Tuition"
        subtitle="Automatically creates tuition invoices in each active student's assigned currency (skips duplicates)."
        footer={
          <>
            <button
              type="button"
              onClick={() => setBulkModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-[#44504A] bg-white border border-[#D7DDD9] rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="bulk-invoice-form"
              disabled={busy}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {busy ? 'Generating…' : 'Generate Invoices'}
            </button>
          </>
        }
      >
        <form id="bulk-invoice-form" onSubmit={submitBulkInvoices} className="space-y-4">
          <label className="block">
            <span className="text-xs font-semibold text-[#44504A]">Billing Month</span>
            <input
              type="month"
              required
              value={bulkForm.billingMonth}
              onChange={(e) => setBulkForm({ ...bulkForm, billingMonth: e.target.value })}
              className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-[#44504A]">Due Date</span>
            <input
              type="date"
              required
              value={bulkForm.dueDate}
              onChange={(e) => setBulkForm({ ...bulkForm, dueDate: e.target.value })}
              className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg"
            />
          </label>
        </form>
      </Modal>

      {/* Collect Payment Modal */}
      <Modal
        open={Boolean(paymentModalInvoice)}
        onClose={() => setPaymentModalInvoice(null)}
        size="sm"
        title="Collect Payment"
        subtitle={
          paymentModalInvoice
            ? `${paymentModalInvoice.studentName} · Remaining balance: ${formatCurrency(paymentModalInvoice.balance, paymentModalInvoice.currency)}`
            : ''
        }
        footer={
          <>
            <button
              type="button"
              onClick={() => setPaymentModalInvoice(null)}
              className="px-4 py-2 text-xs font-semibold text-[#44504A] bg-white border border-[#D7DDD9] rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="payment-form"
              disabled={busy}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {busy ? 'Recording…' : 'Record Payment'}
            </button>
          </>
        }
      >
        <form id="payment-form" onSubmit={submitPayment} className="space-y-4">
          <label className="block">
            <span className="text-xs font-semibold text-[#44504A]">
              Amount ({paymentModalInvoice?.currency || 'USD'})
            </span>
            <input
              type="number"
              min={0.01}
              step="any"
              max={paymentModalInvoice ? paymentModalInvoice.balance + 0.01 : undefined}
              required
              value={payForm.amount}
              onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
              className="mt-1.5 w-full h-10 px-3 text-sm font-mono bg-white border border-[#D7DDD9] rounded-lg"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-[#44504A]">Payment Channel</span>
              <select
                value={payForm.method}
                onChange={(e) =>
                  setPayForm({ ...payForm, method: e.target.value as PaymentMethod })
                }
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#44504A]">Payment Date</span>
              <input
                type="date"
                required
                value={payForm.paidDate}
                onChange={(e) => setPayForm({ ...payForm, paidDate: e.target.value })}
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg"
              />
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-semibold text-[#44504A]">Transaction Reference</span>
            <input
              type="text"
              maxLength={100}
              placeholder="e.g. ZAAD-928311 or Cash Slip #14"
              value={payForm.reference}
              onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })}
              className="mt-1.5 w-full h-10 px-3 text-sm font-mono bg-white border border-[#D7DDD9] rounded-lg"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-[#44504A]">Notes / Description</span>
            <input
              type="text"
              maxLength={200}
              value={payForm.description}
              onChange={(e) => setPayForm({ ...payForm, description: e.target.value })}
              className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg"
            />
          </label>
        </form>
      </Modal>

      {/* Expense Modal */}
      <Modal
        open={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        title={editingExpense ? 'Update Expense Voucher' : 'Record Operational Expense'}
        footer={
          <>
            <button
              type="button"
              onClick={() => setExpenseModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-[#44504A] bg-white border border-[#D7DDD9] rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="expense-form"
              disabled={busy}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {busy ? 'Saving…' : 'Save Expense'}
            </button>
          </>
        }
      >
        <form id="expense-form" onSubmit={submitExpense} className="space-y-4">
          <label className="block">
            <span className="text-xs font-semibold text-[#44504A]">Title / Purpose</span>
            <input
              type="text"
              required
              maxLength={140}
              placeholder="e.g. Monthly Teacher Salaries"
              value={expForm.title}
              onChange={(e) => setExpForm({ ...expForm, title: e.target.value })}
              className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg"
            />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-[#44504A]">Category</span>
              <select
                value={expForm.category}
                onChange={(e) =>
                  setExpForm({ ...expForm, category: e.target.value as ExpenseCategory })
                }
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#44504A]">Level</span>
              <select
                value={expForm.level}
                onChange={(e) =>
                  setExpForm({ ...expForm, level: e.target.value as DivisionOrAll })
                }
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg"
              >
                <option value="All">All School</option>
                <option value="KG">KG</option>
                <option value="Primary">Primary</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#44504A]">Status</span>
              <select
                value={expForm.status}
                onChange={(e) =>
                  setExpForm({ ...expForm, status: e.target.value as ExpenseStatus })
                }
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg"
              >
                <option value="Paid">Paid</option>
                <option value="Approved">Approved</option>
                <option value="Pending">Pending</option>
              </select>
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-[#44504A]">Currency</span>
              <select
                value={expForm.currency}
                onChange={(e) =>
                  setExpForm({ ...expForm, currency: e.target.value as CurrencyCode })
                }
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg"
              >
                <option value="USD">USD</option>
                <option value="SLSH">SLSH</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#44504A]">Amount</span>
              <input
                type="number"
                min={0.01}
                step="any"
                required
                value={expForm.amount}
                onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })}
                className="mt-1.5 w-full h-10 px-3 text-sm font-mono bg-white border border-[#D7DDD9] rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#44504A]">Date</span>
              <input
                type="date"
                required
                value={expForm.expenseDate}
                onChange={(e) => setExpForm({ ...expForm, expenseDate: e.target.value })}
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg"
              />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-[#44504A]">Vendor / Payee</span>
              <input
                type="text"
                maxLength={120}
                value={expForm.vendor}
                onChange={(e) => setExpForm({ ...expForm, vendor: e.target.value })}
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#44504A]">Payment Method</span>
              <select
                value={expForm.method}
                onChange={(e) =>
                  setExpForm({ ...expForm, method: e.target.value as ExpenseMethod })
                }
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg"
              >
                {EXPENSE_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-semibold text-[#44504A]">Notes (optional)</span>
            <input
              type="text"
              maxLength={300}
              value={expForm.notes}
              onChange={(e) => setExpForm({ ...expForm, notes: e.target.value })}
              className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D7DDD9] rounded-lg"
            />
          </label>
        </form>
      </Modal>

      {/* Official Printable Receipt Modal */}
      <Modal
        open={Boolean(receiptPayment)}
        onClose={() => setReceiptPayment(null)}
        size="md"
        title="Official Fee Receipt"
        footer={
          <div className="flex items-center gap-2 no-print">
            <button
              type="button"
              onClick={() => setReceiptPayment(null)}
              className="px-4 py-2 text-xs font-semibold text-[#44504A] bg-white border border-[#D7DDD9] rounded-lg cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] rounded-lg cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Receipt
            </button>
          </div>
        }
      >
        {receiptPayment && (
          <div className="bg-white p-4 border border-[#E2E7EE] rounded-lg space-y-5">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E8ECEA]">
              <div className="flex items-center gap-3">
                <img
                  src={CREST_EMBLEM}
                  alt={config.schoolName}
                  className="w-12 h-12 rounded-lg object-cover border border-[#E2E7EE]"
                />
                <div>
                  <div className="font-display text-base font-extrabold text-[#0F1F35]">
                    {config.schoolName}
                  </div>
                  <div className="text-[11px] text-[#5B6660]">{config.address}</div>
                  <div className="text-[11px] font-mono text-[#64706A]">{config.phone}</div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#0B2A52]">
                  Payment Receipt
                </div>
                <div className="font-mono text-xs font-bold text-[#0F1F35]">
                  {receiptPayment.receiptNumber}
                </div>
                <div className="text-[11px] text-[#64706A]">
                  {formatShortDate(receiptPayment.paidDate)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-[#64706A]">Received From</div>
                <div className="font-semibold text-[#0F1F35] mt-0.5">
                  {receiptPayment.studentName}
                </div>
                <div className="font-mono text-[11px] text-[#64706A]">
                  {receiptPayment.studentCode}
                </div>
              </div>
              <div>
                <div className="text-[#64706A]">Class &amp; Level</div>
                <div className="font-semibold text-[#0F1F35] mt-0.5">
                  {receiptPayment.className} ({receiptPayment.level})
                </div>
              </div>
              <div>
                <div className="text-[#64706A]">Payment Channel</div>
                <div className="font-semibold text-[#0F1F35] mt-0.5">{receiptPayment.method}</div>
              </div>
              <div>
                <div className="text-[#64706A]">Reference</div>
                <div className="font-mono text-[#0F1F35] mt-0.5">
                  {receiptPayment.reference || '—'}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-[#EEF3F9] border border-[#CBD6E6] flex items-center justify-between">
              <div>
                <div className="text-[11px] font-semibold text-[#0B2A52]">Amount Received</div>
                <div className="text-[11px] text-[#44504A] mt-0.5">
                  {receiptPayment.description || 'School fee payment'}
                </div>
              </div>
              <div className="font-mono text-xl font-bold text-[#0F1F35] tabular-nums">
                {formatCurrency(receiptPayment.amount, receiptPayment.currency)}
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-[#EDF1F6] text-[11px] text-[#64706A]">
              <span>Recorded by: {receiptPayment.recordedBy}</span>
              <span>Authorized Signature: __________________</span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
