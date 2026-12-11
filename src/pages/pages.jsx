import { useState } from 'react';
import { canPage } from '../lib/access.js';
import { CountUp } from '../fx.jsx';
import { paginate, useAsk, Btn, LinkBtn, Badge, Card, Note, H3, Bar, Meter, Table, In, Sel, Filter, Form, Fld } from '../ui.jsx';
import { useStore } from '../store.jsx';
import { R, U, CFG } from '../lib/rules.js';
import { by, vnd, dmy, TYPE, ROLE, reqDesc, enLabel, canViewClass, downloadXlsx, printReceipt, printResultSlips, printCertificate, readTableFile } from '../lib/util.js';
import { parseLeadRows } from '../lib/leads-import.js';
import { BulkShiftForm, DiscountForm, PlanForm, CancelForm, RescheduleForm, VoidForm, RefundForm, FinishForm, NewClassForm, ClassEditForm, ScheduleForm, EnrollForm, PayForm, ReserveForm, TransferForm, MakeupForm, RejectForm } from '../forms.jsx';
import { Icon } from '../icons.jsx';

export const Head = ({ title, children }) => (
  <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-4">
    <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-3">
      <span className="w-2 h-7 rounded-full bg-red-600 inline-block shadow-sm shadow-red-600/30" />
      <span>{title}</span>
    </h1>
    <div className="flex flex-wrap items-center gap-2">{children}</div>
  </div>
);
const Stu = ({ id }) => { const { db } = useStore(); const s = by(db, 'students', id); return <span className="font-semibold text-slate-800">{s.name} <small className="text-slate-400 font-normal">({s.code})</small></span>; };
const Muted = ({ children }) => <small className="text-slate-400">{children}</small>;
const statuses = (a) => a.map((s) => [s, s]);

