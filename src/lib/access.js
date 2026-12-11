export const ROLE_MENU = {
  manager: ['dashboard','classes','timetable','students','enrollments','payments','finance','requests','attendance','scores','timekeeping','staff','master','leads','remind','reports','audit'],
  enroll: ['dashboard', 'students', 'classes', 'enrollments', 'requests', 'timetable', 'leads', 'remind'],
  accountant: ['dashboard', 'payments', 'finance', 'enrollments', 'remind', 'reports'],
  teacher: ['dashboard', 'timetable', 'attendance', 'scores'],
  // Chủ trung tâm: chỉ xem số liệu, mọi thao tác ghi đều bị chặn (xem store.jsx → commit)
  owner: ['dashboard', 'classes', 'timetable', 'students', 'enrollments', 'payments', 'finance', 'reports', 'leads', 'audit'],
};
export const canPage = (user, page) => (ROLE_MENU[user?.role] || []).includes(page === 'class' ? 'classes' : page);
