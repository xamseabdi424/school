import { Timestamp } from 'firebase/firestore';

export type EducationLevel = 'KG' | 'Primary';
export type Division = 'KG' | 'Primary';
export type DivisionOrAll = 'All' | 'KG' | 'Primary';
export type CurrencyCode = 'USD' | 'SLSH';
export type Gender = 'Male' | 'Female';
export type StudentStatus = 'Active' | 'Inactive' | 'Graduated' | 'Transferred' | 'Archived';
export type AttendanceStatus = 'Present' | 'Absent' | 'Late' | 'Excused';
export type FeeType = 'Tuition' | 'Admission' | 'Examination' | 'Books' | 'Transport' | 'Uniform' | 'Other';
export type InvoiceStatus = 'Unpaid' | 'Partial' | 'Paid' | 'Waived';
export type PaymentMethod = 'Cash' | 'ZAAD' | 'EVC Plus' | 'Sahal' | 'eDahab' | 'Bank Transfer' | 'Card';
export type ExpenseMethod = 'Cash' | 'ZAAD' | 'EVC Plus' | 'Sahal' | 'eDahab' | 'Bank Transfer';
export type ExpenseCategory =
  | 'Salaries'
  | 'Utilities'
  | 'Supplies'
  | 'Maintenance'
  | 'Rent'
  | 'Transport'
  | 'Events'
  | 'Other';
export type ExpenseStatus = 'Approved' | 'Pending' | 'Paid';
export type StaffRole =
  | 'Super Admin'
  | 'School Administrator'
  | 'Teacher'
  | 'Accountant'
  | 'Parent';

export type NavSection =
  | 'dashboard'
  | 'students'
  | 'parents'
  | 'teachers'
  | 'classes'
  | 'attendance'
  | 'examinations'
  | 'timetable'
  | 'library'
  | 'finance'
  | 'messages'
  | 'announcements'
  | 'reports'
  | 'audit'
  | 'settings';

export const BLUEPRINT_LIMITS = {
  ID_REGEX: /^[a-zA-Z0-9_\-]+$/,
  EMAIL_REGEX: /^[^@\s]+@[^@\s]+\.[^@\s]+$/,
  ISO_DATE_REGEX: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  YEAR_MONTH_REGEX: /^[0-9]{4}-[0-9]{2}$/,
  ACADEMIC_YEAR_REGEX: /^[0-9]{4}-[0-9]{4}$/,
} as const;

export const FEE_TYPES: FeeType[] = [
  'Tuition',
  'Admission',
  'Examination',
  'Books',
  'Transport',
  'Uniform',
  'Other',
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'Cash',
  'ZAAD',
  'eDahab',
  'EVC Plus',
  'Sahal',
  'Bank Transfer',
  'Card',
];

export const EXPENSE_METHODS: ExpenseMethod[] = [
  'Cash',
  'ZAAD',
  'eDahab',
  'EVC Plus',
  'Sahal',
  'Bank Transfer',
];

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Salaries',
  'Utilities',
  'Supplies',
  'Maintenance',
  'Rent',
  'Transport',
  'Events',
  'Other',
];

export const DAYS_OF_WEEK = [
  'Saturday',
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
] as const;

export type DayOfWeek = (typeof DAYS_OF_WEEK)[number];

export interface GradingBand {
  grade: string;
  minPercent: number;
  remark: string;
}

export const DEFAULT_GRADING_SCALE: GradingBand[] = [
  { grade: 'A', minPercent: 90, remark: 'Excellent' },
  { grade: 'B', minPercent: 80, remark: 'Very Good' },
  { grade: 'C', minPercent: 70, remark: 'Good' },
  { grade: 'D', minPercent: 60, remark: 'Pass' },
  { grade: 'F', minPercent: 0, remark: 'Needs Improvement' },
];

export function calculateGrade(
  percent: number,
  scale: GradingBand[] = DEFAULT_GRADING_SCALE
): GradingBand {
  const sorted = [...scale].sort((a, b) => b.minPercent - a.minPercent);
  return sorted.find((b) => percent >= b.minPercent) || { grade: 'F', minPercent: 0, remark: 'Needs Improvement' };
}

export interface AdminRecord {
  id: string;
  email: string;
  displayName: string;
  addedBy: string;
  createdAt?: Timestamp | null;
}