/* ---------------- Tổng quan ---------------- */
/* ---------------- Việc cần làm hôm nay ---------------- */
const TONE = { rose: ['bg-rose-50 border-rose-200', 'bg-rose-500 text-white', 'text-rose-700'], amber: ['bg-amber-50 border-amber-200', 'bg-amber-500 text-white', 'text-amber-800'], sky: ['bg-sky-50 border-sky-200', 'bg-sky-500 text-white', 'text-sky-700'], slate: ['bg-slate-50 border-slate-200', 'bg-slate-500 text-white', 'text-slate-700'] };
function TodoCard({ db, user }) {
  const items = R.todo(db, user), [open, setOpen] = useState(null);
  return (
    <section data-testid="todo-card" className="page-in mb-6 rounded-3xl border border-slate-200/70 bg-white p-5 shadow-soft">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <H3><Icon name="list-check" className="text-red-600" /> Việc cần làm hôm nay {items.length > 0 && <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-sm text-white">{items.length}</span>}</H3>
        <span className="text-xs font-semibold text-slate-500">Cập nhật theo dữ liệu hiện tại · {dmy(U.today())}</span>
      </div>
      {!items.length ? <div className="rounded-2xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-700"><Icon name="circle-check" className="mr-1.5" /> Không còn việc tồn đọng. Mọi thứ đang ổn!</div> :
        <div className="grid gap-3 md:grid-cols-2">{items.map((it) => { const [box, dot, txt] = TONE[it.tone] || TONE.slate, isOpen = open === it.key; return (
          <div key={it.key} data-testid={`todo-${it.key}`} className={`rounded-2xl border p-3.5 ${box}`}>
            <div className="flex items-start gap-3">
              <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${dot}`}><Icon name={it.icon} /></span>
              <div className="min-w-0 flex-1">
                <div className={`font-extrabold ${txt}`}>{it.title} <span className="ml-1 rounded-full bg-white/80 px-2 py-0.5 text-xs">{it.count}</span></div>
                <div className="mt-0.5 text-xs text-slate-600">{it.sub}</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <a href={it.href} className="rounded-lg bg-white px-3 py-1 text-xs font-bold text-slate-800 shadow-sm hover:shadow">Xử lý ngay →</a>
                  {it.items.length > 0 && <button type="button" onClick={() => setOpen(isOpen ? null : it.key)} className="cursor-pointer rounded-lg px-2 py-1 text-xs font-bold text-slate-600 hover:bg-white/70">{isOpen ? 'Thu gọn' : 'Xem chi tiết'}</button>}
                </div>
                {isOpen && <ul className="mt-2 space-y-1 text-sm">{it.items.map((x, i) => <li key={i}><a href={x.href} className="text-slate-700 hover:underline">• {x.text}</a></li>)}{it.count > it.items.length && <li className="text-xs text-slate-500">…và {it.count - it.items.length} mục khác</li>}</ul>}
              </div>
            </div>
          </div>); })}</div>}
    </section>
  );
}

export function Dashboard() {
  const { db, user, openModal } = useStore();
  const today = U.today(), month = today.slice(0, 7);

  if (user.role === 'teacher') {
    const mine = db.sessions.filter((s) => s.teacherId === user.teacherId && s.date >= today).sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start)).slice(0, 8);
    const todaySessions = mine.filter((s) => s.date === today);
    return (
      <>
        {/* Banner Giảng viên */}
        <div className="banner-anim relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-[#1b3a57] to-slate-900 p-7 md:p-10 text-white shadow-soft mb-8 before:absolute before:-right-16 before:-top-20 before:size-64 before:rounded-full before:bg-blue-500/90 before:animate-[drift-a_14s_ease-in-out_infinite] after:absolute after:right-24 after:-bottom-16 after:size-40 after:rounded-full after:bg-amber-400/90 after:animate-[drift-b_11s_ease-in-out_infinite]">
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span className="rounded-full bg-blue-500 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-white">
                  ABC ENGLISH · GIẢNG VIÊN
                </span>
                <span className="rounded-full bg-amber-400 text-slate-900 px-3 py-1 text-xs font-extrabold shadow-sm">
                  Lịch dạy cá nhân
                </span>
                <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-slate-200 border border-white/20 backdrop-blur-xs">
                  <span className="size-2 inline-block rounded-full bg-emerald-400 animate-pulse mr-1.5 align-middle" />
                  {dmy(today)}
                </span>
              </div>
              <h1 className="text-3xl md:text-4xl lg:text-5xl font-extrabold tracking-tighter text-white">
                Xin chào, {user.name} 👋
              </h1>
              <p className="mt-2 text-slate-300 text-sm md:text-base max-w-xl leading-relaxed">
                Hôm nay bạn có <b className="text-amber-400 font-extrabold">{todaySessions.length} buổi dạy</b>. Chúc bạn có những giờ giảng dạy tràn đầy năng lượng, truyền cảm hứng cho học viên!
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <LinkBtn v="line" href="#/app/timetable"><Icon name="calendar-days" className="mr-1.5" /> Xem lịch dạy</LinkBtn>
              <LinkBtn v="pri" href="#/app/attendance"><Icon name="clipboard-check" className="mr-1.5" /> Điểm danh buổi học</LinkBtn>
            </div>
          </div>
          <div className="pointer-events-none absolute -right-10 -bottom-10 size-64 rounded-full bg-red-600/10 blur-3xl" />
          <div className="pointer-events-none absolute top-0 right-1/4 size-40 rounded-full bg-amber-400/15 blur-2xl" />
        </div>

        <TodoCard db={db} user={user} />
        <div className="mb-4 flex items-center justify-between">
          <H3><Icon name="chalkboard-user" className="text-red-600" /> Các buổi dạy sắp tới</H3>
          <LinkBtn v="ghost" sm href="#/app/timetable">Xem toàn bộ lịch dạy →</LinkBtn>
        </div>
        <Table head={['Ngày', 'Giờ', 'Lớp', 'Phòng', 'Buổi', 'Thao tác']} rows={mine.map((s) => (
          <tr key={s.id}>
            <td>{dmy(s.date)} {s.date === today && <Badge t="Hôm nay" />}</td>
            <td><span className="font-semibold text-blue-700">{s.start}-{s.end}</span></td>
            <td><b className="text-slate-900">{by(db, 'classes', s.classId).code}</b></td>
            <td><span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">{by(db, 'rooms', s.roomId).name}</span></td>
            <td>Buổi {s.no}</td>
            <td>
              {s.date <= today && by(db,'classes',s.classId).status === 'Đang học' ? <LinkBtn v="ghost" sm href={`#/app/attendance/${s.id}`}><Icon name="clipboard-check" className="mr-1" /> Điểm danh</LinkBtn> : <Muted>Chưa đến buổi học</Muted>}
            </td>
          </tr>
        ))} />
      </>
    );
  }

  const rev = db.payments.filter((p) => p.type === 'Thu' && p.date.startsWith(month)).reduce((s, p) => s + p.amount, 0);
  const debt = db.enrollments.filter((e) => R.COLLECTIBLE.includes(e.status)).reduce((s, e) => s + R.due(db, e), 0);
  const pendingRequests = db.requests.filter((r) => r.status === 'Chờ duyệt').length;

  const stat = [
    { label: 'Lớp đang học', val: db.classes.filter((c) => c.status === 'Đang học').length, icon: 'fa-chalkboard-user', accent: 'border-t-4 border-t-blue-600', iconBg: 'bg-blue-600 text-white shadow-blue-600/30', href: '#/app/classes' },
    { label: 'Lớp mở tuyển sinh', val: db.classes.filter((c) => c.status === 'Mở đăng ký').length, icon: 'fa-bullhorn', accent: 'border-t-4 border-t-amber-500', iconBg: 'bg-amber-500 text-slate-950 shadow-amber-500/30', href: '#/app/classes' },
    { label: 'Học viên đang học', val: db.enrollments.filter((e) => e.status === 'Đã xác nhận').length, icon: 'fa-user-graduate', accent: 'border-t-4 border-t-slate-900', iconBg: 'bg-slate-900 text-white shadow-slate-900/30', href: '#/app/students' },
    { label: 'Thu trong tháng', val: rev, isVnd: true, icon: 'fa-sack-dollar', accent: 'border-t-4 border-t-emerald-600', iconBg: 'bg-emerald-600 text-white shadow-emerald-600/30', href: '#/app/payments' },
    { label: 'Học phí còn nợ', val: debt, isVnd: true, icon: 'fa-hourglass-half', accent: 'border-t-4 border-t-rose-500', iconBg: 'bg-rose-500 text-white shadow-rose-500/30', href: '#/app/enrollments' },
    { label: 'Yêu cầu chờ duyệt', val: pendingRequests, icon: 'fa-envelope-open-text', accent: 'border-t-4 border-t-teal-500', iconBg: 'bg-teal-500 text-white shadow-teal-500/30', badge: pendingRequests > 0, href: '#/app/requests' },
  ];

  const risk = db.classes.filter((c) => c.status === 'Mở đăng ký'), ts = db.sessions.filter((s) => s.date === today).sort((a, b) => a.start.localeCompare(b.start));

  return (
    <>
      {/* Banner Quản trị viên & Nhân viên */}
      <div className="banner-anim relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-[#1b3a57] to-slate-900 p-7 md:p-10 text-white shadow-soft mb-6 before:absolute before:-right-16 before:-top-20 before:size-64 before:rounded-full before:bg-blue-500/90 before:animate-[drift-a_14s_ease-in-out_infinite] after:absolute after:right-24 after:-bottom-16 after:size-40 after:rounded-full after:bg-amber-400/90 after:animate-[drift-b_11s_ease-in-out_infinite]">
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="rounded-full bg-blue-500 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-white">
                ABC ENGLISH · HỆ THỐNG ĐÀO TẠO
              </span>
              <span className="rounded-full bg-amber-400 text-slate-900 px-3 py-1 text-xs font-extrabold shadow-sm tracking-wide">
                {ROLE[user.role]}
              </span>
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-slate-200 border border-white/20 backdrop-blur-xs">
                SĨ SỐ ≤ {CFG.maxStudents} HV/LỚP
              </span>
            </div>
            <h1 className="text-3xl md:text-4xl lg:text-5xl font-extrabold tracking-tighter text-white flex items-center gap-2">
              Xin chào, {user.name} 👋
            </h1>
            <p className="mt-2 text-slate-300 text-sm md:text-base max-w-2xl leading-relaxed">
              Hôm nay hệ thống có <b className="text-amber-400 font-extrabold">{ts.length} buổi học</b> đang vận hành, <b className="text-white font-extrabold">{risk.length} lớp</b> đang tuyển sinh, và <b className="text-blue-300 font-extrabold">{pendingRequests} yêu cầu</b> chờ phê duyệt.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {R.can(user, 'klass') && (
              <Btn v="pri" onClick={() => openModal(<NewClassForm />)}>
                <Icon name="plus" className="mr-1.5" /> Tạo lớp mới
              </Btn>
            )}
            {canPage(user, 'classes') && <LinkBtn v="line" href="#/app/classes" className="backdrop-blur-xs">
              <Icon name="chalkboard-user" className="mr-1.5" /> Lớp học
            </LinkBtn>}
            {canPage(user, 'requests') && <LinkBtn v="warn" href="#/app/requests">
              <Icon name="bell" className="mr-1.5" /> Chờ duyệt ({pendingRequests})
            </LinkBtn>}
          </div>
        </div>
        <div className="pointer-events-none absolute -right-10 -bottom-10 size-64 rounded-full bg-red-600/10 blur-3xl" />
        <div className="pointer-events-none absolute top-0 right-1/4 size-40 rounded-full bg-amber-400/15 blur-2xl" />
      </div>

      <TodoCard db={db} user={user} />

      {/* Quick Actions Hub */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: 'Tạo lớp mới', icon: 'fa-plus', color: 'text-red-700 bg-red-50 hover:bg-red-100/80 border-red-200/80', action: () => openModal(<NewClassForm />), can: R.can(user, 'klass') },
          { label: 'Đăng ký học viên', icon: 'fa-file-signature', color: 'text-blue-700 bg-blue-50 hover:bg-blue-100/80 border-blue-200/80', href: '#/app/enrollments', can: canPage(user, 'enrollments') },
          { label: 'Thu học phí', icon: 'fa-credit-card', color: 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100/80 border-emerald-200/80', href: '#/app/payments', can: canPage(user, 'payments') },
          { label: 'Thời khóa biểu', icon: 'fa-calendar-days', color: 'text-amber-800 bg-amber-50 hover:bg-amber-100/80 border-amber-200/80', href: '#/app/timetable', can: canPage(user, 'timetable') },
          { label: 'Điểm danh buổi học', icon: 'fa-clipboard-check', color: 'text-indigo-700 bg-indigo-50 hover:bg-indigo-100/80 border-indigo-200/80', href: '#/app/attendance', can: canPage(user, 'attendance') },
          { label: 'Tư vấn tuyển sinh', icon: 'fa-bullseye', color: 'text-teal-700 bg-teal-50 hover:bg-teal-100/80 border-teal-200/80', href: '#/app/leads', can: canPage(user, 'leads') },
        ].filter((item) => item.can).map((item) => (
          item.href ? (
            <a key={item.label} href={item.href} className={`flex items-center gap-3 rounded-full border px-5 py-3 font-bold lift ${item.color}`}>
              <Icon name={item.icon} className="text-base md:text-lg" />
              <span className="text-xs md:text-sm font-bold tracking-tight text-slate-800">{item.label}</span>
            </a>
          ) : (
            <button key={item.label} type="button" onClick={item.action} className={`flex items-center gap-3 rounded-full border px-5 py-3 font-bold text-left lift cursor-pointer ${item.color}`}>
              <Icon name={item.icon} className="text-base md:text-lg" />
              <span className="text-xs md:text-sm font-bold tracking-tight text-slate-800">{item.label}</span>
            </button>
          )
        ))}
      </div>

      {/* 6 KPI Cards */}
      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        {stat.filter(item=>canPage(user,item.href.split('/').at(-1))).map((item, i) => (
          <a
            key={item.label}
            href={item.href}
            style={{ animationDelay: `${i * 60}ms` }}
            className={`animate-fade-up relative overflow-hidden rounded-3xl bg-white p-5 border border-slate-200/70 shadow-soft lift block group ${item.accent}`}
          >
            <div className="flex items-center justify-between mb-3">
              <span className={`grid size-10 place-items-center rounded-xl text-base shadow-sm ${item.iconBg}`}>
                <Icon name={item.icon} weight="fill" />
              </span>
              {item.badge && item.val > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-black text-rose-700 animate-pulse">
                  <span className="size-1.5 rounded-full bg-rose-600" /> Cần duyệt
                </span>
              ) : (
                <Icon name="arrow-right" className="text-xs text-slate-300 group-hover:text-blue-500 group-hover:translate-x-1 transition-all" />
              )}
            </div>
            <span className="text-xs font-semibold text-slate-500 block truncate group-hover:text-slate-900 transition-colors">
              {item.label}
            </span>
            <b className="font-display block text-2xl font-extrabold text-slate-900 mt-1 tracking-tighter whitespace-nowrap xl:text-[1.35rem] 2xl:text-2xl">
              <CountUp to={item.val} format={item.isVnd ? vnd : undefined} />
            </b>
          </a>
        ))}
      </div>

      {/* Main Operational Panels */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 mb-8">
        <div className="flat-tables rounded-[2rem] border border-slate-200/70 bg-white p-6 shadow-soft">
          <div className="mb-4 flex items-center justify-between">
            <H3><Icon name="bullhorn" className="text-amber-500" /> Lớp đang mở đăng ký ({risk.length})</H3>
            {canPage(user, 'classes') && <LinkBtn v="ghost" sm href="#/app/classes">Tất cả lớp →</LinkBtn>}
          </div>
          <Table head={['Lớp', 'Chi nhánh', 'Khai giảng', 'Đã xác nhận', 'Trạng thái']} rows={risk.map((c) => {
            const n = R.confirmed(db, c.id).length;
            return (
              <tr key={c.id}>
                <td>{canViewClass(user) ? <a className="font-bold text-red-600 hover:text-red-800 transition" href={`#/app/class/${c.id}`}>{c.code}</a> : <b>{c.code}</b>}</td>
                <td>{by(db, 'branches', c.branchId).name}</td>
                <td>{dmy(c.startDate)}</td>
                <td><div className="w-40">{n}/{CFG.minStudents}<Meter v={n} min={CFG.minStudents} /></div></td>
                <td>{n >= CFG.minStudents ? <Badge t="Đủ điều kiện mở" /> : <Badge t={`Thiếu ${CFG.minStudents - n}`} c="amber" />}</td>
              </tr>
            );
          })} />
        </div>

        <div className="flat-tables rounded-[2rem] border border-slate-200/70 bg-white p-6 shadow-soft">
          <div className="mb-4 flex items-center justify-between">
            <H3><Icon name="calendar-check" className="text-blue-600" /> Buổi học hôm nay ({ts.length})</H3>
            {canPage(user, 'timetable') && <LinkBtn v="ghost" sm href="#/app/timetable">Thời khóa biểu →</LinkBtn>}
          </div>
          <Table head={['Giờ', 'Lớp', 'Chi nhánh', 'Phòng', 'Giáo viên']} rows={ts.map((s) => (
            <tr key={s.id}>
              <td><span className="font-semibold text-blue-700">{s.start}-{s.end}</span></td>
              <td className="font-bold text-slate-900">{by(db, 'classes', s.classId).code}</td>
              <td>{by(db, 'branches', by(db, 'classes', s.classId).branchId).name}</td>
              <td><span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">{by(db, 'rooms', s.roomId).name}</span></td>
              <td>{by(db, 'teachers', s.teacherId).name}</td>
            </tr>
          ))} />
        </div>
      </div>

      {/* Quality Standards Ribbon */}
      <div className="rounded-3xl border border-amber-300/50 bg-amber-300/15 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-2xl bg-blue-500 text-white font-bold shadow-sm shadow-blue-500/30">
              <Icon name="shield-halved" />
            </span>
            <div>
              <b className="block text-sm font-extrabold text-slate-900 uppercase tracking-wide">Tiêu chuẩn vận hành hệ thống ABC English</b>
              <p className="text-xs text-slate-600 mt-0.5">Quy định học vụ đang áp dụng</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-slate-700">
            <span className="inline-flex items-center gap-1.5"><Icon name="circle-check" className="text-emerald-600" /> Sĩ số tối đa {CFG.maxStudents} HV/lớp</span>
            <span className="inline-flex items-center gap-1.5"><Icon name="circle-check" className="text-emerald-600" /> Tối thiểu {CFG.minStudents} HV để mở lớp</span>
            <span className="inline-flex items-center gap-1.5"><Icon name="circle-check" className="text-emerald-600" /> Đóng ≥ {CFG.minPaidPct * 100}% học phí để giữ chỗ</span>
            <span className="inline-flex items-center gap-1.5"><Icon name="circle-check" className="text-emerald-600" /> Bảo lưu tối đa {CFG.reserveMonths} tháng</span>
          </div>
        </div>
      </div>
    </>
  );
}

/* ---------------- Lớp học ---------------- */
export function Classes() {
  const { db, user, act, openModal } = useStore(), ask = useAsk();
  const [cb, setCb] = useState(''), [ct, setCt] = useState(''), [cs, setCs] = useState('');
  const list = db.classes.filter((c) => (!cb || c.branchId === cb) && (!ct || c.termId === ct) && (!cs || c.status === cs)).sort((a, b) => a.code.localeCompare(b.code));
  return (
    <>
      <Head title="Quản lý lớp học">{R.can(user, 'klass') && <Btn onClick={() => openModal(<NewClassForm />)}>+ Tạo lớp mới</Btn>}</Head>
      <Note>Lớp chỉ được <b>xác nhận mở</b> khi có ≥ {CFG.minStudents} học viên đã xác nhận (đóng ≥ {CFG.minPaidPct * 100}% học phí); tối đa {CFG.maxStudents} học viên/lớp; lịch học không trùng phòng hoặc giáo viên.</Note>
      <div className="mb-4 flex flex-wrap gap-2.5">
        <Filter value={cb} onChange={(e) => setCb(e.target.value)} ph="Tất cả chi nhánh" options={db.branches.map((b) => [b.id, b.name])} />
        <Filter value={ct} onChange={(e) => setCt(e.target.value)} ph="Tất cả đợt" options={db.terms.map((t) => [t.id, t.name])} />
        <Filter value={cs} onChange={(e) => setCs(e.target.value)} ph="Tất cả trạng thái" options={statuses(['Nháp', 'Mở đăng ký', 'Đang học', 'Kết thúc', 'Đã hủy'])} />
      </div>
      <Table head={['Lớp', 'Khóa học', 'Chi nhánh', 'Đợt', 'Lịch học', 'Sĩ số', 'Trạng thái', '']} rows={list.map((c) => {
        const conf = R.confirmed(db, c.id).length, live = R.live(db, c.id).length;
        return (
          <tr key={c.id}>
            <td className="font-bold text-slate-900">{c.code}</td>
            <td>{by(db, 'courses', c.courseId).name}</td>
            <td>{by(db, 'branches', c.branchId).name}</td>
            <td><span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">{by(db, 'terms', c.termId).name}</span></td>
            <td>{R.scheduleText(c)}<br /><Muted>{c.roomId ? `${by(db, 'rooms', c.roomId).name} · ${by(db, 'teachers', c.teacherId).name}` : ''}</Muted></td>
            <td className="min-w-40">{live}/{CFG.maxStudents} <Muted>(xác nhận {conf}, tối thiểu {CFG.minStudents})</Muted><Meter v={conf} min={CFG.minStudents} /></td>
            <td><Badge t={c.status} /></td>
            <td><div className="flex gap-1.5"><LinkBtn v="ghost" sm href={`#/app/class/${c.id}`}>Chi tiết</LinkBtn>
              {R.can(user, 'klass') && c.status === 'Nháp' && <Btn v="ghost" sm onClick={() => openModal(<ClassEditForm id={c.id} />)}>Sửa</Btn>}
              {R.can(user, 'klass') && ['Nháp', 'Đã hủy'].includes(c.status) && <Btn v="ghost" sm onClick={() => ask({ title: 'Bạn có chắc chắn muốn xóa lớp?', message: `Lớp ${c.code} sẽ bị xóa vĩnh viễn. Chỉ xóa được lớp chưa có dữ liệu đăng ký.`, ok: 'Xóa lớp', danger: true, onConfirm: () => act(() => R.deleteClass(db, user, c.id)) })}>Xóa</Btn>}
            </div></td>
          </tr>
        );
      })} />
    </>
  );
}

export function ClassDetail({ id }) {
  const { db, user, act, openModal } = useStore(), ask = useAsk();
  const c = by(db, 'classes', id);
  if (!c.id) return <><Head title="Không tìm thấy lớp" /><LinkBtn v="ghost" href="#/app/classes">← Danh sách lớp</LinkBtn></>;
  const co = by(db, 'courses', c.courseId), ss = R.sessions(db, id), ens = db.enrollments.filter((e) => e.classId === id), conf = R.confirmed(db, id).length;
  const k = R.can(user, 'klass'), en = R.can(user, 'enroll'), open = ['Mở đăng ký', 'Đang học'].includes(c.status), pre = ['Nháp', 'Mở đăng ký'].includes(c.status);
  const KV = ({ l, children }) => <><dt className="text-slate-400 font-medium">{l}</dt><dd className="font-semibold text-slate-800">{children}</dd></>;
  return (
    <>
      <Head title={<>Lớp {c.code} <Badge t={c.status} /></>}>
        <LinkBtn v="ghost" href="#/app/classes">← Danh sách</LinkBtn>
        {en && open && <Btn onClick={() => openModal(<EnrollForm cid={id} />)}>+ Đăng ký học viên</Btn>}
        {k && pre && <Btn v="ghost" onClick={() => openModal(<ScheduleForm id={id} />)}>{ss.length ? 'Sửa lịch' : 'Xếp lịch'}</Btn>}
        {k && c.status === 'Nháp' && <Btn onClick={() => ask({ title: 'Mở đăng ký cho lớp này?', message: 'Sau khi mở, nhân viên ghi danh có thể đăng ký học viên vào lớp.', ok: 'Mở đăng ký', onConfirm: () => act(() => R.openRegistration(db, user, id), 'Lớp đã mở đăng ký') })}>Mở đăng ký</Btn>}
        {k && c.status === 'Mở đăng ký' && <Btn v="ok" onClick={() => ask({ title: 'Xác nhận mở lớp?', message: 'Lớp sẽ chuyển sang “Đang học”. Hệ thống kiểm tra lại sĩ số tối thiểu và lịch học.', ok: 'Xác nhận mở lớp', onConfirm: () => act(() => { R.confirmOpen(db, user, id); }, 'Lớp đã được xác nhận mở – bắt đầu đào tạo', true) })}>Xác nhận mở lớp</Btn>}
        {k && c.status === 'Đang học' && <Btn v="warn" onClick={() => openModal(<FinishForm id={id} />)}>Kết thúc lớp</Btn>}
        {k && c.status === 'Nháp' && <Btn v="ghost" onClick={() => openModal(<ClassEditForm id={id} />)}><Icon name="pen-to-square" className="mr-1" /> Sửa thông tin</Btn>}
        {k && ['Nháp', 'Đã hủy'].includes(c.status) && <Btn v="bad" onClick={() => ask({ title: 'Bạn có chắc chắn muốn xóa lớp?', message: `Lớp ${c.code} sẽ bị xóa vĩnh viễn cùng lịch học. Chỉ xóa được lớp chưa có dữ liệu đăng ký.`, ok: 'Xóa lớp', danger: true, onConfirm: () => { if (act(() => R.deleteClass(db, user, id))) location.hash = '#/app/classes'; } })}><Icon name="trash-can" className="mr-1" /> Xóa lớp</Btn>}
        {k && pre && <Btn v="bad" onClick={() => ask({ title: 'Bạn có chắc chắn muốn hủy lớp?', message: `Lớp ${c.code} sẽ bị hủy, lịch học bị xóa và học phí đã đóng chuyển vào số dư của từng học viên.`, ok: 'Hủy lớp', danger: true, onConfirm: () => act(() => R.cancelClass(db, user, id), 'Đã hủy lớp') })}>Hủy lớp</Btn>}
      </Head>
      <div className="mb-6 grid gap-4 md:grid-cols-2">
        <Card><dl className="grid grid-cols-[140px_1fr] gap-2 text-sm">
          <KV l="Khóa học">{co.name}</KV><KV l="Học phí">{vnd(co.fee)}</KV><KV l="Chi nhánh">{by(db, 'branches', c.branchId).name}</KV><KV l="Đợt đào tạo">{by(db, 'terms', c.termId).name}</KV>
          <KV l="Lịch học">{R.scheduleText(c)}</KV><KV l="Phòng / Giáo viên">{c.roomId ? `${by(db, 'rooms', c.roomId).name} · ${by(db, 'teachers', c.teacherId).name}` : '—'}</KV><KV l="Thời gian">{c.startDate ? `${dmy(c.startDate)} → ${dmy(c.endDate)}` : '—'}</KV>
        </dl></Card>
        <Card className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-500">Sĩ số học viên</span>
              <span className="rounded-full bg-blue-50 text-blue-700 px-2.5 py-0.5 text-xs font-semibold border border-blue-100">Tối đa {CFG.maxStudents}</span>
            </div>
            <div className="my-2 flex items-baseline gap-2">
              <span className="text-4xl font-black text-slate-900 tracking-tight">{R.live(db, id).length}</span>
              <span className="text-slate-400 font-semibold text-sm">/ {CFG.maxStudents} học viên</span>
            </div>
            <p className="my-1.5 text-sm text-slate-600">Đã xác nhận: <b className="text-emerald-600">{conf}</b> / tối thiểu {CFG.minStudents}</p>
            <Meter v={conf} min={CFG.minStudents} />
          </div>
          <p className="mt-3 text-xs text-slate-400">Đã hoàn thành {R.held(db, id)}/{ss.length} buổi học</p>
        </Card>
      </div>
      <H3>Học viên trong lớp ({ens.length})</H3>
      <Table head={['Học viên', 'Trạng thái', 'Học phí', 'Đã đóng', 'Còn nợ', '']} right={[2, 3, 4]} rows={ens.map((e) => {
        const live = R.COLLECTIBLE.includes(e.status);
        return <tr key={e.id}><td><Stu id={e.studentId} /></td><td><Badge t={e.status} /></td><td className="text-right font-medium">{vnd(e.fee)}{e.discount && <div className="text-xs font-semibold text-emerald-600" title={e.discount.reason}>giảm {vnd(e.discount.amount)}</div>}</td><td className="text-right text-emerald-600 font-medium">{vnd(R.paid(db, e.id))}</td><td className="text-right font-bold text-rose-600">{vnd(live ? R.due(db, e) : 0)}</td><td>{R.can(user, 'pay') && live && R.due(db, e) > 0 && <Btn sm onClick={() => openModal(<PayForm eid={e.id} />)}>Thu phí</Btn>}</td></tr>;
      })} />
      <H3>Các buổi học ({ss.length})</H3>
      <Table head={['Buổi', 'Ngày', 'Thứ', 'Giờ', 'Phòng', 'Giáo viên', 'Trạng thái', '']} rows={ss.map((s) => <tr key={s.id}><td className="font-semibold text-slate-500">{s.no}</td><td>{dmy(s.date)}</td><td>{U.DOW[U.dow(s.date)]}</td><td><span className="font-medium text-blue-600">{s.start}-{s.end}</span></td><td>{by(db, 'rooms', s.roomId).name}</td><td>{by(db, 'teachers', s.teacherId).name}</td><td><div className="flex flex-wrap gap-1">{s.held ? <Badge t="Đã học" /> : s.date < U.today() ? <Badge t="Chưa điểm danh" c="red" /> : <Badge t="Sắp tới" />}{s.history && s.history.length > 0 && <span title={`Đổi lần cuối: ${s.history[s.history.length - 1].reason}`}><Badge t="Đã đổi" c="amber" /></span>}</div></td><td>{k && !s.held && ['Mở đăng ký', 'Đang học'].includes(c.status) && <Btn v="ghost" sm onClick={() => openModal(<RescheduleForm sid={s.id} />)}>Đổi buổi</Btn>}</td></tr>)} />
    </>
  );
}

/* ---------------- Đăng ký học & học phí ---------------- */
export function Enrollments() {
  const { db, user, openModal } = useStore();
  const [q, setQ] = useState(''), [es, setEs] = useState('');
  const rows = db.enrollments.filter((e) => (!es || e.status === es) && (!q || enLabel(db, e).toLowerCase().includes(q.toLowerCase()))).slice().reverse();
  const canPay = R.can(user, 'pay'), canReq = R.can(user, 'request');
  return (
    <>
      <Head title="Quản lý đăng ký học" />
      <Note>Đăng ký mới được tạo tại <b>Lớp học → chi tiết lớp → Đăng ký học viên</b>. Bảo lưu, chuyển lớp, học bù tạo yêu cầu chờ Quản lý đào tạo duyệt.</Note>
      <div className="mb-4 flex flex-wrap gap-2.5"><In className="max-w-xs" placeholder="Tìm học viên / lớp…" value={q} onChange={(e) => setQ(e.target.value)} /><Filter value={es} onChange={(e) => setEs(e.target.value)} ph="Mọi trạng thái" options={statuses(['Chờ đóng phí', 'Đã xác nhận', 'Bảo lưu', 'Đã chuyển lớp', 'Hoàn thành', 'Đã hủy'])} /></div>
      <Table head={['Học viên', 'Lớp', 'Học phí', 'Đã đóng', 'Còn nợ', 'Trạng thái', '']} right={[2, 3, 4]} rows={rows.map((e) => {
        const live = ['Chờ đóng phí', 'Đã xác nhận'].includes(e.status), coll = R.COLLECTIBLE.includes(e.status);
        return (
          <tr key={e.id}><td><Stu id={e.studentId} /></td><td>{canViewClass(user) ? <a className="text-blue-600 font-semibold hover:text-blue-800" href={`#/app/class/${e.classId}`}>{by(db, 'classes', e.classId).code}</a> : by(db, 'classes', e.classId).code}</td><td className="text-right font-medium">{vnd(e.fee)}</td><td className="text-right text-emerald-600 font-medium">{vnd(R.paid(db, e.id))}</td><td className="text-right font-bold text-rose-600">{coll ? vnd(R.due(db, e)) : '—'}</td><td><Badge t={e.status} /></td>
            <td><div className="flex flex-wrap gap-1.5">
              {canPay && coll && R.due(db, e) > 0 && <Btn sm onClick={() => openModal(<PayForm eid={e.id} />)}>Thu phí</Btn>}
              {canReq && e.status === 'Đã xác nhận' && <Btn v="ghost" sm onClick={() => openModal(<ReserveForm eid={e.id} />)}>Bảo lưu</Btn>}
              {canReq && live && <Btn v="ghost" sm onClick={() => openModal(<TransferForm eid={e.id} />)}>Chuyển lớp</Btn>}
              {canReq && e.status === 'Đã xác nhận' && <Btn v="ghost" sm onClick={() => openModal(<MakeupForm eid={e.id} />)}>Học bù</Btn>}
              {canReq && live && <Btn v="ghost" sm onClick={() => openModal(<CancelForm eid={e.id} />)}>Hủy đăng ký</Btn>}
            </div></td></tr>
        );
      })} />
    </>
  );
}

export function Payments() {
  const { db, user, openModal, toast } = useStore();
  const [q, setQ] = useState(''), [from, setFrom] = useState(''), [to, setTo] = useState(''), [showVoid, setShowVoid] = useState(true), [page, setPage] = useState(1);
  const can = R.can(user, 'pay');
  const debts = db.enrollments.filter((e) => R.COLLECTIBLE.includes(e.status) && R.due(db, e) > 0);
  const filtered = db.payments.slice().reverse().filter((p) => (showVoid || !p.voided) && (!from || p.date >= from) && (!to || p.date <= to)
    && (!q || `${p.no} ${by(db, 'students', p.studentId).name} ${by(db, 'students', p.studentId).code}`.toLowerCase().includes(q.toLowerCase())));
  const { rows, pager } = paginate(filtered, page, setPage);
  const withBalance = db.students.filter((s) => s.balance > 0);
  return (
    <>
      <Head title="Quản lý học phí & phiếu thu"><Btn v="ghost" className="no-print" onClick={() => downloadXlsx(`phieu-thu-${U.today()}`, [{ name: 'Phiếu thu', header: 0, rows: [['Số phiếu', 'Ngày', 'Mã học viên', 'Học viên', 'Lớp', 'Hình thức', 'Số tiền', 'Người thu', 'Ghi chú', 'Trạng thái'], ...filtered.map((p) => [p.no, p.date, by(db, 'students', p.studentId).code, by(db, 'students', p.studentId).name, by(db, 'classes', by(db, 'enrollments', p.enrollmentId).classId).code, p.method, p.amount, p.by, p.note, p.voided ? `Đã hủy: ${p.voidReason}` : 'Hiệu lực'])] }])}><Icon name="file-xls" className="mr-1.5" /> Xuất Excel</Btn></Head>
      <H3>Công nợ cần thu ({debts.length})</H3>
      <Table head={['Học viên', 'Lớp', 'Học phí', 'Đã đóng', 'Còn nợ', 'Đợt tiếp theo', 'Trạng thái', '']} right={[2, 3, 4]} rows={debts.map((e) => { const ps = R.planStatus(db, e), nx = ps.find((x) => x.state !== 'Đã đóng'); return <tr key={e.id} data-testid={`debt-${e.id}`}><td><Stu id={e.studentId} /></td><td>{by(db, 'classes', e.classId).code}</td>
        <td className="text-right font-medium">{vnd(e.fee)}{e.discount && <div className="text-xs font-semibold text-emerald-600" title={e.discount.reason}><s className="text-slate-400">{vnd(e.listFee)}</s> · giảm {vnd(e.discount.amount)}</div>}</td>
        <td className="text-right text-emerald-600 font-medium">{vnd(R.paid(db, e.id))}</td><td className="text-right font-bold text-rose-600">{vnd(R.due(db, e))}</td>
        <td className="text-sm">{nx ? <span className={nx.state === 'Quá hạn' ? 'font-bold text-rose-600' : nx.state === 'Sắp đến hạn' ? 'font-bold text-amber-600' : 'text-slate-600'}>Đợt {nx.no}/{ps.length}: {dmy(nx.due)}<br /><small>còn {vnd(nx.short)}{nx.state === 'Quá hạn' ? ' · quá hạn' : ''}</small></span> : <span className="text-slate-400">—</span>}</td>
        <td><Badge t={e.status} /></td><td><div className="flex flex-wrap justify-end gap-1.5">{can && <Btn sm onClick={() => openModal(<PayForm eid={e.id} />)}>Thu phí</Btn>}{can && <Btn sm v="ghost" onClick={() => openModal(<PlanForm eid={e.id} />)}>Chia đợt</Btn>}{R.can(user, 'discount') && <Btn sm v="ghost" onClick={() => openModal(<DiscountForm eid={e.id} />)}>Giảm giá</Btn>}</div></td></tr>; })} />
      {withBalance.length > 0 && <>
        <H3>Học viên có số dư cần hoàn ({withBalance.length})</H3>
        <Table head={['Học viên', 'Số dư', '']} right={[1]} rows={withBalance.map((s) => <tr key={s.id}><td><Stu id={s.id} /></td><td className="text-right font-bold text-emerald-600">{vnd(s.balance)}</td><td>{can && <Btn v="ghost" sm onClick={() => openModal(<RefundForm studentId={s.id} />)}>Hoàn tiền</Btn>}</td></tr>)} />
      </>}
      <H3>Danh sách phiếu thu</H3>
      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <In className="max-w-xs" placeholder="Tìm số phiếu / học viên…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <label className="flex items-center gap-1.5 text-sm text-slate-500">Từ <In type="date" className="w-auto" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} /></label>
        <label className="flex items-center gap-1.5 text-sm text-slate-500">đến <In type="date" className="w-auto" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} /></label>
        <label className="flex items-center gap-1.5 text-sm text-slate-500"><input type="checkbox" checked={showVoid} onChange={(e) => setShowVoid(e.target.checked)} /> Hiện phiếu đã hủy</label>
      </div>
      <Table head={['Số phiếu', 'Ngày', 'Học viên', 'Lớp', 'Hình thức', 'Số tiền', 'Người thu', '']} right={[5]} rows={rows.map((p) => (
        <tr key={p.id} className={p.voided ? 'text-slate-400' : ''}><td className={p.voided ? 'line-through' : 'font-semibold'}>{p.no}</td><td>{dmy(p.date)}</td><td><Stu id={p.studentId} /></td><td>{by(db, 'classes', by(db, 'enrollments', p.enrollmentId).classId).code}</td>
          <td>{p.method}{p.note && <><br /><Muted>{p.note}</Muted></>}{p.voided && <><br /><Badge t="Đã hủy" c="red" /> <Muted>{p.voidReason} ({p.voidBy}, {dmy(p.voidAt)})</Muted></>}</td>
          <td className={`text-right font-semibold ${p.voided ? 'line-through text-slate-400' : 'text-slate-900'}`}>{vnd(p.amount)}</td><td>{p.by}</td>
          <td className="whitespace-nowrap">{['Thu', 'Trừ số dư'].includes(p.type) && <Btn v="ghost" sm className="mr-1.5" onClick={() => { if (!printReceipt(db, p)) toast('Trình duyệt đang chặn cửa sổ in. Hãy cho phép cửa sổ bật lên (pop-up) rồi thử lại.', 'err'); }}><Icon name="print" className="mr-1" /> In</Btn>}{can && !p.voided && ['Thu', 'Trừ số dư'].includes(p.type) && <Btn v="ghost" sm onClick={() => openModal(<VoidForm pid={p.id} />)}>Hủy phiếu</Btn>}</td></tr>
      ))} />
      {pager}
    </>
  );
}

