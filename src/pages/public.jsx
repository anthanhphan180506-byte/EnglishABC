import { useEffect, useState } from 'react';
import { lockout, fmtSecs, MAX_USER } from '../lib/lockout.js';
import { useStore } from '../store.jsx';
import { Fld, In } from '../ui.jsx';
import { U } from '../lib/rules.js';
import { ROLE } from '../lib/util.js';
import { Icon } from '../icons.jsx';
import { Landing as LandingView } from './landing.jsx';
import { publicData } from '../lib/site-data.js';
import { SITE } from '../site.config.js';
export const SLOGAN = SITE.slogan;
const Ic = ({name, className = '', weight}) => <Icon name={name} className={className} weight={weight} />;
const Logo = ({light}) => <a href="#/" className="flex items-center gap-2.5 no-underline"><span className="abc-logo">A</span><b className={`text-[1.35rem] font-extrabold tracking-tighter ${light ? 'text-white' : 'text-slate-900'}`}>abc english.</b></a>;

/* Trang chủ trong phần mềm nội bộ: dữ liệu lấy trực tiếp từ CSDL, khách để lại thông tin được lưu vào mục Tư vấn */
export function Landing() {
  const { db, user, commit } = useStore();
  const saveLocal = (lead) => {
    db.leads.push({ id: U.id('ld'), name: lead.name, phone: lead.phone, need: lead.need, course: lead.course, branch: lead.branch, note: lead.note, source: lead.source, status: 'Mới', createdAt: U.today() });
    return commit('Khách gửi yêu cầu tư vấn');
  };
  return <LandingView data={publicData(db)} user={user} saveLocal={saveLocal} internal />;
}

