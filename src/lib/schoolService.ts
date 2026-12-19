import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Announcement,
  AppNotification,
  AttendanceSheet,
  AttendanceStatus,
  AuditLog,
  calculateGrade,
  ChatMessage,
  Conversation,
  CurrencyCode,
  DayOfWeek,
  DEFAULT_SCHOOL_CONFIG,
  DivisionOrAll,
  EducationLevel,
  Examination,
  ExamResult,
  Expense,
  ExpenseCategory,
  ExpenseMethod,
  ExpenseStatus,
  FeeType,
  Gender,
  GradingBand,
  Invoice,
  InvoiceStatus,
  LearningMaterial,
  ParentRecord,
  Payment,
  PaymentMethod,
  SchoolClass,
  SchoolConfig,
  StaffProfile,
  StaffRole,
  Student,
  StudentStatus,
  Subject,
  TeacherRecord,
  TimetableSlot,
} from '../types/school';
import {
  currentYearMonth,
  makeUniqueId,
  roundMoney,
  sanitizeIdSegment,
  todayIso,
} from './format';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

function requireUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required.');
  return uid;
}

function clamp(val: string, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

export async function logAudit(
  action: string,
  module: string,
  details: string,
  actorName: string,
  actorRole: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const id = makeUniqueId('aud');
  try {
    await setDoc(doc(db, 'auditLogs', id), {
      action: clamp(action, 120),
      module: clamp(module, 60),
      details: clamp(details, 400),
      actorName: clamp(actorName, 100),
      actorRole: clamp(actorRole, 40),
      ownerId: uid,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit log fallback
  }
}

export interface FullSchoolDataset {
  classes: SchoolClass[];
  subjects: Subject[];
  students: Student[];
  parents: ParentRecord[];
  teachers: TeacherRecord[];
  attendance: AttendanceSheet[];
  examinations: Examination[];
  examResults: ExamResult[];
  invoices: Invoice[];
  payments: Payment[];
  expenses: Expense[];
  announcements: Announcement[];
  notifications: AppNotification[];
  timetables: TimetableSlot[];
  materials: LearningMaterial[];
  auditLogs: AuditLog[];
  config: SchoolConfig;
}

export async function fetchAllSchoolData(
  role: StaffRole,
  uid: string
): Promise<FullSchoolDataset> {
  const isParent = role === 'Parent';
  const isAdmin = role === 'Super Admin' || role === 'School Administrator';
  const isFinance = isAdmin || role === 'Accountant';

  const safeList = async <T,>(
    q: ReturnType<typeof query>,
    path: string
  ): Promise<T[]> => {
    try {
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) } as T));
    } catch (e) {
      console.warn(`Skipped or denied read on ${path}:`, e);
      return [];
    }
  };

  const [
    classes,
    subjects,
    students,
    parents,
    teachers,
    attendance,
    examinations,
    examResults,
    invoices,
    payments,
    expenses,
    announcements,
    notifications,
    timetables,
    materials,
    auditLogs,
    configSnap,
  ] = await Promise.all([
    safeList<SchoolClass>(query(collection(db, 'classes'), limit(80)), 'classes'),
    safeList<Subject>(query(collection(db, 'subjects'), limit(120)), 'subjects'),
    isParent
      ? safeList<Student>(
          query(collection(db, 'students'), where('parentIds', 'array-contains', uid), limit(20)),
          'students'
        )
      : safeList<Student>(query(collection(db, 'students'), limit(400)), 'students'),
    isParent
      ? safeList<ParentRecord>(
          query(collection(db, 'parents'), where('authUid', '==', uid), limit(5)),
          'parents'
        )
      : safeList<ParentRecord>(query(collection(db, 'parents'), limit(300)), 'parents'),
    safeList<TeacherRecord>(query(collection(db, 'teachers'), limit(120)), 'teachers'),
    safeList<AttendanceSheet>(
      query(collection(db, 'attendance'), orderBy('date', 'desc'), limit(120)),
      'attendance'
    ),
    isParent
      ? safeList<Examination>(
          query(collection(db, 'examinations'), where('status', '==', 'Published'), limit(50)),
          'examinations'
        )
      : safeList<Examination>(query(collection(db, 'examinations'), limit(80)), 'examinations'),
    isParent
      ? safeList<ExamResult>(
          query(collection(db, 'examResults'), where('published', '==', true), limit(100)),
          'examResults'
        )
      : safeList<ExamResult>(query(collection(db, 'examResults'), limit(400)), 'examResults'),
    safeList<Invoice>(query(collection(db, 'invoices'), limit(400)), 'invoices'),
    safeList<Payment>(query(collection(db, 'payments'), limit(400)), 'payments'),
    isFinance
      ? safeList<Expense>(query(collection(db, 'expenses'), limit(250)), 'expenses')
      : Promise.resolve([]),
    safeList<Announcement>(
      query(collection(db, 'announcements'), orderBy('createdAt', 'desc'), limit(60)),
      'announcements'
    ),
    isAdmin
      ? safeList<AppNotification>(
          query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(80)),
          'notifications'
        )
      : safeList<AppNotification>(
          query(collection(db, 'notifications'), where('recipientUid', '==', uid), limit(60)),
          'notifications'
        ),
    safeList<TimetableSlot>(query(collection(db, 'timetables'), limit(200)), 'timetables'),
    safeList<LearningMaterial>(
      query(collection(db, 'learningMaterials'), limit(120)),
      'learningMaterials'
    ),
    isAdmin
      ? safeList<AuditLog>(
          query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(100)),
          'auditLogs'
        )
      : Promise.resolve([]),
    getDoc(doc(db, 'schoolSettings', 'config')).catch(() => null),
  ]);

  const rawConfig = configSnap && configSnap.exists() ? (configSnap.data() as Partial<SchoolConfig>) : {};
  const config: SchoolConfig = {
    ...DEFAULT_SCHOOL_CONFIG,
    ...rawConfig,
    gradingScale: rawConfig.gradingScale?.length ? rawConfig.gradingScale : DEFAULT_SCHOOL_CONFIG.gradingScale,
  };

  return {
    classes: [...classes].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })),
    subjects: [...subjects].sort((a, b) => a.name.localeCompare(b.name)),
    students: [...students].sort((a, b) => a.fullName.localeCompare(b.fullName)),
    parents: [...parents].sort((a, b) => a.fullName.localeCompare(b.fullName)),
    teachers: [...teachers].sort((a, b) => a.fullName.localeCompare(b.fullName)),
    attendance,
    examinations,
    examResults,
    invoices: [...invoices].sort((a, b) => b.dueDate.localeCompare(a.dueDate)),
    payments: [...payments].sort((a, b) => b.paidDate.localeCompare(a.paidDate)),
    expenses: [...expenses].sort((a, b) => b.expenseDate.localeCompare(a.expenseDate)),
    announcements,
    notifications,
    timetables,
    materials,
    auditLogs,
    config,
  };
}