/* ---------------- Yêu cầu đặc biệt ---------------- */
export function Requests() {
  const { db, user, act, openModal } = useStore(), ask = useAsk();
  const [rt, setRt] = useState(''), [rs, setRs] = useState('');
  const can = R.can(user, 'approve'), rows = db.requests.filter((r) => (!rt || r.type === rt) && (!rs || r.status === rs)).slice().reverse();
  return (
    <>
      <Head title="Bảo lưu · Chuyển lớp · Học bù" />
      <Note>Tạo yêu cầu từ trang <b>Đăng ký học</b>. Chỉ <b>Quản lý đào tạo</b> được duyệt; khi duyệt, hệ thống kiểm tra lại toàn bộ điều kiện và hoàn tác nếu có lỗi.</Note>
      <div className="mb-4 flex flex-wrap gap-2.5"><Filter value={rt} onChange={(e) => setRt(e.target.value)} ph="Mọi loại" options={Object.entries(TYPE)} /><Filter value={rs} onChange={(e) => setRs(e.target.value)} ph="Mọi trạng thái" options={statuses(['Chờ duyệt', 'Đã duyệt', 'Từ chối', 'Đã hủy'])} /></div>
      <Table head={['Loại', 'Học viên', 'Nội dung', 'Lý do', 'Người tạo', 'Trạng thái / kết quả', '']} rows={rows.map((r) => (
        <tr key={r.id}><td><b>{TYPE[r.type]}</b><br /><Muted>{dmy(r.createdAt)}</Muted></td><td><Stu id={r.studentId} /></td><td>{reqDesc(db, r)}</td><td>{r.reason}</td><td>{r.createdBy}</td>
          <td><Badge t={r.status} />{r.result && <><br /><small className="text-emerald-700 font-medium">{r.result}</small></>}{r.status === 'Từ chối' && <><br /><small className="text-rose-600">{r.note}</small></>}</td>
          <td>{can && r.status === 'Chờ duyệt' && <div className="flex gap-1.5"><Btn v="ok" sm onClick={() => ask({ title: 'Duyệt yêu cầu này?', message: `${TYPE[r.type]}: ${reqDesc(db, r)}. Hệ thống sẽ áp dụng thay đổi ngay sau khi duyệt.`, ok: 'Duyệt', onConfirm: () => act(() => R.approve(db, user, r.id).result, 'Đã duyệt', true) })}>Duyệt</Btn><Btn v="bad" sm onClick={() => openModal(<RejectForm id={r.id} />)}>Từ chối</Btn></div>}</td></tr>
      ))} />
      <H3>Phiếu bảo lưu hiện có</H3>
      <Table head={['Học viên', 'Lớp đã bảo lưu', 'Học phí giữ lại', 'Hạn bảo lưu', 'Trạng thái']} rows={db.reservations.map((v) => <tr key={v.id}><td><Stu id={v.studentId} /></td><td>{by(db, 'classes', by(db, 'enrollments', v.enrollmentId).classId).code}</td><td className="font-semibold text-emerald-600">{vnd(v.credit)}</td><td>{dmy(v.expires)}</td><td><Badge t={R.rvStatus(v)} /></td></tr>)} />
    </>
  );
}