export function Login() {
  const { db, setUser } = useStore();
  const [err, setErr] = useState(''), [lock, setLock] = useState({ locked: false, secs: 0, user: '' });
  useEffect(() => { // đếm ngược thời gian khóa
    if (!lock.locked) return undefined;
    const t = setInterval(() => { const st = lockout.status(lock.user); setLock((x) => ({ ...x, ...st })); if (!st.locked) setErr(''); }, 1000);
    return () => clearInterval(t);
  }, [lock.locked, lock.user]);
  const submit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target), name = String(fd.get('u') || '').trim();
    const st = lockout.status(name); if (st.locked) { setLock({ ...st, user: name }); return setErr(`Đăng nhập tạm khóa do nhập sai nhiều lần. Thử lại sau ${fmtSecs(st.secs)}.`); }
    const u = db.users.find((x) => x.username === name && x.password === fd.get('p'));
    if (!u) { const r = lockout.fail(name); if (r.locked) { setLock({ ...r, user: name }); return setErr(`Nhập sai quá ${MAX_USER} lần. Đăng nhập tạm khóa ${fmtSecs(r.secs)}.`); } return setErr(`Sai tên đăng nhập hoặc mật khẩu.${r.left <= 2 ? ` Còn ${r.left} lần thử trước khi bị khóa tạm.` : ''}`); }
    lockout.ok(name); setUser(u);
    location.hash = '#/app/dashboard';
  };
  const fill = (u) => {
    document.querySelector('[name=u]').value = u;
    document.querySelector('[name=p]').value = '123456';
    const st = lockout.status(u); setLock({ ...st, user: u }); setErr('');
  };

  return (
    <div className="abc-public animate-fade-in grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* ── Cột trái: poster theo mẫu Figma ── */}
      <div className="relative hidden overflow-hidden bg-slate-900 lg:flex lg:flex-col">
        <span className="absolute -right-24 -top-24 size-96 rounded-full bg-blue-500 animate-[drift-a_16s_ease-in-out_infinite]" />
        <span className="absolute -bottom-24 right-20 size-64 rounded-full bg-amber-400 animate-[drift-b_13s_ease-in-out_infinite]" /><span className="abc-dots light !z-0" /><span className="abc-ring -left-24 top-1/3 size-[26rem] !border-white/10" />
        <span className="absolute bottom-52 right-12 size-24 rounded-full bg-teal-500 abc-float" />
        <div className="relative z-10 flex h-full flex-col justify-between p-14">
          <Logo light />
          <div>
            <span className="abc-pill !border-white/20 !bg-white/10 !text-amber-300">Hệ thống quản lý đào tạo</span>
            <h2 className="mt-6 text-6xl font-extrabold leading-[.98] tracking-tighter text-white">
              Learn Today,<br />Lead<br /><span className="gradient-text">Tomorrow.</span>
            </h2>
            <p className="mt-6 max-w-sm text-base font-medium leading-relaxed text-slate-300">
              Quản lý lớp học, điểm danh, xếp lịch dạy và học phí tập trung tại một nơi. Nhanh – Chuẩn – Minh bạch.
            </p>
            <div className="abc-float mt-8 max-w-sm rounded-3xl bg-white p-5 shadow-2xl shadow-black/20"><p className="font-extrabold text-slate-900">Học hôm nay – Dẫn đầu ngày mai.</p><p className="mt-2 text-sm text-slate-600">Cổng nội bộ dành cho nhân viên và giáo viên. Đây là hệ thống demo lưu dữ liệu trên trình duyệt.</p></div>
          </div>
          <p className="text-xs font-semibold text-slate-400">© {new Date().getFullYear()} ABC English Center · All rights reserved.</p>
        </div>
      </div>

      {/* ── Cột phải: form đăng nhập ── */}
      <div className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="w-full max-w-md animate-pop">
          <div className="mb-6 lg:hidden"><Logo /></div>
          <div className="page-in rounded-[2rem] border border-slate-200/70 bg-white p-8 shadow-soft md:p-10">
            <div className="mb-7">
              <div className="mb-5 grid size-14 place-items-center rounded-2xl bg-blue-500 text-xl text-white shadow-lg shadow-blue-500/30"><Ic name="lock" weight="fill" /></div>
              <h1 className="text-4xl font-extrabold tracking-tighter text-slate-900">Đăng nhập</h1>
              <p className="mt-1.5 text-sm font-medium text-slate-500">Hệ thống quản lý nội bộ Trung tâm tiếng Anh ABC</p>
            </div>
            <Fld label="Tên đăng nhập">
              <div className="relative">
                <Icon name="user" className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-slate-400" />
                <In required name="u" autoComplete="username" autoFocus placeholder="Nhập tên đăng nhập" className="h-12 pl-11" onChange={(e) => { const n = e.target.value.trim(), st = lockout.status(n); setLock({ ...st, user: n }); if (!st.locked) setErr(''); }} />
              </div>
            </Fld>
            <Fld label="Mật khẩu">
              <div className="relative">
                <Icon name="key" className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-slate-400" />
                <In required name="p" type="password" autoComplete="current-password" placeholder="••••••••" className="h-12 pl-11" />
              </div>
            </Fld>
            {(err || lock.locked) && (
              <p key={lock.locked ? 'lock' : err} className="mb-3 flex animate-pop items-center gap-2 rounded-2xl border border-red-100 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-600">
                <Ic name="circle-exclamation" /> {lock.locked ? `Đăng nhập tạm khóa do nhập sai nhiều lần. Thử lại sau ${fmtSecs(lock.secs)}.` : err}
              </p>
            )}
            <button type="submit" disabled={lock.locked} className="abc-primary navy mt-2 w-full !py-4 text-base disabled:cursor-not-allowed disabled:opacity-60">
              Đăng nhập hệ thống <Ic name="arrow-right" />
            </button>
            {/* Tài khoản demo */}
            <div className="mt-7 rounded-3xl bg-slate-100 p-4">
              <p className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                <Ic name="circle-info" className="text-slate-400" /> Tài khoản demo (mật khẩu: 123456)
              </p>
              <div className="space-y-2">
                {db.users.map((u, i) => (
                  <button type="button" key={u.id} onClick={() => fill(u.username)} className="flex w-full cursor-pointer items-center gap-3 rounded-full bg-white px-3 py-2 text-left text-xs transition hover:ring-2 hover:ring-blue-300">
                    <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${['bg-blue-500 text-white','bg-amber-400 text-slate-900','bg-teal-500 text-white'][i % 3]}`}>{u.username[0]?.toUpperCase()}</span>
                    <div><b className="text-slate-900">{u.username}</b><span className="text-slate-500"> · {ROLE[u.role]}{u.role === 'teacher' ? ` – ${u.name}` : ''}</span></div>
                    <Ic name="chevron-right" className="ml-auto text-xs text-slate-300" />
                  </button>
                ))}
              </div>
            </div>
          </div>
          <a href="#/" className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 transition-colors hover:text-blue-500">
            <Ic name="arrow-left" /> Quay lại trang giới thiệu
          </a>
        </form>
      </div>
    </div>
  );
}