export interface StaffProfile {
  id: string;
  userId: string;
  displayName: string;
  email: string;
  role: StaffRole;
  linkedRecordId: string;
  active: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SchoolClass {
  id: string;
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
  ownerId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Subject {
  id: string;
  name: string;
  code: string;
  classId: string;
  className: string;
  teacherId: string;
  teacherName: string;
  ownerId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Student {
  id: string;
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
  ownerId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ParentRecord {
  id: string;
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
  ownerId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface TeacherRecord {
  id: string;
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
  ownerId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface AttendanceSheet {
  id: string;
  classId: string;
  className: string;
  level: EducationLevel;
  date: string;
  records: Record<string, AttendanceStatus>;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  excusedCount: number;
  totalCount: number;
  notes: string;
  markedBy: string;
  ownerId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Examination {
  id: string;
  title: string;
  term: string;
  academicYear: string;
  classId: string;
  className: string;
  maxMarksPerSubject: number;
  startDate: string;
  status: 'Draft' | 'Published';
  ownerId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ExamResult {
  id: string;
  examId: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  classId: string;
  className: string;
  marks: Record<string, number>;
  totalMarks: number;
  maxTotal: number;
  percentage: number;
  grade: string;
  remark: string;
  published: boolean;
  ownerId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  className: string;
  level: EducationLevel;
  billingMonth: string;
  feeType: FeeType;
  description: string;
  currency: CurrencyCode;
  amountDue: number;
  discount: number;
  netAmount: number;
  amountPaid: number;
  balance: number;
  dueDate: string;
  status: InvoiceStatus;
  ownerId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Payment {
  id: string;
  receiptNumber: string;
  invoiceId: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  className: string;
  level: EducationLevel;
  currency: CurrencyCode;
  amount: number;
  method: PaymentMethod;
  reference: string;
  description: string;
  paidDate: string;
  recordedBy: string;
  ownerId: string;
  createdAt?: Timestamp | null;
}

export interface Expense {
  id: string;
  voucherNumber: string;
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
  ownerId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Conversation {
  id: string;
  studentId: string;
  studentName: string;
  classId: string;
  className: string;
  teacherId: string;
  teacherUid: string;
  teacherName: string;
  parentId: string;
  parentUid: string;
  parentName: string;
  participantUids: string[];
  subject: string;
  lastMessageText: string;
  lastMessageSenderUid: string;
  unreadByTeacher: number;
  unreadByParent: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderUid: string;
  senderName: string;
  senderRole: 'Teacher' | 'Parent' | 'Admin';
  category: 'General' | 'Academic' | 'Homework' | 'Attendance' | 'Behavior' | 'Exam';
  body: string;
  readByUids: string[];
  createdAt?: Timestamp | null;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  audience: 'All Parents' | 'All Teachers' | 'Selected Class' | 'Everyone';
  targetClassId: string;
  targetClassName: string;
  authorName: string;
  ownerId: string;
  createdAt?: Timestamp | null;
}

export interface AppNotification {
  id: string;
  recipientUid: string;
  targetRole: string;
  type: 'Attendance' | 'Fee' | 'Exam' | 'Message' | 'Announcement' | 'System';
  title: string;
  body: string;
  relatedId: string;
  read: boolean;
  ownerId: string;
  createdAt?: Timestamp | null;
}

export interface TimetableSlot {
  id: string;
  classId: string;
  className: string;
  day: DayOfWeek;
  startTime: string;
  endTime: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  room: string;
  ownerId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface LearningMaterial {
  id: string;
  title: string;
  description: string;
  classId: string;
  className: string;
  subjectName: string;
  resourceType: 'PDF Link' | 'Video' | 'Worksheet' | 'Slides' | 'Notes';
  resourceUrl: string;
  uploadedBy: string;
  ownerId: string;
  createdAt?: Timestamp | null;
}

export interface AuditLog {
  id: string;
  action: string;
  module: string;
  details: string;
  actorName: string;
  actorRole: string;
  ownerId: string;
  createdAt?: Timestamp | null;
}

export interface SchoolConfig {
  schoolName: string;
  motto: string;
  phone: string;
  email: string;
  address: string;
  academicYear: string;
  currentTerm: string;
  defaultCurrency: CurrencyCode;
  slshPerUsd: number;
  notifyOnAbsent: boolean;
  notifyOnLate: boolean;
  notifyOnFeeDue: boolean;
  gradingScale: GradingBand[];
  seeded: boolean;
  updatedAt?: Timestamp | null;
}

export const SCHOOL_LOGO_URL = '/assets/aistudio/WhatsApp_Image_2026-12-19_at_15.38.48_4fa92930.jpeg';

export const DEFAULT_SCHOOL_CONFIG: SchoolConfig = {
  schoolName: 'IKHLAAS PRIMARY, INTERMEDIATE & KG SCHOOL',
  motto: 'Learn more, Grow more',
  phone: '+252 63 400 0000',
  email: 'admin@ikhlaasschool.edu',
  address: 'Hargeisa, Somaliland',
  academicYear: '2026-2027',
  currentTerm: 'Term 2',
  defaultCurrency: 'USD',
  slshPerUsd: 8500,
  notifyOnAbsent: true,
  notifyOnLate: true,
  notifyOnFeeDue: true,
  gradingScale: DEFAULT_GRADING_SCALE,
  seeded: false,
};

export const ROLE_ALLOWED_SECTIONS: Record<StaffRole, NavSection[]> = {
  'Super Admin': [
    'dashboard',
    'students',
    'parents',
    'teachers',
    'classes',
    'attendance',
    'examinations',
    'timetable',
    'library',
    'finance',
    'messages',
    'announcements',
    'reports',
    'audit',
    'settings',
  ],
  'School Administrator': [
    'dashboard',
    'students',
    'parents',
    'teachers',
    'classes',
    'attendance',
    'examinations',
    'timetable',
    'library',
    'finance',
    'messages',
    'announcements',
    'reports',
    'audit',
  ],
  Teacher: [
    'dashboard',
    'students',
    'classes',
    'attendance',
    'examinations',
    'timetable',
    'library',
    'messages',
    'announcements',
  ],
  Accountant: [
    'dashboard',
    'students',
    'parents',
    'finance',
    'announcements',
    'reports',
    'audit',
  ],
  Parent: ['dashboard', 'messages', 'announcements', 'timetable', 'library'],
};