/* ---------------- Điểm danh ---------------- */
export function Attendance({id}) {
  const { db, user, act } = useStore();
  const today = U.today();
  const [from, setFrom] = useState(U.addDays(today, -45)), [to, setTo] = useState(today), [pick, setPick] = useState(id || null), [draft, setDraft] = useState({}), [reason, setReason] = useState('');
  const attendable = (s) => { const st = by(db, 'classes', s.classId).status; return st === 'Đang học' || (st === 'Kết thúc' && user.role === 'manager'); };
  const list = db.sessions.filter((s) => s.date <= today && s.date >= from && s.date <= to && attendable(s) && (user.role !== 'teacher' || s.teacherId === user.teacherId)).sort((a, b) => b.date.localeCompare(a.date) || b.start.localeCompare(a.start));
  const filters = (
    <div className="mb-4 flex flex-wrap items-center gap-2.5">
      <label className="flex items-center gap-1.5 text-sm text-slate-500">Từ ngày <In type="date" className="w-auto" value={from} max={to} onChange={(e) => { setFrom(e.target.value); setPick(null); }} /></label>
      <label className="flex items-center gap-1.5 text-sm text-slate-500">đến <In type="date" className="w-auto" value={to} max={today} onChange={(e) => { setTo(e.target.value); setPick(null); }} /></label>
    </div>
  );
  if (!list.length) return <><Head title="Điểm danh" />{filters}<Note>Không có buổi học nào cần điểm danh trong khoảng thời gian này (chỉ lớp đang học).</Note></>;
  const sid = list.some((s) => s.id === pick) ? pick : list[0].id, s = by(db, 'sessions', sid), rows = R.attendees(db, sid);
  const old = s.held && s.date < U.addDays(today, -CFG.attendanceEditDays);
  const val = (e) => draft[`${sid}:${e.id}`] ?? (db.attendance.find((x) => x.sessionId === sid && x.enrollmentId === e.id) || {}).status ?? 'Có mặt';
  const recOf = (e) => db.attendance.find((x) => x.sessionId === sid && x.enrollmentId === e.id) || {};
  const hwVal = (e) => draft[`hw:${sid}:${e.id}`] ?? (recOf(e).hw ?? '');
  const save = () => { if (act(() => { R.markAttendance(db, user, sid, rows.map(({ e }) => ({ enrollmentId: e.id, status: val(e), hw: hwVal(e) })), reason); }, 'Đã lưu điểm danh và điểm BTVN')) {setDraft({});setReason('');} };
  return (
    <>
      <Head title="Điểm danh buổi học" />
      {filters}
      <div className="mb-4"><Sel className="max-w-md" value={sid} onChange={(e) => { setPick(e.target.value); setDraft({}); setReason(''); }} options={list.map((x) => [x.id, `${dmy(x.date)} ${x.start} · ${by(db, 'classes', x.classId).code} · buổi ${x.no}${x.held ? ' ✔' : ''}`])} /></div>
      {old && <Note>Buổi học đã quá {CFG.attendanceEditDays} ngày: {user.role === 'teacher' ? 'chỉ Quản lý đào tạo được sửa điểm danh.' : 'sửa điểm danh cần nhập lý do và mọi thay đổi được lưu lịch sử.'}</Note>}
      <div className="mb-3 flex gap-2">{['Có mặt','Vắng'].map(v=><Btn key={v} v="ghost" disabled={old && user.role==='teacher'} onClick={()=>setDraft(Object.fromEntries(rows.map(({e})=>[`${sid}:${e.id}`,v])))}>Tất cả {v.toLowerCase()}</Btn>)}</div>
      <Table head={['Học viên', 'Ghi chú', 'Có mặt', 'Vắng', `Điểm BTVN (0–${CFG.maxScore})`]} rows={rows.map(({ e, makeup }) => {
        const rec = db.attendance.find((x) => x.sessionId === sid && x.enrollmentId === e.id);
        return (
          <tr key={e.id}><td><Stu id={e.studentId} /></td><td><div className="flex gap-1">{makeup && <Badge t="Học bù" />}{rec && rec.history && rec.history.length > 0 && <span title={rec.history.map((h) => `${dmy(h.at)} ${h.by}: ${h.from} → ${h.to}${h.reason ? ' (' + h.reason + ')' : ''}`).join('\n')}><Badge t="Đã sửa" c="amber" /></span>}</div></td>
            {['Có mặt', 'Vắng'].map((v) => <td key={v}><input type="radio" name={`st_${e.id}`} disabled={old && user.role==='teacher'} checked={val(e) === v} onChange={() => setDraft({ ...draft, [`${sid}:${e.id}`]: v })} /></td>)}
            <td><input type="number" inputMode="decimal" min="0" max={CFG.maxScore} step="0.25" placeholder="—" aria-label={`Điểm BTVN ${by(db, 'students', e.studentId).name}`} disabled={old && user.role === 'teacher'} value={hwVal(e)} onChange={(ev) => setDraft({ ...draft, [`hw:${sid}:${e.id}`]: ev.target.value })} className="w-24 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-center text-sm font-bold outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/15 disabled:opacity-50" /></td></tr>
        );
      })} />
      {old && user.role !== 'teacher' && <div className="mb-3 max-w-md"><In placeholder="Lý do sửa điểm danh (bắt buộc)" value={reason} onChange={(e) => setReason(e.target.value)} /></div>}
      <div className="flex flex-wrap items-center gap-3"><Btn disabled={old && user.role === 'teacher'} onClick={save}>{s.held ? 'Cập nhật điểm danh & điểm BTVN' : 'Lưu điểm danh & điểm BTVN'}</Btn><LinkBtn v="ghost" href="#/app/scores"><Icon name="star" className="mr-1.5" /> Xem bảng điểm lớp</LinkBtn></div>
    </>
  );
}

