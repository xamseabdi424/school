import { FormEvent, useMemo, useState } from 'react';
import { Award, Lock, Plus, Printer, Save } from 'lucide-react';
import {
  calculateGrade,
  Examination,
  ExamResult,
  SchoolClass,
  SCHOOL_LOGO_URL,
  SchoolConfig,
  Student,
  Subject,
} from '../../types/school';
import { saveExamination, saveExamResultsBatch } from '../../lib/schoolService';
import { todayIso } from '../../lib/format';
import { Modal } from '../Modal';

interface ExaminationsViewProps {
  examinations: Examination[];
  examResults: ExamResult[];
  classes: SchoolClass[];
  subjects: Subject[];
  students: Student[];
  config: SchoolConfig;
  canEdit: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function ExaminationsView({
  examinations,
  examResults,
  classes,
  subjects,
  students,
  config,
  canEdit,
  onRefresh,
  onNotify,
}: ExaminationsViewProps) {
  const [selectedExamId, setSelectedExamId] = useState(examinations[0]?.id || '');
  const [createOpen, setCreateOpen] = useState(false);
  const [reportCard, setReportCard] = useState<ExamResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [draftMarks, setDraftMarks] = useState<Record<string, Record<string, number>>>({});

  const [examForm, setExamForm] = useState({
    title: 'Midterm Examination',
    term: config.currentTerm,
    academicYear: config.academicYear,
    classId: classes[0]?.id || '',
    maxMarksPerSubject: '100',
    startDate: todayIso(),
  });

  const activeExam = examinations.find((e) => e.id === selectedExamId) || examinations[0] || null;

  const examSubjects = useMemo(() => {
    if (!activeExam) return [];
    const matched = subjects.filter((s) => s.classId === activeExam.classId);
    if (matched.length > 0) return matched;
    // Sensible fallback subject list when subjects aren't manually created yet
    return ['Mathematics', 'English', 'Somali', 'Arabic', 'Science', 'Islamic Studies'].map(
      (name, i) => ({
        id: `def_${i}`,
        name,
        code: name.slice(0, 3).toUpperCase(),
        classId: activeExam.classId,
        className: activeExam.className,
        teacherId: '',
        teacherName: '',
        ownerId: '',
      })
    );
  }, [activeExam, subjects]);

  const classStudents = useMemo(
    () =>
      activeExam
        ? students.filter((s) => s.classId === activeExam.classId && s.status === 'Active')
        : [],
    [activeExam, students]
  );

  const existingResultMap = useMemo(() => {
    const map = new Map<string, ExamResult>();
    if (!activeExam) return map;
    for (const r of examResults) {
      if (r.examId === activeExam.id) map.set(r.studentId, r);
    }
    return map;
  }, [examResults, activeExam]);

  const getMark = (studentId: string, subjectName: string): number => {
    if (draftMarks[studentId]?.[subjectName] !== undefined) {
      return draftMarks[studentId][subjectName];
    }
    return existingResultMap.get(studentId)?.marks?.[subjectName] ?? 0;
  };

  const setMark = (studentId: string, subjectName: string, rawVal: string) => {
    const max = activeExam?.maxMarksPerSubject || 100;
    const val = Math.max(0, Math.min(max, Number(rawVal) || 0));
    setDraftMarks((prev) => ({
      ...prev,
      [studentId]: { ...(prev[studentId] || {}), [subjectName]: val },
    }));
  };

  const handleCreateExam = async (e: FormEvent) => {
    e.preventDefault();
    const cls = classes.find((c) => c.id === examForm.classId);
    if (!cls) {
      onNotify('Create a class first.', 'error');
      return;
    }
    setSaving(true);
    try {
      const id = await saveExamination({
        title: examForm.title,
        term: examForm.term,
        academicYear: examForm.academicYear,
        classId: cls.id,
        className: cls.name,
        maxMarksPerSubject: Number(examForm.maxMarksPerSubject) || 100,
        startDate: examForm.startDate,
        status: 'Draft',
      });
      await onRefresh();
      setSelectedExamId(id);
      setCreateOpen(false);
      onNotify('Examination created.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to create exam.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveResults = async (publish: boolean) => {
    if (!activeExam || classStudents.length === 0) return;
    setSaving(true);
    try {
      const existingIds = new Set(examResults.map((r) => r.id));
      const entries = classStudents.map((stu) => {
        const marks: Record<string, number> = {};
        for (const sub of examSubjects) {
          marks[sub.name] = getMark(stu.id, sub.name);
        }
        return { student: stu, marks, subjectCount: examSubjects.length };
      });
      await saveExamResultsBatch({
        exam: activeExam,
        entries,
        gradingScale: config.gradingScale,
        publish,
        existingIds,
      });
      await onRefresh();
      setDraftMarks({});
      onNotify(publish ? 'Results finalized and published to Parent Portal!' : 'Draft marks saved.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save marks.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E2E7EE] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeExam?.id || ''}
            onChange={(e) => {
              setSelectedExamId(e.target.value);
              setDraftMarks({});
            }}
            className="h-9 px-3 text-xs bg-white border border-[#D8DFDB] rounded-lg min-w-[240px]"
          >
            {examinations.length === 0 && <option value="">No examinations yet</option>}
            {examinations.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.title} — {ex.className} ({ex.status})
              </option>
            ))}
          </select>
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            {activeExam && (
              <>
                <button
                  type="button"
                  onClick={() => void handleSaveResults(false)}
                  disabled={saving || classStudents.length === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F1F35] bg-[#F1F4F2] hover:bg-[#E4EAE6] rounded-lg cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save Draft Marks
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveResults(true)}
                  disabled={saving || classStudents.length === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B2A52] bg-[#EEF3F9] border border-[#CBD6E6] hover:bg-[#E1E9F4] rounded-lg cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Publish Results
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                setExamForm((f) => ({ ...f, classId: classes[0]?.id || '' }));
                setCreateOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Exam
            </button>
          </div>
        )}
      </div>

      {!activeExam ? (
        <div className="bg-white border border-[#E2E7EE] rounded-xl p-12 text-center">
          <Award className="w-7 h-7 text-[#0B2A52] mx-auto mb-2" />
          <h3 className="font-display text-base font-bold text-[#0F1F35]">
            No examinations scheduled
          </h3>
          <p className="text-sm text-[#5B6660] mt-1">
            Create an examination period for any class to enter marks, auto-calculate grades, and generate report cards.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#E2E7EE] rounded-xl overflow-hidden">
          <div className="px-6 py-3.5 border-b border-[#EDF1F6] flex items-center justify-between text-xs text-[#5B6660]">
            <span>
              <strong className="text-[#0F1F35]">{activeExam.title}</strong> · {activeExam.className} · {activeExam.term} · Max {activeExam.maxMarksPerSubject}/subject
            </span>
            <span className={activeExam.status === 'Published' ? 'font-semibold text-[#0B2A52]' : 'font-semibold text-[#D97706]'}>
              {activeExam.status}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8ECEA] bg-[#F8FAFC] font-semibold text-[#5B6660]">
                  <th className="py-3 px-4 min-w-[180px]">Student</th>
                  {examSubjects.map((sub) => (
                    <th key={sub.name} className="py-3 px-2 text-center min-w-[82px]">
                      {sub.name}
                    </th>
                  ))}
                  <th className="py-3 px-3 text-right">Total</th>
                  <th className="py-3 px-3 text-right">%</th>
                  <th className="py-3 px-3 text-center">Grade</th>
                  <th className="py-3 px-4 text-right">Card</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F4F2]">
                {classStudents.map((stu) => {
                  const total = examSubjects.reduce((s, sub) => s + getMark(stu.id, sub.name), 0);
                  const maxTotal = Math.max(1, examSubjects.length * activeExam.maxMarksPerSubject);
                  const pct = Math.min(100, Math.round((total / maxTotal) * 100));
                  const band = calculateGrade(pct, config.gradingScale);
                  const savedRes = existingResultMap.get(stu.id);
                  return (
                    <tr key={stu.id} className="hover:bg-[#FAFBF9]">
                      <td className="py-2.5 px-4">
                        <div className="font-semibold text-[#0F1F35]">{stu.fullName}</div>
                        <div className="font-mono text-[11px] text-[#6B7670]">{stu.studentCode}</div>
                      </td>
                      {examSubjects.map((sub) => (
                        <td key={sub.name} className="py-2 px-2 text-center">
                          <input
                            type="number"
                            min={0}
                            max={activeExam.maxMarksPerSubject}
                            disabled={!canEdit}
                            value={getMark(stu.id, sub.name)}
                            onChange={(e) => setMark(stu.id, sub.name, e.target.value)}
                            className="w-16 h-8 text-center font-mono bg-white border border-[#D8DFDB] rounded focus:outline-none focus:border-[#0B2A52] tabular-nums"
                          />
                        </td>
                      ))}
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-[#0F1F35] tabular-nums">
                        {total}/{maxTotal}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-[#0B2A52] tabular-nums">
                        {pct}%
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold text-[#0F1F35]">
                        {band.grade}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setReportCard(
                              savedRes || {
                                id: 'preview',
                                examId: activeExam.id,
                                studentId: stu.id,
                                studentName: stu.fullName,
                                studentCode: stu.studentCode,
                                classId: activeExam.classId,
                                className: activeExam.className,
                                marks: Object.fromEntries(
                                  examSubjects.map((s) => [s.name, getMark(stu.id, s.name)])
                                ),
                                totalMarks: total,
                                maxTotal,
                                percentage: pct,
                                grade: band.grade,
                                remark: band.remark,
                                published: activeExam.status === 'Published',
                                ownerId: '',
                              }
                            )
                          }
                          className="inline-flex items-center gap-1 font-semibold text-[#0B2A52] hover:underline cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Report
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Exam Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        size="sm"
        title="Create Examination"
        footer={
          <>
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-[#3B4640] bg-white border border-[#D8DFDB] rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="exam-form"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] rounded-lg cursor-pointer"
            >
              Create Exam
            </button>
          </>
        }
      >
        <form id="exam-form" onSubmit={handleCreateExam} className="space-y-4">
          <label className="block">
            <span className="text-xs font-semibold text-[#37413C]">Exam Title</span>
            <input
              type="text"
              required
              value={examForm.title}
              onChange={(e) => setExamForm({ ...examForm, title: e.target.value })}
              className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-[#37413C]">Class</span>
            <select
              required
              value={examForm.classId}
              onChange={(e) => setExamForm({ ...examForm, classId: e.target.value })}
              className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Term</span>
              <input
                type="text"
                required
                value={examForm.term}
                onChange={(e) => setExamForm({ ...examForm, term: e.target.value })}
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Max Marks/Subject</span>
              <input
                type="number"
                required
                min={10}
                max={200}
                value={examForm.maxMarksPerSubject}
                onChange={(e) => setExamForm({ ...examForm, maxMarksPerSubject: e.target.value })}
                className="mt-1.5 w-full h-10 px-3 text-sm font-mono bg-white border border-[#D8DFDB] rounded-lg"
              />
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-semibold text-[#37413C]">Start Date</span>
            <input
              type="date"
              required
              value={examForm.startDate}
              onChange={(e) => setExamForm({ ...examForm, startDate: e.target.value })}
              className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
            />
          </label>
        </form>
      </Modal>

      {/* Printable Report Card */}
      <Modal
        open={Boolean(reportCard)}
        onClose={() => setReportCard(null)}
        size="md"
        printMode
        title="Official Student Report Card"
        subtitle={activeExam?.title}
        footer={
          <>
            <button
              type="button"
              onClick={() => setReportCard(null)}
              className="px-4 py-2 text-xs font-semibold text-[#3B4640] bg-white border border-[#D8DFDB] rounded-lg cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] rounded-lg cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Report Card
            </button>
          </>
        }
      >
        {reportCard && activeExam && (
          <div className="space-y-5 p-1">
            <div className="pb-4 border-b border-[#DCE2DE] flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src={SCHOOL_LOGO_URL}
                  alt={config.schoolName}
                  className="w-12 h-12 rounded-full object-contain border border-[#F38B21]/60 bg-white p-0.5 shrink-0"
                />
                <div>
                  <h3 className="font-display text-base font-bold text-[#0B2A52]">
                    {config.schoolName}
                  </h3>
                  <p className="text-[11px] text-[#F38B21] font-medium">{config.motto}</p>
                  <p className="text-xs text-[#5B6660]">{config.address} · {config.phone}</p>
                </div>
              </div>
              <div className="text-right text-xs">
                <div className="font-bold text-[#0B2A52]">{activeExam.title}</div>
                <div className="text-[#5B6660]">{activeExam.term} · {activeExam.academicYear}</div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-xs text-[#64706A] block">Student</span>
                <span className="font-semibold text-[#0F1F35]">{reportCard.studentName}</span>
              </div>
              <div className="text-right">
                <span className="text-xs text-[#64706A] block">ID &amp; Class</span>
                <span className="font-mono text-[#0F1F35]">
                  {reportCard.studentCode} · {reportCard.className}
                </span>
              </div>
            </div>
            <table className="w-full text-left text-xs border border-[#E2E6E4]">
              <thead>
                <tr className="bg-[#EEF3F9] border-b border-[#DCE2DE] text-[#0B2A52]">
                  <th className="py-2 px-3">Subject</th>
                  <th className="py-2 px-3 text-right">Score</th>
                  <th className="py-2 px-3 text-right">Max</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F0]">
                {Object.entries(reportCard.marks).map(([sub, val]) => (
                  <tr key={sub}>
                    <td className="py-2 px-3 font-medium text-[#0F1F35]">{sub}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">{val}</td>
                    <td className="py-2 px-3 text-right font-mono text-[#6B7670] tabular-nums">
                      {activeExam.maxMarksPerSubject}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="p-4 rounded-lg bg-[#EEF3F9] border border-[#CBD6E6] flex items-center justify-between text-sm">
              <div>
                <span className="font-semibold text-[#0F1F35]">
                  Total: {reportCard.totalMarks} / {reportCard.maxTotal}
                </span>
                <span className="ml-3 text-xs text-[#0B2A52]">{reportCard.remark}</span>
              </div>
              <span className="font-mono text-lg font-bold text-[#0B2A52] tabular-nums">
                {reportCard.percentage}% · {reportCard.grade}
              </span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
