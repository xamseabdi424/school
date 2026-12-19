import { ReactNode, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Award,
  Bell,
  BookOpen,
  CalendarCheck2,
  Clock,
  FileSpreadsheet,
  FolderOpen,
  GraduationCap,
  History,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Settings,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  AppNotification,
  NavSection,
  ROLE_ALLOWED_SECTIONS,
  SCHOOL_LOGO_URL,
  SchoolConfig,
  StaffRole,
} from '../types/school';
import { AppLanguage, t, TranslationKey } from '../lib/i18n';
import { formatTimestampDateTime } from '../lib/format';

interface LayoutProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  user: User;
  role: StaffRole;
  config: SchoolConfig;
  lang: AppLanguage;
  onLangChange: (lang: AppLanguage) => void;
  notifications: AppNotification[];
  unreadMessagesCount: number;
  onMarkNotificationRead: (id: string) => void;
  pageTitle: string;
  pageBreadcrumb: string;
  headerAction?: ReactNode;
  onSignOut: () => void;
  children: ReactNode;
}

interface NavItemDef {
  id: NavSection;
  labelKey: TranslationKey;
  icon: typeof LayoutDashboard;
}

const NAV_GROUPS: Array<{ titleKey: TranslationKey; items: NavItemDef[] }> = [
  {
    titleKey: 'groupCore',
    items: [
      { id: 'dashboard', labelKey: 'nav_dashboard', icon: LayoutDashboard },
      { id: 'students', labelKey: 'nav_students', icon: Users },
      { id: 'parents', labelKey: 'nav_parents', icon: UserCheck },
      { id: 'teachers', labelKey: 'nav_teachers', icon: GraduationCap },
      { id: 'classes', labelKey: 'nav_classes', icon: BookOpen },
    ],
  },
  {
    titleKey: 'groupAcademics',
    items: [
      { id: 'attendance', labelKey: 'nav_attendance', icon: CalendarCheck2 },
      { id: 'examinations', labelKey: 'nav_examinations', icon: Award },
      { id: 'timetable', labelKey: 'nav_timetable', icon: Clock },
      { id: 'library', labelKey: 'nav_library', icon: FolderOpen },
    ],
  },
  {
    titleKey: 'groupFinanceComms',
    items: [
      { id: 'finance', labelKey: 'nav_finance', icon: Wallet },
      { id: 'messages', labelKey: 'nav_messages', icon: MessageSquare },
      { id: 'announcements', labelKey: 'nav_announcements', icon: Megaphone },
    ],
  },
  {
    titleKey: 'groupSystem',
    items: [
      { id: 'reports', labelKey: 'nav_reports', icon: FileSpreadsheet },
      { id: 'audit', labelKey: 'nav_audit', icon: History },
      { id: 'settings', labelKey: 'nav_settings', icon: Settings },
    ],
  },
];