/* ---------------- Thống kê ca dạy (giáo viên) ---------------- */
function TeacherStats({ db, user, stats }) {
  const mLabel = (m) => `Tháng ${m.slice(5)}/${m.slice(0, 4)}`;
  const exportXlsx = () => downloadXlsx(`ca-day-${user.username}-${U.today()}`, [{ name: 'Ca dạy', header: [3, 5 + stats.taughtList.length], rows: [
    ['Giáo viên', user.name, '', '', '', '', ''], ['Tổng ca đã dạy', stats.taught, 'Đã xác nhận', stats.confirmed, 'Chờ', stats.awaiting, ''], [],
    ['Ngày', 'Thứ', 'Giờ', 'Lớp', 'Phòng', 'Buổi', 'Số học viên có mặt', 'Xác nhận của quản lý', 'Ghi chú'],
    ...stats.taughtList.map((s) => [dmy(s.date), U.DOW[U.dow(s.date)], `${s.start}-${s.end}`, by(db, 'classes', s.classId).code, by(db, 'rooms', s.roomId).name, s.no, db.attendance.filter((a) => a.sessionId === s.id && a.status === 'Có mặt').length, s.confirm ? s.confirm.status : 'Chờ xác nhận', s.confirm ? s.confirm.note : '']),
    [], ['Theo tháng', 'Đã dạy', 'Đã xác nhận', 'Theo lịch'], ...stats.byMonth.map((m) => [mLabel(m.month), m.taught, m.confirmed, m.scheduled]),
  ] }]);
  const card = (t, v, sub, cls = '') => <div className={`lift rounded-3xl border border-slate-200/70 bg-white p-5 shadow-soft ${cls}`}><div className="text-xs font-bold uppercase tracking-wider text-slate-500">{t}</div><div className="mt-1 text-3xl font-extrabold text-slate-900">{v}</div><div className="text-sm text-slate-500">{sub}</div></div>;
  return (
    <>
      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {card('Tổng ca đã dạy', stats.taught, `trên ${stats.total} ca theo lịch · tháng này ${stats.thisMonth} ca`)}
        {card('Đã được quản lý xác nhận', stats.confirmed, 'ca được công nhận')}
        {card('Chờ quản lý xác nhận', stats.awaiting, stats.awaiting ? 'đã điểm danh, đang chờ duyệt' : 'không có ca nào đang chờ', stats.awaiting ? 'ring-2 ring-amber-300' : '')}
        {card('Ca còn lại', stats.remaining, 'chưa đến hoặc lớp chưa khai giảng')}
        {card('Chưa điểm danh', stats.pending, stats.pending ? 'buổi đã qua nhưng chưa nhập' : 'không có buổi nào bị sót', stats.pending ? 'ring-2 ring-amber-300' : '')}
        {card('Bị từ chối', stats.rejected, stats.rejected ? 'xem lý do ở bảng bên dưới' : 'không có ca nào bị từ chối', stats.rejected ? 'ring-2 ring-rose-300' : '')}
      </div>
      {stats.rejected > 0 && <Note>Quản lý đã từ chối {stats.rejected} ca. Nếu có nhầm lẫn, hãy liên hệ quản lý hoặc sửa lại điểm danh để ca được duyệt lại.</Note>}
      {stats.pending > 0 && <Note>Bạn có {stats.pending} buổi đã đến ngày nhưng chưa điểm danh nên <b>chưa được tính là ca đã dạy</b>. {stats.pendingList.slice(0, 4).map((s) => <a key={s.id} href={`#/app/attendance/${s.id}`} className="ml-2 font-bold text-blue-700 underline">{dmy(s.date)} · {by(db, 'classes', s.classId).code} · buổi {s.no}</a>)}</Note>}
      <div className="no-print mb-4 flex flex-wrap gap-2"><Btn v="ghost" onClick={exportXlsx}><Icon name="file-xls" className="mr-1.5" /> Xuất bảng ca dạy (Excel)</Btn><Btn v="ghost" onClick={() => window.print()}><Icon name="print" className="mr-1.5" /> In</Btn></div>
      <H3>Theo lớp</H3>
      <Table head={['Lớp', 'Khóa học', 'Đã dạy', 'Tổng ca', 'Tiến độ', 'Chưa điểm danh']} right={[2, 3]} rows={stats.byClass.map((r) => <tr key={r.cls.id}><td className="font-bold">{r.cls.code}</td><td>{by(db, 'courses', r.cls.courseId).name}</td><td className="text-right font-bold text-emerald-600">{r.taught}</td><td className="text-right">{r.total}</td><td className="w-48"><Meter v={r.taught} min={r.total} /></td><td>{r.pending ? <Badge t={`${r.pending} buổi`} c="amber" /> : <Muted>—</Muted>}</td></tr>)} />
      <H3>Theo tháng</H3>
      <Table head={['Tháng', 'Đã dạy', 'Đã xác nhận', 'Theo lịch']} right={[1, 2, 3]} rows={stats.byMonth.map((m) => <tr key={m.month}><td className="font-bold">{mLabel(m.month)}</td><td className="text-right font-bold text-emerald-600">{m.taught}</td><td className="text-right font-semibold">{m.confirmed}</td><td className="text-right">{m.scheduled}</td></tr>)} />
      <H3>Các ca đã dạy gần đây</H3>
      <Table head={['Ngày', 'Giờ', 'Lớp', 'Buổi', 'Xác nhận', 'Ghi chú']} rows={stats.taughtList.slice().reverse().slice(0, 15).map((s) => <tr key={s.id}><td>{dmy(s.date)}</td><td>{s.start}-{s.end}</td><td className="font-bold">{by(db, 'classes', s.classId).code}</td><td>Buổi {s.no}</td><td>{s.confirm ? <Badge t={s.confirm.status} /> : <Badge t="Chờ xác nhận" />}</td><td>{s.confirm ? <Muted>{s.confirm.by}, {dmy(s.confirm.at)}{s.confirm.note ? ` — ${s.confirm.note}` : ''}</Muted> : <Muted>—</Muted>}</td></tr>)} />
    </>
  );
}

