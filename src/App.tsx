import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { Plus, RefreshCw } from 'lucide-react';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, db } from './lib/firebase';
import {
  fetchAllSchoolData,
  markNotificationRead,
  seedStarterSchoolData,
  subscribeConversations,
} from './lib/schoolService';
import { AppLanguage, getSavedLanguage, isRtl, saveLanguage, t } from './lib/i18n';
import {
  Announcement,
  AppNotification,
  AttendanceSheet,
  AuditLog,
  Conversation,
  DEFAULT_SCHOOL_CONFIG,
  Examination,
  ExamResult,
  Expense,
  Invoice,
  LearningMaterial,
  NavSection,
  ParentRecord,
  Payment,
  ROLE_ALLOWED_SECTIONS,
  SchoolClass,
  SchoolConfig,
  StaffProfile,
  StaffRole,
  Student,
  Subject,
  TeacherRecord,
  TimetableSlot,
} from './types/school';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SignInView, UnauthorizedView } from './components/AuthGate';
import { Layout } from './components/Layout';
import { DashboardView } from './components/views/DashboardView';
import { ParentPortalView } from './components/views/ParentPortalView';
import { StudentsView } from './components/views/StudentsView';
import { ParentsView } from './components/views/ParentsView';
import { TeachersView } from './components/views/TeachersView';
import { ClassesView } from './components/views/ClassesView';
import { AttendanceView } from './components/views/AttendanceView';
import { ExaminationsView } from './components/views/ExaminationsView';
import { TimetableView } from './components/views/TimetableView';
import { LibraryView } from './components/views/LibraryView';
import { FinanceView } from './components/views/FinanceView';
import { MessagingView } from './components/views/MessagingView';
import { AnnouncementsView } from './components/views/AnnouncementsView';
import { ReportsView } from './components/views/ReportsView';
import { AuditLogsView } from './components/views/AuditLogsView';
import { SettingsView } from './components/views/SettingsView';

const SECTION_BREADCRUMB: Record<NavSection, string> = {
  dashboard: 'IKHLAAS PRIMARY, INTERMEDIATE & KG SCHOOL / Overview',
  students: 'IKHLAAS PRIMARY, INTERMEDIATE & KG SCHOOL / Registry',
  parents: 'IKHLAAS PRIMARY, INTERMEDIATE & KG SCHOOL / Families',
  teachers: 'IKHLAAS PRIMARY, INTERMEDIATE & KG SCHOOL / Faculty',
  classes: 'IKHLAAS PRIMARY, INTERMEDIATE & KG SCHOOL / Academics',
  attendance: 'IKHLAAS PRIMARY, INTERMEDIATE & KG SCHOOL / Daily Roll Call',
  examinations: 'IKHLAAS PRIMARY, INTERMEDIATE & KG SCHOOL / Assessments',
  timetable: 'IKHLAAS PRIMARY, INTERMEDIATE & KG SCHOOL / Schedule',
  library: 'IKHLAAS PRIMARY, INTERMEDIATE & KG SCHOOL / Resources',
  finance: 'IKHLAAS PRIMARY, INTERMEDIATE & KG SCHOOL / Accounts',
  messages: 'IKHLAAS PRIMARY, INTERMEDIATE & KG SCHOOL / Communications',
  announcements: 'IKHLAAS PRIMARY, INTERMEDIATE & KG SCHOOL / Notices',
  reports: 'IKHLAAS PRIMARY, INTERMEDIATE & KG SCHOOL / Exports',
  audit: 'IKHLAAS PRIMARY, INTERMEDIATE & KG SCHOOL / Security',
  settings: 'IKHLAAS PRIMARY, INTERMEDIATE & KG SCHOOL / System',
};

function SchoolApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [role, setRole] = useState<StaffRole>('Teacher');

  const [lang, setLang] = useState<AppLanguage>(() => getSavedLanguage());
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [enrollSignal, setEnrollSignal] = useState(0);

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [parents, setParents] = useState<ParentRecord[]>([]);
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);
  const [attendance, setAttendance] = useState<AttendanceSheet[]>([]);
  const [examinations, setExaminations] = useState<Examination[]>([]);
  const [examResults, setExamResults] = useState<ExamResult[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [timetables, setTimetables] = useState<TimetableSlot[]>([]);
  const [materials, setMaterials] = useState<LearningMaterial[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [config, setConfig] = useState<SchoolConfig>(DEFAULT_SCHOOL_CONFIG);

  const [toast, setToast] = useState<{ msg: string; tone: 'success' | 'error' } | null>(null);

  const isSuperAdmin = role === 'Super Admin';
  const isAdmin = role === 'Super Admin' || role === 'School Administrator';
  const isFinance = isAdmin || role === 'Accountant';
  const canEditAcademics = isAdmin || role === 'Teacher';
  const actorName = user?.displayName || user?.email || 'User';

  const notify = useCallback((msg: string, tone: 'success' | 'error' = 'success') => {
    setToast({ msg, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 3600);
  }, []);

  const handleLangChange = (next: AppLanguage) => {
    setLang(next);
    saveLanguage(next);
  };

  useEffect(() => {
    document.documentElement.dir = isRtl(lang) ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [lang]);

  const handleNavigate = useCallback(
    (section: NavSection) => {
      const allowed = ROLE_ALLOWED_SECTIONS[role];
      if (allowed.includes(section)) {
        setActiveSection(section);
      } else {
        setActiveSection(allowed[0] || 'dashboard');
      }
    },
    [role]
  );

  const loadSchoolData = useCallback(async () => {
    if (!user) return;
    setDataLoading(true);
    setDataError(null);
    try {
      const data = await fetchAllSchoolData(role, user.uid);
      setClasses(data.classes);
      setSubjects(data.subjects);
      setStudents(data.students);
      setParents(data.parents);
      setTeachers(data.teachers);
      setAttendance(data.attendance);
      setExaminations(data.examinations);
      setExamResults(data.examResults);
      setInvoices(data.invoices);
      setPayments(data.payments);
      setExpenses(data.expenses);
      setAnnouncements(data.announcements);
      setNotifications(data.notifications);
      setTimetables(data.timetables);
      setMaterials(data.materials);
      setAuditLogs(data.auditLogs);
      setConfig(data.config);
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Unable to load school records.';
      let friendly = raw;
      try {
        const parsed = JSON.parse(raw) as { error?: string };
        if (parsed.error) friendly = parsed.error;
      } catch {
        // keep raw message
      }
      setDataError(friendly);
    } finally {
      setDataLoading(false);
    }
  }, [role, user]);

  // Auth & 5-role RBAC resolution
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setAuthorized(false);
        setRole('Teacher');
        setConversations([]);
        setAuthReady(true);
        return;
      }

      try {
        if (currentUser.emailVerified && currentUser.email === BOOTSTRAPPED_ADMIN_EMAIL) {
          setRole('Super Admin');
          setAuthorized(true);
        } else {
          const [adminSnap, staffSnap] = await Promise.all([
            getDoc(doc(db, 'admins', currentUser.uid)).catch(() => null),
            getDoc(doc(db, 'staffProfiles', currentUser.uid)).catch(() => null),
          ]);
          if (adminSnap?.exists()) {
            setRole('Super Admin');
            setAuthorized(true);
          } else if (staffSnap?.exists() && (staffSnap.data() as StaffProfile).active) {
            const prof = staffSnap.data() as StaffProfile;
            setRole(prof.role);
            setAuthorized(true);
          } else {
            setAuthorized(false);
          }
        }
      } catch {
        setAuthorized(false);
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  // Load dataset once authorized
  useEffect(() => {
    if (authReady && user && authorized) {
      if (!ROLE_ALLOWED_SECTIONS[role].includes(activeSection)) {
        setActiveSection('dashboard');
      }
      void loadSchoolData();
    }
  }, [authReady, user, authorized, role, loadSchoolData, activeSection]);

  // Real-time conversations subscription
  useEffect(() => {
    if (!authReady || !user || !authorized) return;
    if (!ROLE_ALLOWED_SECTIONS[role].includes('messages')) return;
    const unsub = subscribeConversations(user.uid, isAdmin, setConversations);
    return () => unsub();
  }, [authReady, user, authorized, role, isAdmin]);

  const unreadMessagesCount = useMemo(
    () =>
      conversations.reduce(
        (sum, c) => sum + (role === 'Parent' ? c.unreadByParent || 0 : c.unreadByTeacher || 0),
        0
      ),
    [conversations, role]
  );

  const handleMarkNotificationRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    try {
      await markNotificationRead(id);
    } catch {
      // ignore non-critical error
    }
  };

  const handleSeedData = async () => {
    setSeeding(true);
    try {
      await seedStarterSchoolData();
      await loadSchoolData();
      notify('Starter records loaded for Ikhlaas School (KG, Class 4, Class 8).');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load starter data.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleQuickEnroll = () => {
    setActiveSection('students');
    setEnrollSignal((n) => n + 1);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center">
        <div className="text-sm font-medium text-[#0B2A52]">Loading Ikhlaas School…</div>
      </div>
    );
  }

  if (!user) {
    return <SignInView />;
  }

  if (!authorized) {
    return <UnauthorizedView user={user} />;
  }

  const pageTitle =
    role === 'Parent' && activeSection === 'dashboard'
      ? t(lang, 'nav_portal')
      : t(lang, `nav_${activeSection}` as Parameters<typeof t>[1]);

  const headerAction =
    activeSection === 'dashboard' && isAdmin ? (
      <button
        type="button"
        onClick={handleQuickEnroll}
        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" />
        {t(lang, 'enrollStudent')}
      </button>
    ) : (
      <button
        type="button"
        onClick={() => void loadSchoolData()}
        disabled={dataLoading}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#18221D] bg-white border border-[#DCE2DE] hover:bg-[#F5F7F6] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${dataLoading ? 'animate-spin' : ''}`} />
        {t(lang, 'refresh')}
      </button>
    );

  return (
    <Layout
      activeSection={activeSection}
      onNavigate={handleNavigate}
      user={user}
      role={role}
      config={config}
      lang={lang}
      onLangChange={handleLangChange}
      notifications={notifications}
      unreadMessagesCount={unreadMessagesCount}
      onMarkNotificationRead={handleMarkNotificationRead}
      pageTitle={pageTitle}
      pageBreadcrumb={SECTION_BREADCRUMB[activeSection]}
      headerAction={headerAction}
      onSignOut={() => void signOut(auth)}
    >
      {dataError && (
        <div className="mb-5 p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex flex-wrap items-center justify-between gap-3 text-xs text-[#991B1B]">
          <span>{dataError}</span>
          <button
            type="button"
            onClick={() => void loadSchoolData()}
            className="font-semibold underline cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {dataLoading && students.length === 0 && classes.length === 0 ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-[112px] bg-white border border-[#E4E8E6] rounded-xl animate-pulse"
              />
            ))}
          </div>
          <div className="h-[320px] bg-white border border-[#E4E8E6] rounded-xl animate-pulse" />
        </div>
      ) : (
        <>
          {activeSection === 'dashboard' && role === 'Parent' && (
            <ParentPortalView
              childrenList={students}
              classes={classes}
              teachers={teachers}
              attendance={attendance}
              results={examResults}
              invoices={invoices}
              payments={payments}
              announcements={announcements}
              config={config}
              onNavigate={handleNavigate}
            />
          )}

          {activeSection === 'dashboard' && role !== 'Parent' && (
            <DashboardView
              classes={classes}
              students={students}
              parents={parents}
              teachers={teachers}
              attendance={attendance}
              invoices={invoices}
              payments={payments}
              expenses={expenses}
              auditLogs={auditLogs}
              config={config}
              lang={lang}
              isAdmin={isAdmin}
              seeding={seeding}
              onSeedData={handleSeedData}
              onNavigate={handleNavigate}
              onQuickEnroll={handleQuickEnroll}
            />
          )}

          {activeSection === 'students' && (
            <StudentsView
              classes={classes}
              students={students}
              config={config}
              actorName={actorName}
              actorRole={role}
              canManage={isAdmin}
              openEnrollSignal={enrollSignal}
              onRefresh={loadSchoolData}
              onNotify={notify}
            />
          )}

          {activeSection === 'parents' && (
            <ParentsView
              parents={parents}
              students={students}
              actorName={actorName}
              actorRole={role}
              canManage={isAdmin}
              onRefresh={loadSchoolData}
              onNotify={notify}
            />
          )}

          {activeSection === 'teachers' && (
            <TeachersView
              teachers={teachers}
              classes={classes}
              actorName={actorName}
              actorRole={role}
              canManage={isAdmin}
              onRefresh={loadSchoolData}
              onNotify={notify}
            />
          )}

          {activeSection === 'classes' && (
            <ClassesView
              classes={classes}
              subjects={subjects}
              teachers={teachers}
              students={students}
              config={config}
              canManage={isAdmin}
              onRefresh={loadSchoolData}
              onNotify={notify}
            />
          )}

          {activeSection === 'attendance' && (
            <AttendanceView
              classes={classes}
              students={students}
              parents={parents}
              attendance={attendance}
              config={config}
              markedBy={actorName}
              actorRole={role}
              canEdit={canEditAcademics}
              onRefresh={loadSchoolData}
              onNotify={notify}
            />
          )}

          {activeSection === 'examinations' && (
            <ExaminationsView
              examinations={examinations}
              examResults={examResults}
              classes={classes}
              subjects={subjects}
              students={students}
              config={config}
              canEdit={canEditAcademics}
              onRefresh={loadSchoolData}
              onNotify={notify}
            />
          )}

          {activeSection === 'timetable' && (
            <TimetableView
              slots={timetables}
              classes={classes}
              teachers={teachers}
              canManage={isAdmin}
              onRefresh={loadSchoolData}
              onNotify={notify}
            />
          )}

          {activeSection === 'library' && (
            <LibraryView
              materials={materials}
              classes={classes}
              uploadedBy={actorName}
              canManage={canEditAcademics}
              onRefresh={loadSchoolData}
              onNotify={notify}
            />
          )}

          {activeSection === 'finance' && (
            <FinanceView
              students={students}
              invoices={invoices}
              payments={payments}
              expenses={expenses}
              config={config}
              canManage={isFinance}
              isAdmin={isAdmin}
              recordedBy={actorName}
              actorRole={role}
              onRefresh={loadSchoolData}
              onNotify={notify}
            />
          )}

          {activeSection === 'messages' && (
            <MessagingView
              conversations={conversations}
              students={students}
              parents={parents}
              teachers={teachers}
              currentUid={user.uid}
              currentName={actorName}
              role={role}
              onNotify={notify}
            />
          )}

          {activeSection === 'announcements' && (
            <AnnouncementsView
              announcements={announcements}
              classes={classes}
              authorName={actorName}
              canPublish={canEditAcademics}
              onRefresh={loadSchoolData}
              onNotify={notify}
            />
          )}

          {activeSection === 'reports' && (
            <ReportsView
              students={students}
              parents={parents}
              teachers={teachers}
              classes={classes}
              attendance={attendance}
              examResults={examResults}
              invoices={invoices}
              payments={payments}
              expenses={expenses}
            />
          )}

          {activeSection === 'audit' && <AuditLogsView logs={auditLogs} />}

          {activeSection === 'settings' && (
            <SettingsView
              config={config}
              isSuperAdmin={isSuperAdmin}
              actorName={actorName}
              actorRole={role}
              seeding={seeding}
              onSeedData={handleSeedData}
              onRefresh={loadSchoolData}
              onNotify={notify}
            />
          )}
        </>
      )}

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-lg text-xs font-semibold shadow-lg border no-print ${
            toast.tone === 'error'
              ? 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]'
              : 'bg-[#0B2A52] text-white border-[#F38B21]/60'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </Layout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SchoolApp />
    </ErrorBoundary>
  );
}
