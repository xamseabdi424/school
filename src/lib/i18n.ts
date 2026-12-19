export type AppLanguage = 'en' | 'so' | 'ar';

const EN = {
  brandName: 'IKHLAAS SCHOOL',
  brandSubtitle: 'Primary, Intermediate & KG',
  groupCore: 'Core',
  groupAcademics: 'Academics',
  groupFinanceComms: 'Finance & Comms',
  groupSystem: 'System',
  nav_dashboard: 'Dashboard',
  nav_students: 'Students',
  nav_parents: 'Parents',
  nav_teachers: 'Teachers',
  nav_classes: 'Classes & Subjects',
  nav_attendance: 'Attendance',
  nav_examinations: 'Examinations',
  nav_timetable: 'Timetable',
  nav_library: 'Study Materials',
  nav_finance: 'Fees & Finance',
  nav_messages: 'Messages',
  nav_announcements: 'Announcements',
  nav_reports: 'Reports',
  nav_audit: 'Audit Logs',
  nav_settings: 'Settings',
  nav_portal: 'Parent Portal',
  enrollStudent: 'Enroll Student',
  refresh: 'Refresh',
  signOut: 'Sign Out',
  search: 'Search…',
  notifications: 'Notifications',
  markAllRead: 'Mark all read',
  noNotifications: 'No notifications yet.',
  save: 'Save',
  cancel: 'Cancel',
  delete: 'Delete',
  edit: 'Edit',
  print: 'Print',
  exportCsv: 'Export Excel/CSV',
  totalStudents: 'Total Students',
  totalTeachers: 'Total Teachers',
  totalParents: 'Total Parents',
  totalClasses: 'Total Classes',
  presentToday: 'Present Today',
  absentToday: 'Absent Today',
  lateToday: 'Late Today',
  feeCollections: 'Fee Collections',
  outstandingFees: 'Outstanding Fees',
  monthlyExpenses: 'Expenses',
  recentPayments: 'Recent Payments',
  recentRegistrations: 'Recent Registrations',
  recentActivities: 'Recent Activities',
} as const;

export type TranslationKey = keyof typeof EN;

const SO: Record<TranslationKey, string> = {
  brandName: 'DUGSIGA IKHLAAS',
  brandSubtitle: 'Hoose, Dhexe & KG',
  groupCore: 'Aasaasiga',
  groupAcademics: 'Waxbarashada',
  groupFinanceComms: 'Maaliyadda & Xidhiidhka',
  groupSystem: 'Nidaamka',
  nav_dashboard: 'Guudmar',
  nav_students: 'Ardayda',
  nav_parents: 'Waalidiinta',
  nav_teachers: 'Macallimiinta',
  nav_classes: 'Fasallada & Maadooyinka',
  nav_attendance: 'Xaadiriska',
  nav_examinations: 'Imtixaannada',
  nav_timetable: 'Jadwalka',
  nav_library: 'Maktabadda',
  nav_finance: 'Lacagaha & Maaliyadda',
  nav_messages: 'Farriimaha',
  nav_announcements: 'Ogeysiisyada',
  nav_reports: 'Warbixinnada',
  nav_audit: 'Diiwaanka Hawlaha',
  nav_settings: 'Dejinta',
  nav_portal: 'Bogga Waalidka',
  enrollStudent: 'Diiwaangeli Arday',
  refresh: 'Cusbooneysii',
  signOut: 'Ka Bax',
  search: 'Raadi…',
  notifications: 'Ogeysiisyo',
  markAllRead: 'Dhammaan akhri',
  noNotifications: 'Weli ma jiraan ogeysiisyo.',
  save: 'Kaydi',
  cancel: 'Jooji',
  delete: 'Tirtir',
  edit: 'Wax ka beddel',
  print: 'Daabac',
  exportCsv: 'Soo dejiso Excel/CSV',
  totalStudents: 'Wadarta Ardayda',
  totalTeachers: 'Macallimiinta',
  totalParents: 'Waalidiinta',
  totalClasses: 'Fasallada',
  presentToday: 'Maanta Jooga',
  absentToday: 'Maanta Maqan',
  lateToday: 'Soo Daahay',
  feeCollections: 'Lacagta la Ururiyay',
  outstandingFees: 'Lacagta Hadhsan',
  monthlyExpenses: 'Kharashyada',
  recentPayments: 'Lacag-bixinnadii Dambe',
  recentRegistrations: 'Diiwaangelintii Dambe',
  recentActivities: 'Hawlaha Dambe',
};

const AR: Record<TranslationKey, string> = {
  brandName: 'مدرسة الإخلاص',
  brandSubtitle: 'ابتدائي، إعدادي ورياض أطفال',
  groupCore: 'الأساسية',
  groupAcademics: 'الأكاديمية',
  groupFinanceComms: 'المالية والتواصل',
  groupSystem: 'النظام',
  nav_dashboard: 'لوحة التحكم',
  nav_students: 'الطلاب',
  nav_parents: 'أولياء الأمور',
  nav_teachers: 'المعلمون',
  nav_classes: 'الفصول والمواد',
  nav_attendance: 'الحضور والغياب',
  nav_examinations: 'الاختبارات',
  nav_timetable: 'الجدول الدراسي',
  nav_library: 'المواد الدراسية',
  nav_finance: 'الرسوم والمالية',
  nav_messages: 'الرسائل',
  nav_announcements: 'الإعلانات',
  nav_reports: 'التقارير',
  nav_audit: 'سجل العمليات',
  nav_settings: 'الإعدادات',
  nav_portal: 'بوابة ولي الأمر',
  enrollStudent: 'تسجيل طالب',
  refresh: 'تحديث',
  signOut: 'تسجيل الخروج',
  search: 'بحث…',
  notifications: 'الإشعارات',
  markAllRead: 'تحديد الكل كمقروء',
  noNotifications: 'لا توجد إشعارات بعد.',
  save: 'حفظ',
  cancel: 'إلغاء',
  delete: 'حذف',
  edit: 'تعديل',
  print: 'طباعة',
  exportCsv: 'تصدير Excel/CSV',
  totalStudents: 'إجمالي الطلاب',
  totalTeachers: 'المعلمون',
  totalParents: 'أولياء الأمور',
  totalClasses: 'الفصول',
  presentToday: 'الحاضرون اليوم',
  absentToday: 'الغائبون اليوم',
  lateToday: 'المتأخرون',
  feeCollections: 'الرسوم المحصلة',
  outstandingFees: 'الرسوم المتبقية',
  monthlyExpenses: 'المصروفات',
  recentPayments: 'أحدث المدفوعات',
  recentRegistrations: 'أحدث التسجيلات',
  recentActivities: 'أحدث الأنشطة',
};

export function t(lang: AppLanguage, key: TranslationKey): string {
  if (lang === 'so') return SO[key];
  if (lang === 'ar') return AR[key];
  return EN[key];
}

export function isRtl(lang: AppLanguage): boolean {
  return lang === 'ar';
}

export function getSavedLanguage(): AppLanguage {
  try {
    const val = window.localStorage.getItem('ikhlaas_lang');
    if (val === 'so' || val === 'ar') return val;
    return 'en';
  } catch {
    return 'en';
  }
}

export function saveLanguage(lang: AppLanguage): void {
  try {
    window.localStorage.setItem('ikhlaas_lang', lang);
  } catch {
    // ignore storage errors
  }
}