// ---------------------------------------------------------
// Classes & Subjects
// ---------------------------------------------------------
export async function saveSchoolClass(
  input: {
    name: string;
    level: EducationLevel;
    section: string;
    roomNumber: string;
    teacherId: string;
    teacherName: string;
    monthlyTuition: number;
    currency: CurrencyCode;
    capacity: number;
    academicYear: string;
  },
  existingId?: string
): Promise<string> {
  const uid = requireUid();
  const id = existingId ? sanitizeIdSegment(existingId) : makeUniqueId('cls');
  const clean = {
    name: clamp(input.name, 80),
    level: input.level,
    section: clamp(input.section || 'A', 20),
    roomNumber: clamp(input.roomNumber || 'Room 1', 30),
    teacherId: input.teacherId || '',
    teacherName: clamp(input.teacherName || 'Unassigned', 100),
    monthlyTuition: roundMoney(Math.max(0, input.monthlyTuition)),
    currency: input.currency,
    capacity: Math.max(1, Math.min(200, Math.round(input.capacity))),
    academicYear: clamp(input.academicYear, 9),
  };
  try {
    if (existingId) {
      await updateDoc(doc(db, 'classes', id), { ...clean, updatedAt: serverTimestamp() });
    } else {
      await setDoc(doc(db, 'classes', id), {
        ...clean,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (e) {
    handleFirestoreError(e, existingId ? OperationType.UPDATE : OperationType.CREATE, `classes/${id}`);
  }
}

export async function deleteSchoolClass(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'classes', id));
  } catch (e) {
    handleFirestoreError(e, OperationType.DELETE, `classes/${id}`);
  }
}

export async function addStandardKGToClass8(
  existingNames: Set<string>,
  academicYear: string,
  currency: CurrencyCode
): Promise<number> {
  const uid = requireUid();
  const list: Array<{ name: string; level: EducationLevel; room: string; tuition: number }> = [
    { name: 'KG', level: 'KG', room: 'Room KG-1', tuition: currency === 'SLSH' ? 180000 : 20 },
    { name: 'Class 1', level: 'Primary', room: 'Room 1A', tuition: currency === 'SLSH' ? 210000 : 25 },
    { name: 'Class 2', level: 'Primary', room: 'Room 2A', tuition: currency === 'SLSH' ? 210000 : 25 },
    { name: 'Class 3', level: 'Primary', room: 'Room 3A', tuition: currency === 'SLSH' ? 230000 : 27 },
    { name: 'Class 4', level: 'Primary', room: 'Room 4A', tuition: currency === 'SLSH' ? 230000 : 27 },
    { name: 'Class 5', level: 'Primary', room: 'Room 5A', tuition: currency === 'SLSH' ? 255000 : 30 },
    { name: 'Class 6', level: 'Primary', room: 'Room 6A', tuition: currency === 'SLSH' ? 255000 : 30 },
    { name: 'Class 7', level: 'Primary', room: 'Room 7A', tuition: currency === 'SLSH' ? 295000 : 35 },
    { name: 'Class 8', level: 'Primary', room: 'Room 8A', tuition: currency === 'SLSH' ? 320000 : 38 },
  ];
  const targets = list.filter((c) => !existingNames.has(c.name.toLowerCase()));
  if (targets.length === 0) return 0;

  const batch = writeBatch(db);
  for (const c of targets) {
    const id = sanitizeIdSegment(`cls_${c.name.toLowerCase().replace(/\s+/g, '_')}`);
    batch.set(doc(db, 'classes', id), {
      name: c.name,
      level: c.level,
      section: 'A',
      roomNumber: c.room,
      teacherId: '',
      teacherName: 'Unassigned',
      monthlyTuition: c.tuition,
      currency,
      capacity: 35,
      academicYear,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();
  return targets.length;
}

export async function saveSubject(
  input: {
    name: string;
    code: string;
    classId: string;
    className: string;
    teacherId: string;
    teacherName: string;
  },
  existingId?: string
): Promise<string> {
  const uid = requireUid();
  const id = existingId ? sanitizeIdSegment(existingId) : makeUniqueId('sub');
  const clean = {
    name: clamp(input.name, 80),
    code: clamp(input.code || 'SUB', 20),
    classId: input.classId,
    className: clamp(input.className, 80),
    teacherId: input.teacherId,
    teacherName: clamp(input.teacherName || 'Unassigned', 100),
  };
  try {
    if (existingId) {
      await updateDoc(doc(db, 'subjects', id), { ...clean, updatedAt: serverTimestamp() });
    } else {
      await setDoc(doc(db, 'subjects', id), {
        ...clean,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (e) {
    handleFirestoreError(e, existingId ? OperationType.UPDATE : OperationType.CREATE, `subjects/${id}`);
  }
}

export async function deleteSubject(id: string): Promise<void> {
  await deleteDoc(doc(db, 'subjects', id));
}

// ---------------------------------------------------------
// Students (with Promote / Transfer / Archive)
// ---------------------------------------------------------
export async function saveStudent(
  input: {
    studentCode: string;
    fullName: string;
    gender: Gender;
    dateOfBirth: string;
    photoUrl: string;
    level: EducationLevel;
    classId: string;
    className: string;
    section: string;
    academicYear: string;
    guardianName: string;
    guardianPhone: string;
    emergencyContact: string;
    address: string;
    enrollmentDate: string;
    monthlyFee: number;
    discountAmount: number;
    currency: CurrencyCode;
    status: StudentStatus;
    parentIds: string[];
  },
  existingId?: string
): Promise<string> {
  const uid = requireUid();
  const id = existingId ? sanitizeIdSegment(existingId) : makeUniqueId('stu');
  const fee = roundMoney(Math.max(0, input.monthlyFee));
  const discount = roundMoney(Math.max(0, Math.min(fee, input.discountAmount)));
  const clean = {
    studentCode: clamp(input.studentCode, 32),
    fullName: clamp(input.fullName, 120),
    gender: input.gender,
    dateOfBirth: clamp(input.dateOfBirth, 10),
    photoUrl: clamp(input.photoUrl, 400),
    level: input.level,
    classId: input.classId,
    className: clamp(input.className, 80),
    section: clamp(input.section || 'A', 20),
    academicYear: clamp(input.academicYear, 9),
    guardianName: clamp(input.guardianName, 120),
    guardianPhone: clamp(input.guardianPhone, 30),
    emergencyContact: clamp(input.emergencyContact || input.guardianPhone, 30),
    address: clamp(input.address, 200),
    enrollmentDate: clamp(input.enrollmentDate, 10),
    monthlyFee: fee,
    discountAmount: discount,
    currency: input.currency,
    status: input.status,
    parentIds: input.parentIds.slice(0, 10),
  };
  try {
    if (existingId) {
      await updateDoc(doc(db, 'students', id), { ...clean, updatedAt: serverTimestamp() });
    } else {
      await setDoc(doc(db, 'students', id), {
        ...clean,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (e) {
    handleFirestoreError(e, existingId ? OperationType.UPDATE : OperationType.CREATE, `students/${id}`);
  }
}

export async function updateStudentStatusOrClass(
  studentId: string,
  patch: Partial<Pick<Student, 'classId' | 'className' | 'level' | 'section' | 'status' | 'academicYear' | 'monthlyFee'>>
): Promise<void> {
  await updateDoc(doc(db, 'students', studentId), {
    ...patch,
    updatedAt: serverTimestamp(),
  });
}

// ---------------------------------------------------------
// Parents & Multi-Child Linking
// ---------------------------------------------------------
export async function saveParent(
  input: {
    fullName: string;
    relationship: 'Father' | 'Mother' | 'Guardian';
    phone: string;
    altPhone: string;
    email: string;
    address: string;
    authUid: string;
    primaryContact: boolean;
    notifyAttendance: boolean;
    notifyFees: boolean;
    notifyMessages: boolean;
    active: boolean;
    studentIds: string[];
  },
  existingId?: string
): Promise<string> {
  const uid = requireUid();
  const id = existingId ? sanitizeIdSegment(existingId) : makeUniqueId('par');
  const studentIds = Array.from(new Set(input.studentIds)).slice(0, 20);
  const clean = {
    fullName: clamp(input.fullName, 120),
    relationship: input.relationship,
    phone: clamp(input.phone, 30),
    altPhone: clamp(input.altPhone, 30),
    email: clamp(input.email, 160),
    address: clamp(input.address, 200),
    authUid: clamp(input.authUid, 128),
    primaryContact: input.primaryContact,
    notifyAttendance: input.notifyAttendance,
    notifyFees: input.notifyFees,
    notifyMessages: input.notifyMessages,
    active: input.active,
    studentIds,
  };
  try {
    const batch = writeBatch(db);
    if (existingId) {
      batch.update(doc(db, 'parents', id), { ...clean, updatedAt: serverTimestamp() });
    } else {
      batch.set(doc(db, 'parents', id), {
        ...clean,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    // Sync parent's authUid into linked students' parentIds for strict Parent Portal RBAC
    if (clean.authUid) {
      for (const stuId of studentIds) {
        batch.update(doc(db, 'students', stuId), {
          parentIds: arrayUnion(clean.authUid),
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
    return id;
  } catch (e) {
    handleFirestoreError(e, existingId ? OperationType.UPDATE : OperationType.CREATE, `parents/${id}`);
  }
}

// ---------------------------------------------------------
// Teachers
// ---------------------------------------------------------
export async function saveTeacher(
  input: {
    teacherCode: string;
    fullName: string;
    gender: Gender;
    phone: string;
    email: string;
    address: string;
    qualifications: string;
    subjectNames: string[];
    assignedClassIds: string[];
    employmentDate: string;
    status: 'Active' | 'Inactive' | 'On Leave';
    authUid: string;
  },
  existingId?: string
): Promise<string> {
  const uid = requireUid();
  const id = existingId ? sanitizeIdSegment(existingId) : makeUniqueId('tch');
  const clean = {
    teacherCode: clamp(input.teacherCode, 32),
    fullName: clamp(input.fullName, 120),
    gender: input.gender,
    phone: clamp(input.phone, 30),
    email: clamp(input.email, 160),
    address: clamp(input.address, 200),
    qualifications: clamp(input.qualifications, 200),
    subjectNames: input.subjectNames.slice(0, 20),
    assignedClassIds: input.assignedClassIds.slice(0, 30),
    employmentDate: clamp(input.employmentDate, 10),
    status: input.status,
    authUid: clamp(input.authUid, 128),
  };
  try {
    if (existingId) {
      await updateDoc(doc(db, 'teachers', id), { ...clean, updatedAt: serverTimestamp() });
    } else {
      await setDoc(doc(db, 'teachers', id), {
        ...clean,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (e) {
    handleFirestoreError(e, existingId ? OperationType.UPDATE : OperationType.CREATE, `teachers/${id}`);
  }
}

// ---------------------------------------------------------
// Attendance + Automatic Absent/Late Parent Notifications
// ---------------------------------------------------------
export async function saveAttendanceSheet(params: {
  classId: string;
  className: string;
  level: EducationLevel;
  date: string;
  records: Record<string, AttendanceStatus>;
  notes: string;
  markedBy: string;
  exists: boolean;
  students: Student[];
  parents: ParentRecord[];
  config: SchoolConfig;
}): Promise<number> {
  const uid = requireUid();
  const id = sanitizeIdSegment(`${params.classId}_${params.date}`);

  let presentCount = 0;
  let absentCount = 0;
  let lateCount = 0;
  let excusedCount = 0;
  for (const status of Object.values(params.records)) {
    if (status === 'Present') presentCount += 1;
    else if (status === 'Absent') absentCount += 1;
    else if (status === 'Late') lateCount += 1;
    else if (status === 'Excused') excusedCount += 1;
  }
  const totalCount = presentCount + absentCount + lateCount + excusedCount;

  const batch = writeBatch(db);
  const payload = {
    records: params.records,
    presentCount,
    absentCount,
    lateCount,
    excusedCount,
    totalCount,
    notes: clamp(params.notes, 300),
    markedBy: clamp(params.markedBy, 100),
    updatedAt: serverTimestamp(),
  };

  if (params.exists) {
    batch.update(doc(db, 'attendance', id), payload);
  } else {
    batch.set(doc(db, 'attendance', id), {
      classId: params.classId,
      className: clamp(params.className, 80),
      level: params.level,
      date: params.date,
      ...payload,
      ownerId: uid,
      createdAt: serverTimestamp(),
    });
  }

  // Generate automatic parent notifications for Absent or Late students
  let alertsSent = 0;
  for (const student of params.students) {
    const status = params.records[student.id];
    const shouldAlert =
      (status === 'Absent' && params.config.notifyOnAbsent) ||
      (status === 'Late' && params.config.notifyOnLate);
    if (!shouldAlert) continue;

    const linkedParents = params.parents.filter(
      (p) => p.active && p.notifyAttendance && p.studentIds.includes(student.id) && p.authUid
    );
    if (linkedParents.length > 0) {
      for (const p of linkedParents) {
        const nid = makeUniqueId('ntf');
        batch.set(doc(db, 'notifications', nid), {
          recipientUid: p.authUid,
          targetRole: 'Parent',
          type: 'Attendance',
          title: `${student.fullName} marked ${status}`,
          body: `${student.className} roll call on ${params.date}: status recorded as ${status}.`,
          relatedId: id,
          read: false,
          ownerId: uid,
          createdAt: serverTimestamp(),
        });
        alertsSent += 1;
      }
    } else {
      // Log internal alert for admin visibility even when parent has not linked Google login yet
      const nid = makeUniqueId('ntf');
      batch.set(doc(db, 'notifications', nid), {
        recipientUid: uid,
        targetRole: 'Staff',
        type: 'Attendance',
        title: `${student.fullName} (${status})`,
        body: `Notify ${student.guardianName} (${student.guardianPhone}) — marked ${status} on ${params.date}.`,
        relatedId: id,
        read: false,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
      alertsSent += 1;
    }
  }

  await batch.commit();
  return alertsSent;
}

// ---------------------------------------------------------
// Examinations & Results
// ---------------------------------------------------------
export async function saveExamination(
  input: {
    title: string;
    term: string;
    academicYear: string;
    classId: string;
    className: string;
    maxMarksPerSubject: number;
    startDate: string;
    status: 'Draft' | 'Published';
  },
  existingId?: string
): Promise<string> {
  const uid = requireUid();
  const id = existingId ? sanitizeIdSegment(existingId) : makeUniqueId('exm');
  const clean = {
    title: clamp(input.title, 140),
    term: clamp(input.term, 40),
    academicYear: clamp(input.academicYear, 9),
    classId: input.classId,
    className: clamp(input.className, 80),
    maxMarksPerSubject: Math.max(10, Math.min(200, Math.round(input.maxMarksPerSubject))),
    startDate: clamp(input.startDate, 10),
    status: input.status,
  };
  if (existingId) {
    await updateDoc(doc(db, 'examinations', id), { ...clean, updatedAt: serverTimestamp() });
  } else {
    await setDoc(doc(db, 'examinations', id), {
      ...clean,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  return id;
}

export async function saveExamResultsBatch(params: {
  exam: Examination;
  entries: Array<{
    student: Student;
    marks: Record<string, number>;
    subjectCount: number;
  }>;
  gradingScale: GradingBand[];
  publish: boolean;
  existingIds: Set<string>;
}): Promise<void> {
  const uid = requireUid();
  const batch = writeBatch(db);
  for (const item of params.entries) {
    const id = sanitizeIdSegment(`${params.exam.id}_${item.student.id}`);
    const totalMarks = roundMoney(
      Object.values(item.marks).reduce((sum, v) => sum + (Number.isFinite(v) ? v : 0), 0)
    );
    const maxTotal = Math.max(1, item.subjectCount * params.exam.maxMarksPerSubject);
    const percentage = Math.min(100, Math.round((totalMarks / maxTotal) * 100));
    const band = calculateGrade(percentage, params.gradingScale);
    const data = {
      examId: params.exam.id,
      studentId: item.student.id,
      studentName: item.student.fullName,
      studentCode: item.student.studentCode,
      classId: params.exam.classId,
      className: params.exam.className,
      marks: item.marks,
      totalMarks,
      maxTotal,
      percentage,
      grade: band.grade,
      remark: band.remark,
      published: params.publish,
      updatedAt: serverTimestamp(),
    };
    if (params.existingIds.has(id)) {
      batch.update(doc(db, 'examResults', id), data);
    } else {
      batch.set(doc(db, 'examResults', id), {
        ...data,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
  }
  if (params.publish) {
    batch.update(doc(db, 'examinations', params.exam.id), {
      status: 'Published',
      updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();
}

// ---------------------------------------------------------
// Finance: Invoices (USD & SLSH), Atomic Payments, Expenses
// ---------------------------------------------------------
export async function createInvoice(input: {
  student: Student;
  billingMonth: string;
  feeType: FeeType;
  description: string;
  currency: CurrencyCode;
  amountDue: number;
  discount: number;
  dueDate: string;
}): Promise<string> {
  const uid = requireUid();
  const id = makeUniqueId('inv');
  const invoiceNumber = `INV-${input.billingMonth.replace('-', '')}-${Math.floor(1000 + Math.random() * 9000)}`;
  const amountDue = roundMoney(Math.max(0, input.amountDue));
  const discount = roundMoney(Math.max(0, Math.min(amountDue, input.discount)));
  const netAmount = roundMoney(Math.max(0, amountDue - discount));
  const status: InvoiceStatus = netAmount === 0 ? 'Paid' : 'Unpaid';

  await setDoc(doc(db, 'invoices', id), {
    invoiceNumber,
    studentId: input.student.id,
    studentName: input.student.fullName,
    studentCode: input.student.studentCode,
    className: input.student.className,
    level: input.student.level,
    billingMonth: input.billingMonth,
    feeType: input.feeType,
    description: clamp(input.description, 200),
    currency: input.currency,
    amountDue,
    discount,
    netAmount,
    amountPaid: 0,
    balance: netAmount,
    dueDate: input.dueDate,
    status,
    ownerId: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return id;
}

export async function generateBulkTuitionInvoices(params: {
  students: Student[];
  existingInvoices: Invoice[];
  billingMonth: string;
  dueDate: string;
}): Promise<number> {
  const uid = requireUid();
  const already = new Set(
    params.existingInvoices
      .filter((i) => i.billingMonth === params.billingMonth && i.feeType === 'Tuition')
      .map((i) => i.studentId)
  );
  const targets = params.students.filter(
    (s) => s.status === 'Active' && !already.has(s.id) && s.monthlyFee > 0
  );
  if (targets.length === 0) return 0;

  let created = 0;
  for (let i = 0; i < targets.length; i += 200) {
    const batch = writeBatch(db);
    for (const s of targets.slice(i, i + 200)) {
      const id = makeUniqueId('inv');
      const net = roundMoney(Math.max(0, s.monthlyFee - s.discountAmount));
      batch.set(doc(db, 'invoices', id), {
        invoiceNumber: `INV-${params.billingMonth.replace('-', '')}-${String(created + 1).padStart(3, '0')}-${Math.floor(10 + Math.random() * 89)}`,
        studentId: s.id,
        studentName: s.fullName,
        studentCode: s.studentCode,
        className: s.className,
        level: s.level,
        billingMonth: params.billingMonth,
        feeType: 'Tuition',
        description: `Monthly tuition (${params.billingMonth})`,
        currency: s.currency || 'USD',
        amountDue: roundMoney(s.monthlyFee),
        discount: roundMoney(s.discountAmount),
        netAmount: net,
        amountPaid: 0,
        balance: net,
        dueDate: params.dueDate,
        status: net === 0 ? 'Paid' : 'Unpaid',
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      created += 1;
    }
    await batch.commit();
  }
  return created;
}

export async function recordAtomicPayment(params: {
  invoice: Invoice;
  amount: number;
  method: PaymentMethod;
  reference: string;
  description: string;
  paidDate: string;
  recordedBy: string;
}): Promise<string> {
  const uid = requireUid();
  const amt = roundMoney(params.amount);
  if (amt <= 0) throw new Error('Amount must be greater than zero.');
  if (amt > params.invoice.balance + 0.01) throw new Error('Amount exceeds remaining balance.');

  const paymentId = makeUniqueId('pay');
  const receiptNumber = `RCP-${params.paidDate.replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;
  const newPaid = roundMoney(params.invoice.amountPaid + amt);
  const newBal = roundMoney(Math.max(0, params.invoice.netAmount - newPaid));
  const newStatus: InvoiceStatus = newBal <= 0.01 ? 'Paid' : 'Partial';

  const batch = writeBatch(db);
  batch.set(doc(db, 'payments', paymentId), {
    receiptNumber,
    invoiceId: params.invoice.id,
    studentId: params.invoice.studentId,
    studentName: params.invoice.studentName,
    studentCode: params.invoice.studentCode,
    className: params.invoice.className,
    level: params.invoice.level,
    currency: params.invoice.currency || 'USD',
    amount: amt,
    method: params.method,
    reference: clamp(params.reference, 100),
    description: clamp(params.description || params.invoice.description, 200),
    paidDate: params.paidDate,
    recordedBy: clamp(params.recordedBy, 100),
    ownerId: uid,
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'invoices', params.invoice.id), {
    amountPaid: newPaid,
    balance: newBal,
    status: newStatus,
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
  return receiptNumber;
}

export async function waiveInvoice(invoiceId: string): Promise<void> {
  await updateDoc(doc(db, 'invoices', invoiceId), {
    balance: 0,
    status: 'Waived',
    updatedAt: serverTimestamp(),
  });
}

export async function saveExpense(
  input: {
    category: ExpenseCategory;
    title: string;
    vendor: string;
    level: DivisionOrAll;
    currency: CurrencyCode;
    amount: number;
    method: ExpenseMethod;
    expenseDate: string;
    status: ExpenseStatus;
    notes: string;
    recordedBy: string;
  },
  existing?: Expense
): Promise<string> {
  const uid = requireUid();
  const id = existing ? existing.id : makeUniqueId('exp');
  const clean = {
    category: input.category,
    title: clamp(input.title, 140),
    vendor: clamp(input.vendor, 120),
    level: input.level,
    currency: input.currency,
    amount: roundMoney(Math.max(0.01, input.amount)),
    method: input.method,
    expenseDate: input.expenseDate,
    status: input.status,
    notes: clamp(input.notes, 300),
    recordedBy: clamp(input.recordedBy, 100),
  };
  if (existing) {
    await updateDoc(doc(db, 'expenses', id), { ...clean, updatedAt: serverTimestamp() });
  } else {
    await setDoc(doc(db, 'expenses', id), {
      voucherNumber: `EXP-${input.expenseDate.replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`,
      ...clean,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  return id;
}

// ---------------------------------------------------------
// Real-Time Teacher–Parent Messaging (onSnapshot)
// ---------------------------------------------------------
export function subscribeConversations(
  uid: string,
  isAdmin: boolean,
  onData: (items: Conversation[]) => void
): Unsubscribe {
  const q = isAdmin
    ? query(collection(db, 'conversations'), limit(100))
    : query(
        collection(db, 'conversations'),
        where('participantUids', 'array-contains', uid),
        limit(80)
      );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Conversation, 'id'>) }))
        .sort((a, b) => {
          const ta = a.updatedAt?.toMillis?.() || 0;
          const tb = b.updatedAt?.toMillis?.() || 0;
          return tb - ta;
        });
      onData(list);
    },
    (err) => {
      console.warn('Conversation subscription error:', err);
    }
  );
}

export function subscribeMessages(
  conversationId: string,
  onData: (items: ChatMessage[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'conversations', conversationId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(150)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) })));
    },
    (err) => {
      console.warn('Messages subscription error:', err);
    }
  );
}

export async function createOrGetConversation(params: {
  student: Student;
  teacherId: string;
  teacherUid: string;
  teacherName: string;
  parentId: string;
  parentUid: string;
  parentName: string;
  subject: string;
}): Promise<string> {
  const uid = requireUid();
  const id = sanitizeIdSegment(`conv_${params.student.id}_${params.teacherId || uid}_${params.parentId || 'p'}`);
  const ref = doc(db, 'conversations', id);
  const snap = await getDoc(ref);
  if (snap.exists()) return id;

  const participants = Array.from(
    new Set([uid, params.teacherUid, params.parentUid].filter(Boolean))
  );
  await setDoc(ref, {
    studentId: params.student.id,
    studentName: params.student.fullName,
    classId: params.student.classId,
    className: params.student.className,
    teacherId: params.teacherId,
    teacherUid: params.teacherUid || uid,
    teacherName: params.teacherName,
    parentId: params.parentId,
    parentUid: params.parentUid,
    parentName: params.parentName,
    participantUids: participants,
    subject: clamp(params.subject || `Progress: ${params.student.fullName}`, 120),
    lastMessageText: '',
    lastMessageSenderUid: '',
    unreadByTeacher: 0,
    unreadByParent: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return id;
}

export async function sendChatMessage(params: {
  conversation: Conversation;
  senderName: string;
  senderRole: 'Teacher' | 'Parent' | 'Admin';
  category: ChatMessage['category'];
  body: string;
}): Promise<void> {
  const uid = requireUid();
  const msgId = makeUniqueId('msg');
  const trimmed = clamp(params.body, 2000);
  if (!trimmed) return;

  const batch = writeBatch(db);
  batch.set(doc(db, 'conversations', params.conversation.id, 'messages', msgId), {
    conversationId: params.conversation.id,
    senderUid: uid,
    senderName: clamp(params.senderName, 100),
    senderRole: params.senderRole,
    category: params.category,
    body: trimmed,
    readByUids: [uid],
    createdAt: serverTimestamp(),
  });

  const isParentSender = params.senderRole === 'Parent';
  batch.update(doc(db, 'conversations', params.conversation.id), {
    lastMessageText: trimmed.slice(0, 140),
    lastMessageSenderUid: uid,
    unreadByTeacher: isParentSender ? increment(1) : 0,
    unreadByParent: isParentSender ? 0 : increment(1),
    updatedAt: serverTimestamp(),
  });

  const recipientUid = isParentSender
    ? params.conversation.teacherUid
    : params.conversation.parentUid;
  if (recipientUid && recipientUid !== uid) {
    batch.set(doc(db, 'notifications', makeUniqueId('ntf')), {
      recipientUid,
      targetRole: isParentSender ? 'Teacher' : 'Parent',
      type: 'Message',
      title: `New message from ${params.senderName}`,
      body: `${params.conversation.studentName}: ${trimmed.slice(0, 100)}`,
      relatedId: params.conversation.id,
      read: false,
      ownerId: uid,
      createdAt: serverTimestamp(),
    });
  }
  await batch.commit();
}

export async function markConversationRead(
  conversationId: string,
  role: 'Teacher' | 'Parent' | 'Admin'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'conversations', conversationId), {
      ...(role === 'Parent' ? { unreadByParent: 0 } : { unreadByTeacher: 0 }),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // ignore if non-critical
  }
}

// ---------------------------------------------------------
// Announcements & Notifications
// ---------------------------------------------------------
export async function publishAnnouncement(input: {
  title: string;
  body: string;
  audience: Announcement['audience'];
  targetClassId: string;
  targetClassName: string;
  authorName: string;
}): Promise<string> {
  const uid = requireUid();
  const id = makeUniqueId('ann');
  await setDoc(doc(db, 'announcements', id), {
    title: clamp(input.title, 160),
    body: clamp(input.body, 2000),
    audience: input.audience,
    targetClassId: input.targetClassId || '',
    targetClassName: input.targetClassName || '',
    authorName: clamp(input.authorName, 100),
    ownerId: uid,
    createdAt: serverTimestamp(),
  });
  return id;
}

export async function deleteAnnouncement(id: string): Promise<void> {
  await deleteDoc(doc(db, 'announcements', id));
}

export async function markNotificationRead(id: string): Promise<void> {
  await updateDoc(doc(db, 'notifications', id), { read: true });
}

// ---------------------------------------------------------
// Timetables & Library / Study Materials
// ---------------------------------------------------------
export async function saveTimetableSlot(
  input: {
    classId: string;
    className: string;
    day: DayOfWeek;
    startTime: string;
    endTime: string;
    subjectName: string;
    teacherId: string;
    teacherName: string;
    room: string;
  },
  existingId?: string
): Promise<string> {
  const uid = requireUid();
  const id = existingId ? sanitizeIdSegment(existingId) : makeUniqueId('tt');
  const clean = {
    classId: input.classId,
    className: clamp(input.className, 80),
    day: input.day,
    startTime: clamp(input.startTime, 10),
    endTime: clamp(input.endTime, 10),
    subjectName: clamp(input.subjectName, 80),
    teacherId: input.teacherId,
    teacherName: clamp(input.teacherName, 100),
    room: clamp(input.room, 40),
  };
  if (existingId) {
    await updateDoc(doc(db, 'timetables', id), { ...clean, updatedAt: serverTimestamp() });
  } else {
    await setDoc(doc(db, 'timetables', id), {
      ...clean,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  return id;
}

export async function deleteTimetableSlot(id: string): Promise<void> {
  await deleteDoc(doc(db, 'timetables', id));
}

export async function saveLearningMaterial(input: {
  title: string;
  description: string;
  classId: string;
  className: string;
  subjectName: string;
  resourceType: LearningMaterial['resourceType'];
  resourceUrl: string;
  uploadedBy: string;
}): Promise<string> {
  const uid = requireUid();
  const id = makeUniqueId('mat');
  await setDoc(doc(db, 'learningMaterials', id), {
    title: clamp(input.title, 160),
    description: clamp(input.description, 400),
    classId: input.classId,
    className: clamp(input.className, 80),
    subjectName: clamp(input.subjectName, 80),
    resourceType: input.resourceType,
    resourceUrl: clamp(input.resourceUrl, 500),
    uploadedBy: clamp(input.uploadedBy, 100),
    ownerId: uid,
    createdAt: serverTimestamp(),
  });
  return id;
}

export async function deleteLearningMaterial(id: string): Promise<void> {
  await deleteDoc(doc(db, 'learningMaterials', id));
}

// ---------------------------------------------------------
// Settings & Users / Roles
// ---------------------------------------------------------
export async function saveSchoolConfig(config: SchoolConfig): Promise<void> {
  await setDoc(doc(db, 'schoolSettings', 'config'), {
    schoolName: clamp(config.schoolName, 120),
    motto: clamp(config.motto, 160),
    phone: clamp(config.phone, 40),
    email: clamp(config.email, 160),
    address: clamp(config.address, 200),
    academicYear: clamp(config.academicYear, 9),
    currentTerm: clamp(config.currentTerm, 40),
    defaultCurrency: config.defaultCurrency,
    slshPerUsd: Math.max(1, Number(config.slshPerUsd) || 8500),
    notifyOnAbsent: Boolean(config.notifyOnAbsent),
    notifyOnLate: Boolean(config.notifyOnLate),
    notifyOnFeeDue: Boolean(config.notifyOnFeeDue),
    gradingScale: config.gradingScale,
    seeded: Boolean(config.seeded),
    updatedAt: serverTimestamp(),
  });
}

export async function fetchStaffProfiles(): Promise<StaffProfile[]> {
  const snap = await getDocs(query(collection(db, 'staffProfiles'), limit(120)));
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StaffProfile, 'id'>) }));
}

export async function saveStaffProfile(params: {
  userId: string;
  displayName: string;
  email: string;
  role: StaffRole;
  linkedRecordId: string;
  active: boolean;
  exists: boolean;
}): Promise<void> {
  const id = sanitizeIdSegment(params.userId);
  if (params.exists) {
    await updateDoc(doc(db, 'staffProfiles', id), {
      displayName: clamp(params.displayName, 120),
      email: clamp(params.email, 160),
      role: params.role,
      linkedRecordId: clamp(params.linkedRecordId, 128),
      active: params.active,
      updatedAt: serverTimestamp(),
    });
  } else {
    await setDoc(doc(db, 'staffProfiles', id), {
      userId: id,
      displayName: clamp(params.displayName, 120),
      email: clamp(params.email, 160),
      role: params.role,
      linkedRecordId: clamp(params.linkedRecordId, 128),
      active: params.active,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
}

// ---------------------------------------------------------
// Explicit One-Time Starter Seed (Strictly <= 10 docs)
// ---------------------------------------------------------
export async function seedStarterSchoolData(): Promise<void> {
  const uid = requireUid();
  const today = todayIso();
  const month = currentYearMonth();
  const configRef = doc(db, 'schoolSettings', 'config');
  const existing = await getDoc(configRef).catch(() => null);
  if (existing?.exists() && (existing.data() as Partial<SchoolConfig>).seeded) return;

  const b1 = writeBatch(db);
  b1.set(configRef, { ...DEFAULT_SCHOOL_CONFIG, seeded: true, updatedAt: serverTimestamp() });
  b1.set(doc(db, 'classes', 'cls_kg'), {
    name: 'KG',
    level: 'KG',
    section: 'A',
    roomNumber: 'Room KG-1',
    teacherId: 'tch_seed_01',
    teacherName: 'Hodan Warsame',
    monthlyTuition: 20,
    currency: 'USD',
    capacity: 25,
    academicYear: '2026-2027',
    ownerId: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  b1.set(doc(db, 'classes', 'cls_class_4'), {
    name: 'Class 4',
    level: 'Primary',
    section: 'A',
    roomNumber: 'Room 4A',
    teacherId: 'tch_seed_01',
    teacherName: 'Hodan Warsame',
    monthlyTuition: 28,
    currency: 'USD',
    capacity: 35,
    academicYear: '2026-2027',
    ownerId: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  b1.set(doc(db, 'classes', 'cls_class_8'), {
    name: 'Class 8',
    level: 'Primary',
    section: 'A',
    roomNumber: 'Room 8A',
    teacherId: 'tch_seed_01',
    teacherName: 'Hodan Warsame',
    monthlyTuition: 38,
    currency: 'USD',
    capacity: 35,
    academicYear: '2026-2027',
    ownerId: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  b1.set(doc(db, 'teachers', 'tch_seed_01'), {
    teacherCode: 'TCH-001',
    fullName: 'Hodan Warsame',
    gender: 'Female',
    phone: '+252 63 411 2200',
    email: 'hodan@ikhlaasschool.edu',
    address: 'Hargeisa, Somaliland',
    qualifications: 'B.Ed Primary Education',
    subjectNames: ['Mathematics', 'English', 'Islamic Studies'],
    assignedClassIds: ['cls_kg', 'cls_class_4', 'cls_class_8'],
    employmentDate: '2025-09-01',
    status: 'Active',
    authUid: '',
    ownerId: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await b1.commit();

  const b2 = writeBatch(db);
  b2.set(doc(db, 'parents', 'par_seed_01'), {
    fullName: 'Mohamed Hassan Ali',
    relationship: 'Father',
    phone: '+252 63 422 1901',
    altPhone: '',
    email: 'mhassan@example.com',
    address: '26 June District, Hargeisa',
    authUid: '',
    primaryContact: true,
    notifyAttendance: true,
    notifyFees: true,
    notifyMessages: true,
    active: true,
    studentIds: ['stu_seed_01', 'stu_seed_02'],
    ownerId: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  b2.set(doc(db, 'students', 'stu_seed_01'), {
    studentCode: 'IKH-2026-001',
    fullName: 'Ayaan Mohamed Hassan',
    gender: 'Female',
    dateOfBirth: '2021-04-12',
    photoUrl: '',
    level: 'KG',
    classId: 'cls_kg',
    className: 'KG',
    section: 'A',
    academicYear: '2026-2027',
    guardianName: 'Mohamed Hassan Ali',
    guardianPhone: '+252 63 422 1901',
    emergencyContact: '+252 63 422 1901',
    address: '26 June District, Hargeisa',
    enrollmentDate: '2026-09-01',
    monthlyFee: 20,
    discountAmount: 0,
    currency: 'USD',
    status: 'Active',
    parentIds: [],
    ownerId: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  b2.set(doc(db, 'students', 'stu_seed_02'), {
    studentCode: 'IKH-2026-002',
    fullName: 'Abdirahman Mohamed Hassan',
    gender: 'Male',
    dateOfBirth: '2016-08-22',
    photoUrl: '',
    level: 'Primary',
    classId: 'cls_class_4',
    className: 'Class 4',
    section: 'A',
    academicYear: '2026-2027',
    guardianName: 'Mohamed Hassan Ali',
    guardianPhone: '+252 63 422 1901',
    emergencyContact: '+252 63 422 1901',
    address: '26 June District, Hargeisa',
    enrollmentDate: '2026-09-01',
    monthlyFee: 28,
    discountAmount: 3,
    currency: 'USD',
    status: 'Active',
    parentIds: [],
    ownerId: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  b2.set(doc(db, 'invoices', 'inv_seed_01'), {
    invoiceNumber: `INV-${month.replace('-', '')}-0001`,
    studentId: 'stu_seed_02',
    studentName: 'Abdirahman Mohamed Hassan',
    studentCode: 'IKH-2026-002',
    className: 'Class 4',
    level: 'Primary',
    billingMonth: month,
    feeType: 'Tuition',
    description: `Monthly tuition (${month})`,
    currency: 'USD',
    amountDue: 28,
    discount: 3,
    netAmount: 25,
    amountPaid: 0,
    balance: 25,
    dueDate: today,
    status: 'Unpaid',
    ownerId: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  b2.set(doc(db, 'announcements', 'ann_seed_01'), {
    title: 'Welcome to Term 2 — IKHLAAS SCHOOL',
    body: 'Classes resume Saturday at 7:30 AM sharp. Parents may view daily attendance and message teachers directly through the Parent Portal.',
    audience: 'Everyone',
    targetClassId: '',
    targetClassName: '',
    authorName: 'School Administration',
    ownerId: uid,
    createdAt: serverTimestamp(),
  });
  await b2.commit();
}