export function Layout({
  activeSection,
  onNavigate,
  user,
  role,
  config,
  lang,
  onLangChange,
  notifications,
  unreadMessagesCount,
  onMarkNotificationRead,
  pageTitle,
  pageBreadcrumb,
  headerAction,
  onSignOut,
  children,
}: LayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const allowed = new Set(ROLE_ALLOWED_SECTIONS[role]);
  const unreadNotifs = notifications.filter((n) => !n.read);

  const handleNav = (section: NavSection) => {
    onNavigate(section);
    setMobileOpen(false);
    setNotifOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-e border-[#E2E7EE]">
      {/* Brand */}
      <div className="h-[72px] px-4 flex items-center justify-between gap-2.5 border-b border-[#EDF1F6] shrink-0">
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className="flex items-center gap-2.5 text-start min-w-0 cursor-pointer"
        >
          <img
            src={SCHOOL_LOGO_URL}
            alt="IKHLAAS PRIMARY, INTERMEDIATE & KG SCHOOL logo"
            className="w-11 h-11 rounded-full object-contain bg-white border border-[#F38B21]/60 p-0.5 shrink-0"
          />
          <div className="min-w-0">
            <div className="font-display text-[13px] font-extrabold tracking-tight text-[#0B2A52] leading-tight truncate">
              {t(lang, 'brandName')}
            </div>
            <div className="text-[10px] font-semibold text-[#F38B21] leading-tight mt-0.5 truncate">
              {t(lang, 'brandSubtitle')}
            </div>
            <div className="text-[10px] text-[#64748B] leading-tight truncate">
              {config.academicYear} · {config.currentTerm}
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-md text-[#526071] hover:bg-[#F3F5F8]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation groups */}
      <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter((i) => allowed.has(i.id));
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.titleKey}>
              <div className="px-3 mb-1.5 text-[11px] font-semibold text-[#758498]">
                {t(lang, group.titleKey)}
              </div>
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  const label =
                    role === 'Parent' && item.id === 'dashboard'
                      ? t(lang, 'nav_portal')
                      : t(lang, item.labelKey);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNav(item.id)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#0B2A52] text-white'
                          : 'text-[#475569] hover:text-[#0B2A52] hover:bg-[#EEF3F9]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#F38B21]' : ''}`} />
                        <span className="truncate">{label}</span>
                      </span>
                      {item.id === 'messages' && unreadMessagesCount > 0 && (
                        <span className="font-mono text-[11px] font-bold text-[#F38B21] tabular-nums">
                          {unreadMessagesCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Account footer */}
      <div className="px-4 py-3.5 border-t border-[#EDF0EE] flex items-center gap-2.5 shrink-0">
        {user.photoURL ? (
          <img
            src={user.photoURL}
            alt={user.displayName || 'User'}
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-full object-cover border border-[#E2E6E4] shrink-0"
          />
        ) : (
          <div className="w-8 h-8 rounded-full bg-[#EEF3F9] text-[#0B2A52] border border-[#CBD6E6] text-xs font-bold flex items-center justify-center shrink-0">
            {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold text-[#0F1F35] truncate">
            {user.displayName || user.email}
          </div>
          <div className="text-[11px] text-[#64748B] truncate">{role}</div>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          title={t(lang, 'signOut')}
          aria-label={t(lang, 'signOut')}
          className="p-1.5 rounded-md text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors cursor-pointer shrink-0"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F4F6F9]">
      <aside className="hidden lg:block w-[256px] shrink-0 sticky top-0 h-screen no-print">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-[#071C38]/45"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-[268px] max-w-[84vw] h-full shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-[72px] px-4 sm:px-6 lg:px-8 bg-white border-b border-[#E2E7EE] flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden w-9 h-9 rounded-lg flex items-center justify-center text-[#334155] hover:bg-[#F1F5F9] shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-[#64748B] truncate">
                {pageBreadcrumb}
              </div>
              <h1 className="font-display text-lg font-bold text-[#0B2A52] leading-tight truncate">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 relative">
            {/* Language Switcher EN | SO | AR */}
            <div className="flex items-center p-0.5 bg-[#EEF2F6] rounded-lg">
              {(
                [
                  { code: 'en', label: 'EN' },
                  { code: 'so', label: 'SO' },
                  { code: 'ar', label: 'ع' },
                ] as Array<{ code: AppLanguage; label: string }>
              ).map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => onLangChange(item.code)}
                  title={item.code === 'ar' ? 'العربية' : item.code === 'so' ? 'Somali' : 'English'}
                  className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                    lang === item.code
                      ? 'bg-white text-[#0B2A52] shadow-xs'
                      : 'text-[#526071] hover:text-[#0B2A52]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Real Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label={t(lang, 'notifications')}
                className="relative w-9 h-9 rounded-lg flex items-center justify-center text-[#475569] hover:bg-[#F1F5F9] border border-[#E2E7EE] cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifs.length > 0 && (
                  <span className="absolute -top-1 -end-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F38B21] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadNotifs.length > 9 ? '9+' : unreadNotifs.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute end-0 mt-2 w-80 max-w-[90vw] bg-white border border-[#D6DEE8] rounded-xl shadow-lg overflow-hidden z-50">
                  <div className="px-4 py-3 border-b border-[#EDF1F6] flex items-center justify-between">
                    <span className="font-display text-xs font-bold text-[#0B2A52]">
                      {t(lang, 'notifications')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-[11px] text-[#64748B] hover:text-[#0B2A52] cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#F1F5F9]">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-[#64748B]">
                        {t(lang, 'noNotifications')}
                      </div>
                    ) : (
                      notifications.slice(0, 12).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (!n.read) onMarkNotificationRead(n.id);
                          }}
                          className={`w-full text-left px-4 py-3 hover:bg-[#F8FAFC] transition-colors cursor-pointer ${
                            !n.read ? 'bg-[#EEF3F9]/70' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-semibold text-[#0F1F35]">{n.title}</span>
                            <span className="text-[10px] text-[#758498] shrink-0">
                              {formatTimestampDateTime(n.createdAt)}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#526071] mt-0.5 line-clamp-2">{n.body}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {headerAction}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
