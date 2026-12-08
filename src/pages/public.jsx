import { useState } from 'react';
import { useStore } from '../store.jsx';
import { Fld, In, Sel } from '../ui.jsx';
import { Reveal, CountUp, Tilt, Marquee, ScrollProgress, BackToTop, useScrolled, useSpotlight, confetti } from '../fx.jsx';
import { R, U, CFG } from '../lib/rules.js';
import { by, vnd, dmy, ROLE } from '../lib/util.js';
import { Icon } from '../icons.jsx';
export const SLOGAN = 'Learn Today, Lead Tomorrow.';
const Ic = ({name, className = '', weight}) => <Icon name={name} className={className} weight={weight} />;
const Logo = ({light}) => <a href="#/" className="flex items-center gap-2.5 no-underline"><span className="abc-logo">A</span><b className={`text-[1.35rem] font-extrabold tracking-tighter ${light ? 'text-white' : 'text-slate-900'}`}>abc english.</b></a>;
const nav = [['ve-chung-toi','Giới thiệu'],['khoa-hoc','Khóa học'],['lop-mo','Lịch khai giảng'],['giang-vien','Giáo viên'],['chi-nhanh','Cơ sở']];
const scrollTo = id => document.getElementById(id)?.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
const SectionTitle = ({eyebrow,title,desc,light}) => <Reveal className="mb-10 max-w-2xl"><p className="abc-eyebrow">{eyebrow}</p><h2 className={`abc-heading ${light ? '!text-white' : ''}`}>{title}</h2>{desc && <p className={`mt-4 leading-relaxed ${light ? 'text-slate-300' : 'text-slate-600'}`}>{desc}</p>}</Reveal>;
function LeadForm({selection}) {
  const {db,commit,toast} = useStore();
  const [course,setCourse] = useState(selection.course || '');
  const [branch,setBranch] = useState(selection.branch || '');
  const [err,setErr] = useState('');
  function submit(e){
    e.preventDefault(); const form=e.currentTarget, fd=new FormData(form);
    const name=String(fd.get('name')||'').trim(), phone=String(fd.get('phone')||'').replace(/\s/g,'');
    if(!name || !/^0[0-9]{9,10}$/.test(phone) || !db.courses.some(c=>c.name===course) || !db.branches.some(b=>b.name===branch)){setErr('Vui lòng kiểm tra họ tên, số điện thoại, khóa học và cơ sở.');return;}
    const note=[selection.classCode ? `Quan tâm lớp ${selection.classCode}` : '',String(fd.get('note')||'').trim()].filter(Boolean).join(' · ');
    db.leads.push({id:U.id('ld'),name,phone,course,branch,note,status:'Mới',createdAt:U.today()});
    if(commit('Gửi yêu cầu tư vấn')){form.reset();setCourse('');setBranch('');setErr('');toast('Đã lưu yêu cầu tư vấn trên trình duyệt này.','ok');confetti();}
  }
  return <form onSubmit={submit} className="rounded-[2rem] bg-white p-6 text-slate-900 shadow-2xl shadow-slate-900/20 md:p-8"><h3 className="mb-5 text-2xl font-extrabold tracking-tight text-slate-900">Đăng ký nhận tư vấn</h3><Fld label="Họ và tên"><In name="name" required maxLength={100} placeholder="Nhập họ tên" /></Fld><Fld label="Số điện thoại"><In name="phone" required type="tel" placeholder="09xxxxxxxx" /></Fld><Fld label="Khóa học quan tâm"><Sel required value={course} onChange={e=>setCourse(e.target.value)} options={db.courses.map(c=>[c.name,c.name])} ph="Chọn khóa học" /></Fld><Fld label="Cơ sở"><Sel required value={branch} onChange={e=>setBranch(e.target.value)} options={db.branches.map(b=>[b.name,b.name])} ph="Chọn cơ sở" /></Fld>{selection.classCode && <p className="mb-3 rounded-2xl bg-amber-300/20 px-4 py-2 text-sm font-semibold text-slate-800">Lớp quan tâm: {selection.classCode} (chưa giữ chỗ)</p>}<Fld label="Mục tiêu học tập (không bắt buộc)"><In name="note" maxLength={500} placeholder="Bạn muốn cải thiện kỹ năng nào?" /></Fld>{err && <p role="alert" className="mb-3 text-sm font-bold text-red-600">{err}</p>}<button className="abc-primary navy w-full" type="submit">Nhận tư vấn ngay <Ic name="arrow-right" /></button><p className="mt-3 text-xs text-slate-500">Bản demo: dữ liệu chỉ lưu trên trình duyệt này, không gửi đến máy chủ. Vui lòng dùng thông tin mẫu.</p></form>;
}
export function Landing(){
 const {db,user}=useStore(); const [menu,setMenu]=useState(false), [selection,setSelection]=useState({key:0}); const scrolled=useScrolled(10); useSpotlight();
 const open=db.classes.filter(c=>c.status==='Mở đăng ký');
 const teachers=db.teachers.filter(t=>t.status==='Đang dạy');
 const stats=[[db.branches.length,'Cơ sở đào tạo'],[db.courses.length,'Chương trình học'],[teachers.length,'Giáo viên đang dạy'],[db.enrollments.filter(e=>e.status==='Hoàn thành').length,'Lượt hoàn thành khóa']];
 const consult=(course='',branch='',classCode='')=>{setSelection(s=>({key:s.key+1,course,branch,classCode}));scrollTo('tu-van');};
 const jump=(id)=>(e)=>{e.preventDefault();setMenu(false);scrollTo(id);};
 const method=[['users','Lớp nhỏ, nhiều tương tác',`Tối đa ${CFG.maxStudents} học viên mỗi lớp để giáo viên theo sát từng người.`],['route','Lộ trình rõ ràng','Chọn khóa theo cấp độ và mục tiêu, mở lớp theo chu kỳ 3 tháng.'],['arrows-rotate','Linh hoạt khi bận','Hỗ trợ chuyển lớp, bảo lưu và học bù theo quy định của trung tâm.'],['chart-line','Theo sát tiến bộ','Điểm danh từng buổi, công nợ và báo cáo minh bạch.']];
 return <div className="abc-public animate-fade-in overflow-x-clip"><ScrollProgress/><BackToTop/>
 <header className={`abc-header ${scrolled?'scrolled':''}`}><div className="abc-wrap"><div className="flex items-center justify-between gap-4"><Logo/><nav aria-label="Điều hướng chính" className="abc-navpill hidden lg:flex">{nav.map(([id,label])=><a key={id} href={`#${id}`} onClick={jump(id)}>{label}</a>)}</nav><div className="flex items-center gap-2"><a className="abc-primary navy !px-5 !py-3" href={user?'#/app':'#/login'}>{user?'Vào hệ thống':'Đăng nhập'} <Ic name="arrow-right"/></a><button className="abc-secondary !px-4 lg:hidden" aria-label="Menu" aria-expanded={menu} onClick={()=>setMenu(!menu)}><Ic name={menu?'xmark':'bars'}/></button></div></div>{menu&&<nav className="mt-3 grid gap-1 rounded-3xl border border-slate-200 bg-white p-3 lg:hidden" aria-label="Điều hướng di động">{nav.map(([id,label])=><a key={id} className="rounded-full px-4 py-2 font-bold" href={`#${id}`} onClick={jump(id)}>{label}</a>)}</nav>}</div></header>

 <section className="abc-hero relative isolate overflow-hidden" id="ve-chung-toi"><span className="abc-orb abc-orb-a"/><span className="abc-orb abc-orb-b"/><span className="abc-orb abc-orb-c"/><span className="abc-dots"/><div className="abc-wrap grid items-center gap-12 pb-16 pt-8 md:pb-24 lg:grid-cols-[1.05fr_1fr]"><div className="animate-fade-up"><span className="abc-pill">Học hôm nay · Dẫn đầu ngày mai</span><h1 className="abc-hero-title mt-7" aria-label="Learn Today, Lead Tomorrow."><span aria-hidden="true"><span className="w" style={{'--i':0}}>Learn</span> <span className="w" style={{'--i':1}}>Today,</span><br/><span className="w" style={{'--i':2}}>Lead</span><br/><span className="hl"><span className="w" style={{'--i':3}}>Tomorrow.</span></span></span></h1><p className="mt-8 max-w-xl text-lg leading-relaxed text-slate-600">Khơi mở tiềm năng tiếng Anh qua lộ trình phù hợp, lớp học tương tác tối đa {CFG.maxStudents} học viên và sự đồng hành của giáo viên tận tâm.</p><div className="mt-9 flex flex-wrap gap-3"><button className="abc-primary abc-cta-pulse !px-7 !py-4" onClick={()=>consult()}>Nhận tư vấn miễn phí <Ic name="arrow-right"/></button><a href="#khoa-hoc" onClick={jump('khoa-hoc')} className="abc-secondary !px-7 !py-4">Khám phá khóa học</a></div><div className="mt-10 flex items-center gap-4"><div className="flex -space-x-3">{['bg-blue-500','bg-amber-400 !text-slate-900','bg-teal-500'].map((c,i)=><span key={i} className={`grid size-11 place-items-center rounded-full border-[3px] border-paper text-xs font-extrabold text-white ${c}`}>{['A','B','C'][i]}</span>)}</div><p className="text-sm font-semibold leading-snug text-slate-600"><b className="text-slate-900">{db.branches.length} cơ sở · {teachers.length} giáo viên</b><br/>Lớp nhỏ · Lộ trình rõ ràng · Học bù theo quy định</p></div></div>
 <div className="abc-hero-art animate-fade-up [animation-delay:250ms]" aria-label="Minh họa học tiếng Anh"><span className="abc-ring size-[30rem] -z-10"/><Tilt className="abc-frame-wrap w-full grid place-items-center" max={7}><div className="abc-frame"><div className="abc-frame-in"><div className="relative grid place-items-center"><span className="absolute size-56 rounded-full bg-white/60"/><span className="relative grid size-40 place-items-center rounded-[2.2rem] bg-slate-900 text-6xl text-amber-400 shadow-2xl shadow-slate-900/30 -rotate-6"><Ic name="graduation-cap" weight="fill"/></span><span className="absolute -bottom-10 -right-8 grid size-20 place-items-center rounded-3xl bg-blue-500 text-3xl text-white shadow-xl rotate-12"><Ic name="comments" weight="fill"/></span><span className="absolute -left-12 -top-4 grid size-16 place-items-center rounded-2xl bg-teal-500 text-2xl text-white shadow-xl -rotate-12"><Ic name="book-open" weight="fill"/></span></div></div>
 <div className="abc-chip abc-float -left-8 top-12"><Ic name="wand-magic-sparkles" className="text-blue-500"/>100% tương tác</div>
 <div className="abc-badge-round -right-6 top-24 abc-float" style={{animationDelay:'1s'}}>LỚP NHỎ<br/>≤ {CFG.maxStudents} HV</div>
 <div className="absolute inset-x-4 -bottom-6 flex items-center justify-between gap-3 rounded-3xl bg-white p-4 shadow-2xl shadow-slate-900/15" style={{transform:'rotate(-3deg)'}}><div><p className="text-[0.65rem] font-extrabold uppercase tracking-widest text-blue-500">{open.length?'Lớp đang mở đăng ký':'Lớp học hôm nay'}</p><p className="mt-1 text-sm font-extrabold text-slate-900">{open.length?by(db,'courses',open[0].courseId).name:'Speak with confidence'}</p></div><button aria-label="Nhận tư vấn" onClick={()=>consult(open.length?by(db,'courses',open[0].courseId).name:'', '', open[0]?.code||'')} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-slate-900 text-white transition hover:bg-blue-500"><Ic name="arrow-right"/></button></div></div></Tilt></div></div></section>

 <Marquee items={['IELTS','Giao tiếp','Tiếng Anh thiếu nhi','Lớp nhỏ ≤ '+CFG.maxStudents+' học viên','Học bù linh hoạt','Lộ trình rõ ràng']}/>

 <section id="khoa-hoc" className="abc-section"><div className="abc-wrap"><div className="mb-10 grid items-end gap-6 lg:grid-cols-2"><Reveal><p className="abc-eyebrow">Chương trình học</p><h2 className="abc-heading">Một lộ trình đúng,<br/>vạn cơ hội mới.</h2></Reveal><Reveal delay={80}><p className="max-w-md text-slate-600 leading-relaxed lg:ml-auto">Từ tiếng Anh thiếu nhi, giao tiếp đến luyện thi IELTS: chọn khóa theo mục tiêu và trình độ của riêng bạn.</p></Reveal></div><div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{db.courses.map((c,i)=><Reveal key={c.id} delay={i%3*70} className="h-full"><article className="abc-card abc-hover abc-spot flex h-full flex-col p-7"><div className="flex items-start justify-between"><span className={`abc-tile abc-tile-${i%3}`}><Ic name={['puzzle-piece','comments','globe','book-open','pen-nib','graduation-cap'][i%6]} weight="fill"/></span><span className="text-xs font-bold text-slate-400">{String(i+1).padStart(2,'0')}</span></div><p className="mt-6 text-xs font-extrabold uppercase tracking-widest text-blue-500">{c.code} · {c.sessions} buổi</p><h3 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">{c.name}</h3><p className="mt-3 flex-1 text-sm leading-relaxed text-slate-600">{c.desc}</p><div className="mt-6 flex items-center justify-between gap-3"><b className="text-lg font-extrabold text-slate-900">{vnd(c.fee)}</b><button className="flex cursor-pointer items-center gap-2 text-sm font-extrabold text-slate-900" onClick={()=>consult(c.name)}>Tư vấn <span className="go grid size-8 place-items-center rounded-full bg-slate-100"><Ic name="arrow-right" className="text-xs"/></span></button></div></article></Reveal>)}</div></div></section>

 <section id="phuong-phap" className="abc-navy"><div className="abc-wrap abc-section grid items-center gap-12 lg:grid-cols-[1fr_1.15fr]"><Reveal><p className="abc-eyebrow !text-amber-400">Phương pháp ABC</p><h2 className="abc-heading !text-white">Học bằng trải nghiệm. Tiến bộ bằng niềm vui.</h2><p className="mt-5 max-w-md leading-relaxed text-slate-300">Mỗi buổi học là một hành trình khám phá: học viên được nói, được thử, được sai và tự tin trưởng thành.</p><button className="abc-primary !bg-amber-400 !text-slate-900 mt-8 !px-7 !py-4" onClick={()=>consult()}>Trải nghiệm phương pháp <Ic name="arrow-right"/></button></Reveal><div className="grid gap-4 sm:grid-cols-2">{method.map(([ic,t,d],i)=><Reveal key={t} delay={i*70}><div className="abc-glass h-full p-6"><span className="grid size-11 place-items-center rounded-2xl bg-white/10 text-amber-400"><Ic name={ic} weight="fill"/></span><p className="mt-4 text-xs font-bold text-slate-400">{String(i+1).padStart(2,'0')}</p><h3 className="mt-1 text-xl font-extrabold tracking-tight text-white">{t}</h3><p className="mt-2 text-sm leading-relaxed text-slate-300">{d}</p></div></Reveal>)}</div></div></section>

 <section id="lop-mo" className="abc-section"><div className="abc-wrap"><SectionTitle eyebrow="Lịch khai giảng" title="Các lớp đang nhận đăng ký" desc={`Lớp mở khi đủ ${CFG.minStudents} học viên xác nhận; xác nhận chỗ khi đóng tối thiểu ${CFG.minPaidPct*100}% học phí.`}/><div className="abc-card overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{['Lớp','Khóa học','Cơ sở','Lịch học','Khai giảng','Chỗ trống','Học phí',''].map(h=><th key={h} className="whitespace-nowrap bg-slate-100 p-4 text-xs font-extrabold uppercase tracking-wider text-slate-500">{h}</th>)}</tr></thead><tbody>{open.map(c=>{const course=by(db,'courses',c.courseId), branch=by(db,'branches',c.branchId), seats=Math.max(0,CFG.maxStudents-R.live(db,c.id).length);return <tr key={c.id} className="abc-tr border-t border-slate-100"><td className="p-4 font-extrabold">{c.code}</td><td className="p-4">{course.name}</td><td className="p-4">{branch.name}</td><td className="whitespace-nowrap p-4">{R.scheduleText(c)}</td><td className="p-4">{dmy(c.startDate)}</td><td className="p-4 font-bold">{seats}</td><td className="whitespace-nowrap p-4">{vnd(course.fee)}</td><td className="p-4"><button className="abc-secondary whitespace-nowrap !px-4 !py-2 text-xs" disabled={!seats} onClick={()=>consult(course.name,branch.name,c.code)}>{seats?'Tư vấn lớp':'Hết chỗ'}</button></td></tr>})}{!open.length&&<tr><td colSpan={8} className="p-8 text-center text-slate-500">Chưa có lớp mở đăng ký. Bạn có thể gửi yêu cầu tư vấn.</td></tr>}</tbody></table></div></div></section>

 <section id="hoc-vien" className="abc-wrap pb-6"><div className="grid overflow-hidden rounded-[2.5rem] lg:grid-cols-2"><div className="bg-blue-100 p-8 md:p-14"><p className="abc-eyebrow">Những con số biết nói</p><h2 className="abc-heading">Hơn cả một lớp học.</h2><p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-600">Các chỉ số tính trực tiếp từ dữ liệu hệ thống. Dữ liệu khởi tạo là dữ liệu minh họa, không phải thành tích đã được xác minh.</p><div className="mt-9 grid grid-cols-2 gap-x-6 gap-y-8">{stats.map(([n,label])=><div key={label}><b className="block text-4xl font-extrabold tracking-tighter text-blue-500 md:text-5xl"><CountUp to={n}/></b><span className="text-sm font-semibold text-slate-600">{label}</span></div>)}</div></div><div className="flex flex-col justify-between bg-teal-500 p-8 text-white md:p-14"><span className="text-6xl font-extrabold leading-none text-white/40">“</span><p className="text-3xl font-extrabold leading-tight tracking-tight md:text-4xl">Học hôm nay – Dẫn đầu ngày mai. Mỗi buổi học là một bước tiến tới tự tin.</p><div className="mt-8 flex items-center justify-between gap-4"><div><b className="block">Learn Today, Lead Tomorrow.</b><span className="text-sm text-white/80">Phương châm của Trung tâm ABC English</span></div><span className="text-amber-300">{[0,1,2,3,4].map(i=><Ic key={i} name="star"/>)}</span></div></div></div></section>

 <section id="giang-vien" className="abc-section"><div className="abc-wrap"><SectionTitle eyebrow="Người đồng hành" title="Đội ngũ giáo viên ABC" desc="Thông tin từ danh mục giáo viên của hệ thống demo."/><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{teachers.map((t,i)=><Reveal key={t.id} delay={i%3*70}><div className="abc-card abc-hover abc-spot flex items-center gap-4 p-5"><span className={`abc-tile abc-tile-${i%3} !size-14 !rounded-full text-xl`}>{t.name.split(' ').at(-1)?.[0]}</span><div><h3 className="font-extrabold tracking-tight text-slate-900">{t.name}</h3><p className="mt-0.5 text-sm text-slate-600">{t.specialty}</p></div></div></Reveal>)}</div></div></section>

 <section id="tu-van" className="abc-wrap pb-20"><div className="relative overflow-hidden rounded-[2.5rem] bg-blue-500 p-8 md:p-14"><span className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full border-[28px] border-white/10"/><div className="relative grid items-center gap-10 lg:grid-cols-2"><Reveal><p className="text-xs font-extrabold uppercase tracking-[.14em] text-white/70">Bắt đầu hôm nay</p><h2 className="mt-3 text-4xl font-extrabold leading-[1.05] tracking-tighter text-white md:text-5xl">Sẵn sàng nói tiếng Anh thật tự tin?</h2><p className="mt-5 max-w-sm leading-relaxed text-white/85">Chọn khóa học và cơ sở phù hợp để nhận tư vấn lộ trình. Nhân viên ghi danh có thể xem yêu cầu trong bản demo trên cùng trình duyệt.</p><div className="mt-6 space-y-2.5 font-semibold text-white">{['Lộ trình theo trình độ','Lịch học rõ ràng','Hỗ trợ chuyển lớp, bảo lưu và học bù theo quy định'].map(x=><p key={x}><Ic name="circle-check" className="mr-2 text-amber-300"/>{x}</p>)}</div></Reveal><LeadForm key={selection.key} selection={selection}/></div></div></section>

 <section id="chi-nhanh" className="abc-section !pt-0"><div className="abc-wrap"><SectionTitle eyebrow="Cơ sở đào tạo" title="ABC gần bạn hơn" desc="Thông tin cơ sở được lấy từ danh mục demo."/><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{db.branches.map((b,i)=><div key={b.id} className="abc-card abc-hover abc-spot p-6"><span className={`abc-tile abc-tile-${i%3} !size-11 !rounded-2xl text-lg`}><Ic name="location-dot" weight="fill"/></span><h3 className="mt-4 font-extrabold tracking-tight text-slate-900">{b.name}</h3><p className="mt-2 text-sm text-slate-600">{b.address}</p><p className="mt-1 text-sm font-semibold text-slate-600">{b.phone}</p><button className="abc-secondary mt-4 !px-4 !py-2 text-xs" onClick={()=>consult('',b.name)}>Chọn cơ sở</button></div>)}</div></div></section>

 <footer className="border-t border-slate-200 bg-paper py-8"><div className="abc-wrap flex flex-wrap items-center justify-between gap-6"><div><Logo/><p className="mt-2 text-xs font-medium text-slate-500">{SLOGAN} · Đồ án DT06 · Dữ liệu minh họa · © {new Date().getFullYear()}</p></div><nav className="flex flex-wrap gap-5 text-sm font-bold text-slate-700">{nav.map(([id,label])=><a key={id} href={`#${id}`} onClick={jump(id)}>{label}</a>)}<a href="#/login">Cổng nội bộ</a></nav></div></footer>
 </div>;
}

export function Login() {
  const { db, setUser } = useStore();
  const [err, setErr] = useState('');
  const submit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const u = db.users.find((x) => x.username === fd.get('u').trim() && x.password === fd.get('p'));
    if (!u) return setErr('Sai tên đăng nhập hoặc mật khẩu.');
    setUser(u);
    location.hash = '#/app/dashboard';
  };
  const fill = (u) => {
    document.querySelector('[name=u]').value = u;
    document.querySelector('[name=p]').value = '123456';
    setErr('');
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
                <In required name="u" autoComplete="username" autoFocus placeholder="Nhập tên đăng nhập" className="h-12 pl-11" />
              </div>
            </Fld>
            <Fld label="Mật khẩu">
              <div className="relative">
                <Icon name="key" className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-slate-400" />
                <In required name="p" type="password" autoComplete="current-password" placeholder="••••••••" className="h-12 pl-11" />
              </div>
            </Fld>
            {err && (
              <p key={err} className="mb-3 flex animate-pop items-center gap-2 rounded-2xl border border-red-100 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-600">
                <Ic name="circle-exclamation" /> {err}
              </p>
            )}
            <button type="submit" className="abc-primary navy mt-2 w-full !py-4 text-base">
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