/* ---------------- Nhận xét giáo viên + in phiếu kết quả / giấy chứng nhận ---------------- */
function RemarkTable({ db, user, sh }) {
  const { act, toast } = useStore(), [txt, setTxt] = useState({}), isMgr = R.can(user, 'klass');
  const val = (r) => (txt[r.e.id] !== undefined ? txt[r.e.id] : (r.e.remark ? r.e.remark.text : ''));
  const save = (r) => act(() => R.saveRemark(db, user, r.e.id, val(r))) && setTxt((t) => { const n = { ...t }; delete n[r.e.id]; return n; });
  const slip = (list) => { try { if (!printResultSlips(list.map((r) => R.resultSlip(db, user, r.e.id)))) toast('Trình duyệt đang chặn cửa sổ in. Hãy cho phép cửa sổ bật lên rồi thử lại.', 'err'); } catch (e) { toast(e.message, 'err'); } };
  const cert = (r) => { try { if (!printCertificate(R.certificate(db, user, r.e.id))) toast('Trình duyệt đang chặn cửa sổ in. Hãy cho phép cửa sổ bật lên rồi thử lại.', 'err'); } catch (e) { toast(e.message, 'err'); } };
  const done = sh.rows.filter((r) => r.e.remark).length;
  return (
    <div data-testid="remark-table" className="mb-5">
      <div className="no-print mb-3 flex flex-wrap items-center gap-2"><Btn v="ghost" onClick={() => slip(sh.rows)}><Icon name="print" className="mr-1.5" /> In phiếu kết quả cả lớp ({sh.rows.length})</Btn><span className="text-sm text-slate-500">Đã nhận xét {done}/{sh.rows.length} học viên{isMgr && sh.cls.status === 'Kết thúc' ? ' · Giấy chứng nhận cấp cho học viên Hoàn thành có chuyên cần ≥ ' + CFG.certMinAttendance + '%' : ''}</span></div>
      <div className="table-card overflow-auto rounded-3xl border border-slate-200/70 bg-white shadow-soft">
        <table className="w-full min-w-[820px] text-sm">
          <thead><tr className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500"><th className="px-4 py-3 text-left">Học viên</th><th className="px-3 py-3 text-center">Chuyên cần</th><th className="px-3 py-3 text-center">BTVN TB</th><th className="w-[38%] px-3 py-3 text-left">Nhận xét của giáo viên</th><th className="px-3 py-3 text-right">Thao tác</th></tr></thead>
          <tbody>{sh.rows.map((r) => { const ck = R.certCheck(db, r.e, r), dirty = txt[r.e.id] !== undefined && txt[r.e.id].trim() !== (r.e.remark ? r.e.remark.text : ''); return (
            <tr key={r.e.id} data-testid={`rm-${r.st.code}`} className="border-t border-slate-100 align-top">
              <td className="whitespace-nowrap px-4 py-2 font-semibold text-slate-800">{r.st.name}<br /><small className="font-normal text-slate-400">{r.st.code}</small></td>
              <td className="px-3 py-2 text-center font-bold">{r.rate === null ? '—' : `${r.rate}%`}</td>
              <td className="px-3 py-2 text-center font-bold">{r.avg === null ? '—' : String(r.avg).replace('.', ',')}</td>
              <td className="px-3 py-2"><textarea rows={2} maxLength={R.REMARK_MAX} value={val(r)} onChange={(e) => setTxt((t) => ({ ...t, [r.e.id]: e.target.value }))} placeholder="Nhận xét về thái độ học, tiến bộ, điểm cần cải thiện…" className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-400 focus:outline-none" />{r.e.remark && !dirty && <div className="text-xs text-slate-400">{r.e.remark.by} · {dmy(r.e.remark.at)}</div>}</td>
              <td className="px-3 py-2 text-right"><div className="flex flex-wrap justify-end gap-1.5">
                <Btn sm disabled={!dirty} onClick={() => save(r)}>Lưu</Btn>
                <Btn sm v="ghost" onClick={() => slip([r])}><Icon name="print" className="mr-1" /> Phiếu</Btn>
                {isMgr && sh.cls.status === 'Kết thúc' && <Btn sm v="ghost" disabled={!ck.ok} title={ck.ok ? 'In giấy chứng nhận' : ck.why} onClick={() => cert(r)}><Icon name="graduation-cap" className="mr-1" /> Chứng nhận</Btn>}
              </div></td>
            </tr>); })}</tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------------- Bảng điểm & điểm danh theo lớp ---------------- */
export function Scores() {
  const { db, user } = useStore();
  const classes = R.scoreClasses(db, user), [cid, setCid] = useState(''), [tab, setTab] = useState('hw');
  if (!R.can(user, 'attend')) return <Note>Không có quyền truy cập.</Note>;
  if (!classes.length) return <><Head title="Bảng điểm" /><Note>Chưa có lớp nào đang học để xem bảng điểm.</Note></>;
  const id = classes.some((c) => c.id === cid) ? cid : classes[0].id, sh = R.scoreSheet(db, user, id), fmt = (n) => (n === null ? '' : String(n).replace('.', ','));
  const sDate = (x) => dmy(x.date).slice(0, 5), code = sh.cls.code;
  const hwRows = [['Lớp', code, '', ''], ['Giáo viên xuất', user.name, 'Ngày xuất', dmy(U.today())], [], ['Mã HV', 'Họ tên', ...sh.sessions.map((x) => `Buổi ${x.no} (${sDate(x)})`), 'Số bài có điểm', 'Điểm TB BTVN'],
    ...sh.rows.map((r) => [r.st.code, r.st.name, ...r.cells.map((c) => c.hw), r.graded, r.avg]), [], ['', 'Trung bình lớp', ...sh.sessions.map(() => ''), '', sh.classAvg]];
  const attRows = [['Lớp', code, '', ''], ['Giáo viên xuất', user.name, 'Ngày xuất', dmy(U.today())], [], ['Mã HV', 'Họ tên', ...sh.sessions.map((x) => `Buổi ${x.no} (${sDate(x)})`), 'Có mặt', 'Vắng', 'Chuyên cần (%)'],
    ...sh.rows.map((r) => [r.st.code, r.st.name, ...r.cells.map((c) => c.status), r.present, r.absent, r.rate === null ? '' : r.rate])];
  const cell = (c, kind) => { const base = 'whitespace-nowrap px-2 py-2 text-center text-sm';
    if (kind === 'hw') return <td key={c.s.id} className={`${base} ${c.hw === null ? 'text-slate-300' : c.hw >= 8 ? 'font-bold text-emerald-600' : c.hw >= 5 ? 'font-semibold text-slate-800' : 'font-bold text-rose-600'}`}>{c.hw === null ? '·' : fmt(c.hw)}</td>;
    return <td key={c.s.id} className={`${base} ${c.status === 'Có mặt' ? 'text-emerald-600' : c.status === 'Vắng' ? 'font-bold text-rose-600' : 'text-slate-300'}`}>{c.status === 'Có mặt' ? '✓' : c.status === 'Vắng' ? 'V' : '·'}</td>; };
  return (
    <>
      <Head title="Bảng điểm & điểm danh">
        <Btn v="ghost" className="no-print" onClick={() => downloadXlsx(`bang-diem-${code}-${U.today()}`, [{ name: 'Bảng điểm BTVN', header: 3, rows: hwRows }, { name: 'Điểm danh', header: 3, rows: attRows }])}><Icon name="file-xls" className="mr-1.5" /> Xuất bảng điểm</Btn>
        <Btn v="ghost" className="no-print" onClick={() => downloadXlsx(`diem-danh-${code}-${U.today()}`, [{ name: 'Điểm danh', header: 3, rows: attRows }, { name: 'Bảng điểm BTVN', header: 3, rows: hwRows }])}><Icon name="file-xls" className="mr-1.5" /> Xuất điểm danh</Btn>
      </Head>
      <div className="no-print mb-4 flex flex-wrap items-center gap-3">
        <Sel className="max-w-md" value={id} onChange={(e) => setCid(e.target.value)} options={classes.map((c) => [c.id, `${c.code} · ${by(db, 'courses', c.courseId).name}`])} />
        <div className="inline-flex rounded-full bg-slate-100 p-1 text-sm font-bold">{[['hw', 'Bảng điểm BTVN'], ['att', 'Điểm danh'], ['exam', 'Điểm thi đầu vào / cuối kỳ'], ['rm', 'Nhận xét & phiếu kết quả']].map(([k, l]) => <button key={k} type="button" onClick={() => setTab(k)} className={`cursor-pointer rounded-full px-4 py-1.5 transition ${tab === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>{l}</button>)}</div>
      </div>
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <div className="lift rounded-3xl border border-slate-200/70 bg-white p-5 shadow-soft"><div className="text-xs font-bold uppercase tracking-wider text-slate-500">Buổi đã dạy</div><div className="mt-1 text-3xl font-extrabold text-slate-900">{sh.heldCount}<span className="text-base font-bold text-slate-400"> / {sh.sessions.length}</span></div></div>
        <div className="lift rounded-3xl border border-slate-200/70 bg-white p-5 shadow-soft"><div className="text-xs font-bold uppercase tracking-wider text-slate-500">Điểm BTVN trung bình lớp</div><div className="mt-1 text-3xl font-extrabold text-slate-900">{sh.classAvg === null ? '—' : fmt(sh.classAvg)}</div></div>
        <div className="lift rounded-3xl border border-slate-200/70 bg-white p-5 shadow-soft"><div className="text-xs font-bold uppercase tracking-wider text-slate-500">Chuyên cần trung bình</div><div className="mt-1 text-3xl font-extrabold text-slate-900">{sh.classRate === null ? '—' : `${sh.classRate}%`}</div></div>
      </div>
      {!sh.rows.length ? <Note>Lớp chưa có học viên.</Note> : tab === 'rm' ? <RemarkTable db={db} user={user} sh={sh} /> : tab === 'exam' ? <ExamTable key={sh.cls.id} sh={sh} /> : (
        <div className="table-card mb-5 overflow-auto rounded-3xl border border-slate-200/70 bg-white shadow-soft">
          <table className="w-full min-w-max text-sm">
            <thead><tr className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500"><th className="sticky left-0 z-10 bg-slate-50 px-4 py-3 text-left">Học viên</th>{sh.sessions.map((x) => <th key={x.id} className="px-2 py-3 text-center font-bold" title={dmy(x.date)}>B{x.no}<br /><span className="font-medium normal-case text-slate-400">{sDate(x)}</span></th>)}{tab === 'hw' ? <><th className="px-3 py-3 text-center">Số bài</th><th className="px-3 py-3 text-center">Điểm TB</th></> : <><th className="px-3 py-3 text-center">Có mặt</th><th className="px-3 py-3 text-center">Vắng</th><th className="px-3 py-3 text-center">Chuyên cần</th></>}</tr></thead>
            <tbody>{sh.rows.map((r) => <tr key={r.e.id} className="border-t border-slate-100 hover:bg-orange-50/40"><td className="sticky left-0 z-10 whitespace-nowrap bg-white px-4 py-2 font-semibold text-slate-800">{r.st.name}<br /><small className="font-normal text-slate-400">{r.st.code}</small></td>{r.cells.map((c) => cell(c, tab))}
              {tab === 'hw' ? <><td className="px-3 py-2 text-center">{r.graded}</td><td className="px-3 py-2 text-center text-base font-extrabold text-slate-900">{r.avg === null ? '—' : fmt(r.avg)}</td></> : <><td className="px-3 py-2 text-center font-bold text-emerald-600">{r.present}</td><td className="px-3 py-2 text-center font-bold text-rose-600">{r.absent}</td><td className="px-3 py-2 text-center font-extrabold">{r.rate === null ? '—' : `${r.rate}%`}</td></>}</tr>)}</tbody>
          </table>
        </div>
      )}
      <p className="text-sm text-slate-500">Ghi chú: ✓ có mặt · V vắng · · chưa có dữ liệu. Điểm BTVN nhập ở trang <a href="#/app/attendance" className="font-bold text-blue-700 underline">Điểm danh</a>, thang 0–{CFG.maxScore}; màu xanh từ 8 điểm, đỏ dưới 5. File xuất là CSV, mở bằng Excel.</p>
    </>
  );
}

/* Điểm thi đầu vào (kiểm tra xếp lớp) và cuối kỳ: thang điểm tùy khóa (IELTS 0–9, thang 10, thang 100) */
function ExamTable({ sh }) {
  const { db, user, act } = useStore();
  const [v, setV] = useState(() => Object.fromEntries(sh.rows.map((r) => [r.e.id, { entry: r.e.entryScore ?? '', final: r.e.finalScore ?? '' }])));
  const dirty = sh.rows.filter((r) => String(v[r.e.id].entry) !== String(r.e.entryScore ?? '') || String(v[r.e.id].final) !== String(r.e.finalScore ?? ''));
  const save = () => act(() => { R.atomic(db, () => dirty.forEach((r) => R.saveExamScores(db, user, r.e.id, v[r.e.id]))); return `Đã lưu điểm thi của ${dirty.length} học viên`; });
  const set = (id, k, x) => setV((o) => ({ ...o, [id]: { ...o[id], [k]: x } }));
  const gains = sh.rows.map((r) => R.examGain(r.e)).filter((g) => g !== null), avgGain = gains.length ? Math.round((gains.reduce((a, b) => a + b, 0) / gains.length) * 100) / 100 : null;
  const exportXlsx = () => downloadXlsx(`diem-thi-${sh.cls.code}-${U.today()}`, [{ name: 'Điểm thi', header: 0, rows: [['Mã HV', 'Họ tên', 'Đầu vào', 'Cuối kỳ', 'Tiến bộ'], ...sh.rows.map((r) => [r.st.code, r.st.name, r.e.entryScore ?? '', r.e.finalScore ?? '', R.examGain(r.e) ?? ''])] }]);
  return <>
    <div className="table-card mb-4 overflow-auto rounded-3xl border border-slate-200/70 bg-white shadow-soft"><table className="w-full text-sm"><thead><tr className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500"><th className="px-4 py-3">Học viên</th><th className="px-3 py-3">Điểm đầu vào</th><th className="px-3 py-3">Điểm cuối kỳ</th><th className="px-3 py-3">Tiến bộ</th></tr></thead>
      <tbody>{sh.rows.map((r) => { const g = R.examGain(r.e); return <tr key={r.e.id} className="border-t border-slate-100"><td className="px-4 py-2 font-semibold text-slate-800">{r.st.name}<br /><small className="font-normal text-slate-400">{r.st.code}</small></td>
        <td className="px-3 py-2"><In className="w-28" inputMode="decimal" placeholder="vd 5.0" value={v[r.e.id].entry} onChange={(e) => set(r.e.id, 'entry', e.target.value)} aria-label={`Điểm đầu vào ${r.st.name}`} /></td>
        <td className="px-3 py-2"><In className="w-28" inputMode="decimal" placeholder="vd 6.5" value={v[r.e.id].final} onChange={(e) => set(r.e.id, 'final', e.target.value)} aria-label={`Điểm cuối kỳ ${r.st.name}`} /></td>
        <td className={`px-3 py-2 font-extrabold ${g === null ? 'text-slate-300' : g > 0 ? 'text-emerald-600' : g < 0 ? 'text-rose-600' : 'text-slate-600'}`}>{g === null ? '—' : (g > 0 ? '+' : '') + String(g).replace('.', ',')}</td></tr>; })}</tbody></table></div>
    <div className="mb-4 flex flex-wrap items-center gap-3"><Btn disabled={!dirty.length} onClick={save}>Lưu điểm thi{dirty.length ? ` (${dirty.length})` : ''}</Btn><Btn v="ghost" onClick={exportXlsx}><Icon name="file-xls" className="mr-1.5" /> Xuất Excel</Btn>{avgGain !== null && <span className="text-sm text-slate-600">Tiến bộ trung bình lớp: <b className="text-emerald-600">{avgGain > 0 ? '+' : ''}{String(avgGain).replace('.', ',')}</b> ({gains.length} học viên có đủ 2 điểm)</span>}</div>
    <p className="mb-4 text-sm text-slate-500">Nhập số từ 0 đến 100 theo thang của khóa (IELTS 0–9, thang 10, thang 100). Điểm đầu vào là kết quả bài kiểm tra xếp lớp. Kết quả tốt (có sự đồng ý của học viên) có thể đưa lên trang chủ ở mục Kết quả học viên.</p>
  </>;
}

/* ---------------- Chấm công giáo viên (Quản lý xác nhận ca dạy) ---------------- */
export function Timekeeping() {
  const { db, user, act, openModal } = useStore();
  const today = U.today(), [month, setMonth] = useState(today.slice(0, 7)), [tid, setTid] = useState(''), [sel, setSel] = useState({});
  if (!R.can(user, 'approve')) return <Note>Chỉ Quản lý đào tạo được chấm công và xác nhận ca dạy của giáo viên.</Note>;
  const tk = R.timekeeping(db, { month }), pick = tk.rows.some((r) => r.teacher.id === tid) ? tid : (tk.rows.find((r) => r.awaiting > 0) || tk.rows[0] || { teacher: {} }).teacher.id;
  const cur = tk.rows.find((r) => r.teacher.id === pick), st = (x) => (x.confirm && x.confirm.status) || (x.held ? 'Chờ xác nhận' : '');
  const chosen = cur ? cur.list.filter((x) => sel[x.id] && x.held).map((x) => x.id) : [], awaiting = cur ? cur.list.filter((x) => x.held && !x.confirm).map((x) => x.id) : [];
  const ok = (ids) => act(() => R.confirmSessions(db, user, ids, 'Đã xác nhận'), 'Đã xác nhận') && setSel({});
  const reject = () => openModal(<Form title={`Từ chối ${chosen.length} ca dạy`} ok="Từ chối ca" onSubmit={(fd) => { const m = R.confirmSessions(db, user, chosen, 'Từ chối', fd.get('note')); setSel({}); return m; }}><Fld label="Lý do từ chối (bắt buộc)"><In required name="note" placeholder="Ví dụ: giáo viên không có mặt tại trung tâm" /></Fld></Form>);
  const toggleAll = (on) => setSel(cur ? Object.fromEntries(cur.list.filter((x) => x.held).map((x) => [x.id, on])) : {});
  const exportXlsx = () => downloadXlsx(`cham-cong-giao-vien-${month}`, [{ name: 'Chấm công', header: [2, 5 + tk.rows.length], rows: [
    [`Bảng chấm công giáo viên tháng ${month.slice(5)}/${month.slice(0, 4)}`], [],
    ['Giáo viên', 'Ca theo lịch', 'Đã dạy', 'Đã xác nhận', 'Chờ xác nhận', 'Bị từ chối', 'Chưa điểm danh'], ...tk.rows.map((r) => [r.teacher.name, r.scheduled, r.taught, r.confirmed, r.awaiting, r.rejected, r.missing]), [],
    ['Chi tiết', '', '', '', '', '', ''], ['Giáo viên', 'Ngày', 'Giờ', 'Lớp', 'Buổi', 'Trạng thái', 'Người xác nhận', 'Ghi chú'],
    ...tk.rows.flatMap((r) => r.list.map((x) => [r.teacher.name, dmy(x.date), `${x.start}-${x.end}`, by(db, 'classes', x.classId).code, x.no, x.held ? st(x) : 'Chưa điểm danh', x.confirm ? x.confirm.by : '', x.confirm ? x.confirm.note : ''])),
  ] }]);
  return (
    <>
      <Head title="Chấm công giáo viên"><Btn v="ghost" className="no-print" onClick={exportXlsx}><Icon name="file-xls" className="mr-1.5" /> Xuất bảng chấm công (Excel)</Btn></Head>
      <Note>Giáo viên tự điểm danh học viên; mỗi buổi đã điểm danh là một ca chờ bạn xác nhận. Chỉ ca <b>đã xác nhận</b> mới được công nhận. Nếu giáo viên sửa điểm danh sau khi bạn đã xác nhận, ca tự quay về trạng thái chờ để bạn duyệt lại.</Note>
      <div className="no-print mb-4 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm font-bold text-slate-600">Tháng <In type="month" className="!w-auto" value={month} max={today.slice(0, 7)} onChange={(e) => { if (e.target.value) { setMonth(e.target.value); setSel({}); } }} /></label>
      </div>
      {!tk.rows.length ? <Note>Tháng này chưa có ca dạy nào của lớp đang học.</Note> : <>
        <Table head={['Giáo viên', 'Ca theo lịch', 'Đã dạy', 'Đã xác nhận', 'Chờ xác nhận', 'Từ chối', 'Chưa điểm danh', '']} right={[1, 2, 3, 4, 5, 6]} rows={tk.rows.map((r) => (
          <tr key={r.teacher.id} className={r.teacher.id === pick ? 'bg-orange-50/60' : ''}><td className="font-bold">{r.teacher.name}</td><td className="text-right">{r.scheduled}</td><td className="text-right font-bold">{r.taught}</td><td className="text-right font-bold text-emerald-600">{r.confirmed}</td>
            <td className="text-right font-bold text-amber-600">{r.awaiting}</td><td className="text-right font-bold text-rose-600">{r.rejected}</td><td className="text-right">{r.missing || <Muted>—</Muted>}</td>
            <td className="text-right"><Btn v={r.teacher.id === pick ? 'pri' : 'ghost'} sm onClick={() => { setTid(r.teacher.id); setSel({}); }}>Xem ca</Btn></td></tr>))} />
        {cur && <>
          <H3>Ca dạy của {cur.teacher.name}</H3>
          <div className="no-print mb-3 flex flex-wrap items-center gap-2">
            <Btn disabled={!chosen.length} onClick={() => ok(chosen)}><Icon name="circle-check" className="mr-1.5" /> Xác nhận {chosen.length ? `${chosen.length} ca đã chọn` : 'ca đã chọn'}</Btn>
            <Btn v="ghost" disabled={!awaiting.length} onClick={() => ok(awaiting)}>Xác nhận tất cả ca đang chờ ({awaiting.length})</Btn>
            <Btn v="bad" disabled={!chosen.length} onClick={reject}>Từ chối ca đã chọn…</Btn>
            <Btn v="ghost" onClick={() => toggleAll(true)}>Chọn hết</Btn><Btn v="ghost" onClick={() => toggleAll(false)}>Bỏ chọn</Btn>
          </div>
          <Table head={['', 'Ngày', 'Giờ', 'Lớp', 'Phòng', 'Buổi', 'Có mặt', 'Trạng thái', 'Ghi chú']} rows={cur.list.map((x) => {
            const pres = db.attendance.filter((a) => a.sessionId === x.id && a.status === 'Có mặt').length, tot = db.attendance.filter((a) => a.sessionId === x.id).length;
            return (<tr key={x.id}><td><input type="checkbox" aria-label={`Chọn buổi ${x.no} ngày ${dmy(x.date)}`} disabled={!x.held} checked={!!sel[x.id]} onChange={(e) => setSel({ ...sel, [x.id]: e.target.checked })} /></td>
              <td>{dmy(x.date)}</td><td>{x.start}-{x.end}</td><td className="font-bold">{by(db, 'classes', x.classId).code}</td><td>{by(db, 'rooms', x.roomId).name}</td><td>Buổi {x.no}</td>
              <td>{x.held ? `${pres}/${tot}` : <Muted>—</Muted>}</td>
              <td>{x.held ? <Badge t={st(x)} /> : x.date <= today ? <Badge t="Chưa điểm danh" c="amber" /> : <Badge t="Chưa đến" c="gray" />}</td>
              <td>{x.confirm ? <Muted>{x.confirm.by}, {dmy(x.confirm.at)}{x.confirm.note ? ` — ${x.confirm.note}` : ''}</Muted> : x.confirmReset && x.held ? <Muted>Đã sửa điểm danh, cần duyệt lại</Muted> : null}</td></tr>);
          })} />
        </>}
      </>}
    </>
  );
}

/* ---------------- Thời khóa biểu ---------------- */
export function Timetable() {
  const { db, user, openModal } = useStore();
  const isT = user.role === 'teacher', [mode, setMode] = useState('week'), stats = isT ? R.teacherStats(db, user.teacherId) : null;
  const [mon, setMon] = useState(U.monday(U.today())), [tb, setTb] = useState(''), [tt, setTt] = useState(''), [tr, setTr] = useState('');
  const today = U.today(), days = [...Array(7)].map((_, i) => U.addDays(mon, i));
  const mine = (s) => (!isT || s.teacherId === user.teacherId) && (!tb || by(db, 'classes', s.classId).branchId === tb) && (!tt || s.teacherId === tt) && (!tr || s.roomId === tr);
  const all = db.sessions.filter(mine).slice().sort((x, y) => (x.date + x.start).localeCompare(y.date + y.start));
  const weekCount = all.filter((s) => s.date >= days[0] && s.date <= days[6]).length;
  const nextS = all.find((s) => s.date >= today && !s.held) || all.find((s) => s.date >= today);
  const myClasses = new Set(all.filter((s) => s.date >= today).map((s) => s.classId)).size;
  const upcoming = all.filter((s) => s.date >= today);
  const gotoNext = () => nextS && setMon(U.monday(nextS.date));
  const canMark = (s) => s.date <= today && by(db, 'classes', s.classId).status === 'Đang học';
  const card = (s) => {
    const c = by(db, 'classes', s.classId);
    return (
      <div key={s.id} className={`mb-2 rounded-xl border-l-4 px-2.5 py-2 text-xs shadow-2xs transition hover:scale-[1.02] ${s.held ? 'border-emerald-500 bg-emerald-50/70 text-emerald-950' : 'border-blue-500 bg-blue-50/70 text-blue-950'}`}>
        <b className="block text-[13px]">{s.start} - {s.end}</b>
        <div className="font-semibold text-slate-800">{c.code} · Buổi {s.no}</div>
        <div className="mt-0.5 text-[11px] text-slate-500">{by(db, 'rooms', s.roomId).name}{isT ? '' : ` · ${by(db, 'teachers', s.teacherId).name.split(' ').slice(-1)[0]}`}</div>
        {isT && canMark(s) && <a href={`#/app/attendance/${s.id}`} className="no-print mt-1.5 inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-blue-700 no-underline shadow-2xs hover:bg-blue-50"><Icon name="clipboard-check" /> Điểm danh</a>}
      </div>
    );
  };
  return (
    <>
      <Head title={isT ? 'Lịch dạy của tôi' : 'Thời khóa biểu đào tạo'}>
        {isT && <Btn v="ghost" className="no-print" onClick={() => window.print()}><Icon name="print" className="mr-1.5" /> In lịch</Btn>}
        {R.can(user, 'klass') && <Btn v="ghost" className="no-print" data-testid="open-shift" onClick={() => openModal(<BulkShiftForm />)}><Icon name="calendar-days" className="mr-1.5" /> Dời lịch nghỉ lễ</Btn>}
        {mode === 'week' && <><Btn v="ghost" onClick={() => setMon(U.addDays(mon, -7))}>‹ Tuần trước</Btn>
        <Btn v="ghost" onClick={() => setMon(U.monday(today))}>Tuần này</Btn>
        <Btn v="ghost" onClick={() => setMon(U.addDays(mon, 7))}>Tuần sau ›</Btn></>}
      </Head>
      {isT && (
        <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="lift rounded-3xl border border-slate-200/70 bg-white p-5 shadow-soft"><div className="text-xs font-bold uppercase tracking-wider text-slate-500">Buổi dạy tuần này</div><div className="mt-1 text-3xl font-extrabold text-slate-900">{weekCount}</div></div>
          <div className="lift rounded-3xl border border-slate-200/70 bg-white p-5 shadow-soft"><div className="text-xs font-bold uppercase tracking-wider text-slate-500">Buổi dạy tiếp theo</div>{nextS ? <><div className="mt-1 text-lg font-extrabold text-slate-900">{nextS.date === today ? 'Hôm nay' : `${U.DOW[U.dow(nextS.date)]}, ${dmy(nextS.date)}`} · {nextS.start}</div><div className="text-sm text-slate-500">{by(db, 'classes', nextS.classId).code} · {by(db, 'rooms', nextS.roomId).name}</div></> : <div className="mt-1 text-sm text-slate-500">Chưa có buổi dạy nào sắp tới.</div>}</div>
          <button type="button" onClick={() => setMode('stats')} className="lift flex cursor-pointer flex-col items-start justify-start rounded-3xl border border-slate-200/70 bg-white p-5 text-left shadow-soft"><div className="text-xs font-bold uppercase tracking-wider text-slate-500">Ca đã dạy</div><div className="mt-1 text-3xl font-extrabold text-slate-900">{stats.taught}<span className="text-base font-bold text-slate-400"> / {stats.total}</span></div><div className="text-sm text-slate-500">Tháng này: <b className="text-slate-800">{stats.thisMonth}</b> ca</div></button>
          <div className="lift rounded-3xl border border-slate-200/70 bg-white p-5 shadow-soft"><div className="text-xs font-bold uppercase tracking-wider text-slate-500">Lớp đang phụ trách</div><div className="mt-1 text-3xl font-extrabold text-slate-900">{myClasses}</div></div>
        </div>
      )}
      <div className="no-print mb-4 flex flex-wrap items-center gap-3">
        <span className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-1.5 font-bold text-slate-800 shadow-2xs">
          <Icon name="calendar-week" className="text-blue-600" /> {mode === 'week' ? `${dmy(days[0])} – ${dmy(days[6])}` : mode === 'stats' ? 'Ca dạy của tôi' : 'Các buổi sắp tới'}
        </span>
        {isT && <div className="inline-flex rounded-full bg-slate-100 p-1 text-sm font-bold">{[['week', 'Theo tuần'], ['list', 'Danh sách'], ['stats', 'Thống kê ca dạy']].map(([k, l]) => <button key={k} type="button" onClick={() => setMode(k)} className={`cursor-pointer rounded-full px-4 py-1.5 transition ${mode === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>{l}</button>)}</div>}
        {!isT && <Filter value={tb} onChange={(e) => { setTb(e.target.value); setTr(''); }} ph="Tất cả chi nhánh" options={db.branches.map((b) => [b.id, b.name])} />}
        {!isT && <Filter data-testid="tt-teacher" value={tt} onChange={(e) => setTt(e.target.value)} ph="Tất cả giáo viên" options={db.teachers.map((t) => [t.id, t.name])} />}
        {!isT && <Filter data-testid="tt-room" value={tr} onChange={(e) => setTr(e.target.value)} ph="Tất cả phòng" options={db.rooms.filter((r) => !tb || r.branchId === tb).map((r) => [r.id, r.name])} />}
        {!isT && (tb || tt || tr) && <Btn v="ghost" sm onClick={() => { setTb(''); setTt(''); setTr(''); }}>Xóa bộ lọc</Btn>}
        {mode === 'week' && weekCount === 0 && nextS && <Btn v="ghost" sm onClick={gotoNext}>Đến tuần có buổi dạy gần nhất →</Btn>}
      </div>
      {mode === 'stats' && isT ? <TeacherStats db={db} user={user} stats={stats} /> : mode === 'list' ? (
        upcoming.length ? <Table head={['Ngày', 'Thứ', 'Giờ', 'Lớp', 'Phòng', 'Buổi', '']} rows={upcoming.map((s) => <tr key={s.id}><td>{dmy(s.date)}{s.date === today && <span className="ml-2 rounded-full bg-blue-50 px-2 py-0.5 text-xs font-bold text-blue-700">Hôm nay</span>}</td><td>{U.DOW[U.dow(s.date)]}</td><td className="font-bold">{s.start} - {s.end}</td><td className="font-bold">{by(db, 'classes', s.classId).code}</td><td>{by(db, 'rooms', s.roomId).name}</td><td>Buổi {s.no}</td><td>{canMark(s) ? <LinkBtn v="ghost" sm href={`#/app/attendance/${s.id}`}><Icon name="clipboard-check" className="mr-1" /> Điểm danh</LinkBtn> : <Muted>{s.held ? 'Đã dạy' : 'Chưa đến buổi học'}</Muted>}</td></tr>)} /> : <Note>Chưa có buổi dạy nào sắp tới.</Note>
      ) : (
        <div className="grid grid-cols-[repeat(7,minmax(130px,1fr))] gap-3 overflow-auto pb-4">
          {days.map((d) => (
            <div key={d} className={`min-h-36 rounded-2xl border p-3 transition-all duration-200 ${d === today ? 'border-blue-500 bg-blue-50/25 shadow-md ring-2 ring-blue-400/20' : 'border-slate-200/80 bg-white shadow-2xs hover:border-blue-200'}`}>
              <h4 className={`mb-2.5 text-xs font-bold uppercase tracking-wider ${d === today ? 'text-blue-600' : 'text-slate-500'}`}>
                {U.DOW[U.dow(d)]} · {dmy(d).slice(0, 5)} {d === today && <span className="ml-1 rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] text-white">Hôm nay</span>}
              </h4>
              {db.sessions.filter((s) => s.date === d && mine(s)).sort((x, y) => x.start.localeCompare(y.start)).map(card)}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/* ---------------- Tư vấn, báo cáo, kiểm thử ---------------- */
function ConvertLead({id}) {
  const {db,user}=useStore();
  const lead=db.leads.find(l=>l.id===id);
  if(!lead) return <Note>Không tìm thấy yêu cầu tư vấn.</Note>;
  return <Form title="Tạo hồ sơ học viên từ tư vấn" onSubmit={fd=>{R.need(user,'lead'); return R.atomic(db,()=>{if(lead.studentId || lead.status==='Đã ghi danh') throw Error('Yêu cầu đã được xử lý.');const raw=Object.fromEntries(fd); const phone=String(raw.phone).replace(/\D/g,'');if(db.students.some(st=>String(st.phone).replace(/\D/g,'')===phone)) throw Error('Số điện thoại đã có trong hồ sơ. Hãy kiểm tra học viên hiện tại.');let n=1;while(db.students.some(st=>st.code===`HV${String(n).padStart(4,'0')}`))n++; R.saveMaster(db,user,'students',null,{...raw,code:`HV${String(n).padStart(4,'0')}`,status:'Hoạt động'});lead.studentId=db.students.at(-1).id;lead.status='Đã tạo hồ sơ';return 'Đã tạo hồ sơ. Tiếp tục đăng ký lớp ở mục Đăng ký học.';});}}>
    <Fld label="Họ và tên"><In name="name" required defaultValue={lead.name}/></Fld><Fld label="Điện thoại"><In name="phone" required defaultValue={lead.phone}/></Fld><Fld label="Ngày sinh"><In name="dob" required type="date" max={U.today()}/></Fld><Fld label="Email (không bắt buộc)"><In name="email" type="email"/></Fld><Fld label="Trình độ"><Sel name="level" options={statuses(['A1','A2','B1','B2','C1'])}/></Fld>
  </Form>;
}
export function Leads() {
  const {db,commit,user,openModal,toast}=useStore(); const [q,setQ]=useState(''), [st,setSt]=useState('');
  if(!R.canView(user,'lead')) return <Note>Không có quyền truy cập.</Note>;
  const rows=db.leads.filter(l=>(!st||l.status===st)&&`${l.name} ${l.phone} ${l.course} ${l.branch||''} ${l.need||''}`.toLowerCase().includes(q.toLowerCase())).slice().reverse();
  const fresh=db.leads.filter(l=>l.status==='Mới'&&!l.studentId).length;
  const importFile=async(f)=>{
    try{ const {add,dup,errors}=parseLeadRows(await readTableFile(f),db);
      if(add.length){db.leads.push(...add); if(!commit(`Nhập ${add.length} khách tư vấn từ tệp`)) return;}
      toast(`Đã nhập ${add.length} khách mới${dup?`, bỏ qua ${dup} khách đã có`:''}${errors.length?`, ${errors.length} dòng lỗi (${errors.slice(0,2).join(' ')})`:''}.`, add.length||!errors.length?'ok':'err');
    }catch(e){toast(e.message||String(e),'err');}
  };
  return <><Head title="Yêu cầu tư vấn tuyển sinh"><label className="cursor-pointer"><input type="file" hidden accept=".xlsx,.csv" onChange={e=>{const f=e.target.files[0]; e.target.value=''; if(f) importFile(f);}}/><span className="inline-flex items-center rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"><Icon name="upload" className="mr-1.5"/> Nhập từ Google Sheets / Excel</span></label></Head>
  <Note>Khách gửi form trên website công khai được ghi vào Google Sheets (hoặc nơi nhận đã cấu hình), không tự vào máy này. Tải bảng tính về (.xlsx hoặc .csv) rồi bấm "Nhập từ Google Sheets / Excel": khách đã nhập rồi sẽ tự bỏ qua. {fresh>0&&<b>Đang có {fresh} khách mới chưa gọi.</b>}</Note>
  <div className="mb-4 flex flex-wrap gap-2.5"><In className="max-w-sm" placeholder="Tìm tên, điện thoại, khóa học, cơ sở, nhu cầu" value={q} onChange={e=>setQ(e.target.value)}/><Filter value={st} onChange={e=>setSt(e.target.value)} ph="Mọi trạng thái" options={statuses(['Mới','Đã liên hệ','Đã ghi danh'])}/></div>
  <Table head={['Ngày','Họ tên','Điện thoại','Nhu cầu','Khóa quan tâm','Cơ sở','Ghi chú','Nguồn','Trạng thái','Thao tác']} rows={rows.map(l=><tr key={l.id}><td>{dmy(l.createdAt)}</td><td>{l.name}</td><td><a className="font-semibold text-blue-600" href={`tel:${l.phone}`}>{l.phone}</a> <a className="ml-1 text-xs font-bold text-[#0068ff]" href={`https://zalo.me/${l.phone}`} target="_blank" rel="noopener">Zalo</a></td><td>{l.need||'—'}</td><td>{l.course}</td><td>{l.branch||'—'}</td><td>{l.note}</td><td>{l.source||'—'}</td><td>{l.studentId ? <Badge t={db.enrollments.some(e=>e.studentId===l.studentId && R.LIVE.includes(e.status))?'Đã ghi danh':'Đã tạo hồ sơ'}/> : l.status==='Đã ghi danh' ? <Badge t={l.status}/> : <Sel value={l.status} options={statuses(['Mới','Đã liên hệ'])} onChange={e=>{l.status=e.target.value;commit('Cập nhật trạng thái tư vấn');}}/>}</td><td>{!l.studentId && l.status!=='Đã ghi danh' && <Btn sm onClick={()=>openModal(<ConvertLead id={l.id}/>)}>Tạo hồ sơ</Btn>}{l.studentId && <LinkBtn sm href="#/app/enrollments">Đăng ký học</LinkBtn>}</td></tr>)}/></>;
}

export function Reports() {
  const { db } = useStore();
  const [termId, setTermId] = useState(''), [from, setFrom] = useState(''), [to, setTo] = useState('');
  const r = R.report(db, { termId, from, to }), maxRev = Math.max(1, ...r.byBranch.map((x) => x.revenue)), cls = db.classes.filter((c) => ['Mở đăng ký', 'Đang học'].includes(c.status) && (!termId || c.termId === termId));
  const exportXlsx = () => downloadXlsx(`bao-cao-${U.today()}`, [{ name: 'Chi nhánh', header: 0, rows: [['Chi nhánh', 'Số lớp', 'Đang học', 'Số đăng ký', 'Học viên (không trùng)', 'Doanh thu đã thu', 'Còn phải thu'], ...r.byBranch.map((x) => [x.b.name, x.classes, x.running, x.students, x.uniqueStudents, x.revenue, x.receivable])] },
    { name: 'Khóa học', header: 0, rows: [['Khóa học', 'Số lớp', 'Số đăng ký', 'Học viên (không trùng)'], ...r.byCourse.map((x) => [x.co.name, x.classes, x.students, x.uniqueStudents])] }]);
  return (
    <>
      <Head title="Báo cáo đào tạo & doanh thu"><Btn v="ghost" className="no-print" onClick={exportXlsx}><Icon name="file-xls" className="mr-1.5" /> Xuất Excel</Btn><Btn v="ghost" className="no-print" onClick={() => window.print()}><Icon name="print" className="mr-1.5" /> In báo cáo</Btn></Head>
      <div className="no-print mb-4 flex flex-wrap items-center gap-2.5">
        <Filter value={termId} onChange={(e) => setTermId(e.target.value)} ph="Tất cả các đợt" options={db.terms.map((t) => [t.id, t.name])} />
        <label className="flex items-center gap-1.5 text-sm text-slate-500">Thu từ <In type="date" className="w-auto" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="flex items-center gap-1.5 text-sm text-slate-500">đến <In type="date" className="w-auto" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <span className="text-sm text-slate-500">Khoảng ngày áp dụng cho doanh thu, hoàn tiền và chuyên cần.</span>
      </div>
      <H3>Theo chi nhánh</H3>
      <Table head={['Chi nhánh', 'Số lớp', 'Đang học', 'Số đăng ký', 'Học viên (không trùng)', 'Doanh thu đã thu', '', 'Còn phải thu']} right={[5, 7]} rows={r.byBranch.map((x) => <tr key={x.b.id}><td><b>{x.b.name}</b></td><td>{x.classes}</td><td>{x.running}</td><td>{x.students}</td><td>{x.uniqueStudents}</td><td className="text-right font-semibold text-emerald-600">{vnd(x.revenue)}</td><td className="w-36"><Bar v={x.revenue} max={maxRev} /></td><td className="text-right font-semibold text-rose-600">{vnd(x.receivable)}</td></tr>)} />
      <H3>Theo khóa học</H3>
      <Table head={['Khóa học', 'Số lớp', 'Số đăng ký', 'Học viên (không trùng)']} rows={r.byCourse.map((x) => <tr key={x.co.id}><td>{x.co.name}</td><td>{x.classes}</td><td>{x.students}</td><td>{x.uniqueStudents}</td></tr>)} />
      <H3>Mức độ lấp đầy lớp đang mở</H3>
      <Table head={['Lớp', 'Sĩ số', 'Tỷ lệ lấp đầy']} rows={cls.map((c) => { const n = R.live(db, c.id).length; return <tr key={c.id}><td>{c.code}</td><td>{n}/{CFG.maxStudents}</td><td className="w-64"><Bar v={n} max={CFG.maxStudents} /></td></tr>; })} />
      <div className="grid gap-4 md:grid-cols-3">
        <Card><span className="text-slate-500 text-xs block mb-1">Học viên không trùng đang học</span><b className="text-2xl font-bold text-slate-900">{r.uniqueStudents}</b></Card>
        <Card><span className="text-slate-500 text-xs block mb-1">Tỷ lệ chuyên cần</span><b className="text-2xl font-bold text-slate-900">{r.attRate == null ? '—' : Math.round(r.attRate * 100) + '%'}</b></Card>
        <Card><span className="text-slate-500 text-xs block mb-1">Đã hoàn tiền</span><b className="text-2xl font-bold text-rose-600">{vnd(r.refunded)}</b></Card>
      </div>
    </>
  );
}

/* ---------------- Nhật ký thao tác ---------------- */
export function AuditPage() {
  const { db } = useStore();
  const [q, setQ] = useState(''), [page, setPage] = useState(1);
  const list = (db.audit || []).slice().reverse().filter((a) => !q || `${a.by} ${a.action} ${a.summary.join(' ')}`.toLowerCase().includes(q.toLowerCase()));
  const { rows, pager } = paginate(list, page, setPage, 12);
  const COL = { students: 'Học viên', classes: 'Lớp', sessions: 'Buổi học', enrollments: 'Đăng ký', payments: 'Phiếu thu', requests: 'Yêu cầu', users: 'Tài khoản', rooms: 'Phòng', courses: 'Khóa học', terms: 'Đợt', teachers: 'Giáo viên', branches: 'Chi nhánh', attendance: 'Điểm danh', reservations: 'Bảo lưu', leads: 'Tư vấn', ledger: 'Sổ số dư' };
  return (
    <>
      <Head title="Nhật ký thao tác hệ thống" />
      <Note>Mỗi lần lưu dữ liệu, hệ thống tự động ghi lại <b>ai</b> đã làm gì, <b>lúc nào</b> và giá trị <b>trước → sau</b>. Giữ tối đa 500 mục gần nhất.</Note>
      <div className="mb-4"><In className="max-w-sm" placeholder="Tìm theo người thực hiện, thao tác…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>
      <Table head={['Thời gian', 'Người thực hiện', 'Thao tác', 'Thay đổi']} rows={rows.map((a) => (
        <tr key={a.id}><td className="whitespace-nowrap font-medium text-slate-500 text-xs">{new Date(a.at).toLocaleString('vi-VN')}</td><td><span className="font-semibold text-slate-800">{a.by}</span><br /><Muted>{ROLE[a.role] || 'Khách'}</Muted></td><td className="font-semibold text-slate-900">{a.action}</td>
          <td><div className="flex flex-wrap gap-1">{a.summary.map((s) => <Badge key={s} t={s} c="blue" />)}</div>
            {a.details.length > 0 && <details className="mt-1.5 text-xs"><summary className="cursor-pointer text-indigo-600 hover:text-indigo-800">Chi tiết ({a.details.length})</summary>
              <ul className="mt-1 space-y-0.5">{a.details.map((d, i) => <li key={i}><b>{COL[d.col] || d.col}</b> {d.op} <b>{d.label}</b>{d.fields && Object.entries(d.fields).map(([k, [o, n]]) => <span key={k} className="ml-2 text-slate-500">{k}: <s>{o || '∅'}</s> → {n || '∅'}</span>)}</li>)}</ul></details>}</td></tr>
      ))} />
      {pager}
    </>
  );
}
