import { useState } from 'react';
import { Btn, Badge, Table, Form, Fld, In, Sel, Row2, useAsk } from '../ui.jsx';
import { useStore } from '../store.jsx';
import { R, U, CFG, fail } from '../lib/rules.js';
import { by, vnd, dmy, ROLE, downloadXlsx, readTableFile } from '../lib/util.js';
import { Icon } from '../icons.jsx';
import { ProfileView } from '../forms.jsx';
import { Head } from './pages.jsx';
import { publicData } from '../lib/site-data.js';

/* Xuất dữ liệu công khai cho website tuyển sinh (chép tệp vào thư mục public/ rồi chạy npm run build:web) */
const exportSiteData = (db) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(publicData(db), null, 2)], { type: 'application/json' }));
  a.download = 'site-data.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};

const lv = ['A1', 'A2', 'B1', 'B2', 'C1'].map((x) => [x, x]);
const stOpt = (a, b) => () => [[a, a], [b, b]];

/* Cấu hình CRUD chung: cols = cột hiển thị, fields = ô nhập */
export const MASTER = {
  students: { title: 'Học viên', perm: 'student', pre: 'hv', init: { balance: 0, status: 'Hoạt động', level: 'A1' },
    cols: [['code', 'Mã'], ['name', 'Họ tên'], ['dob', 'Ngày sinh', (r) => dmy(r.dob)], ['phone', 'Điện thoại'], ['level', 'Trình độ'], ['balance', 'Số dư', (r) => vnd(r.balance)], ['status', 'Trạng thái', (r) => <Badge t={r.status} />]],
    fields: [{ k: 'code', l: 'Mã học viên (để trống = tự sinh)', req: false }, { k: 'name', l: 'Họ và tên' }, { k: 'dob', l: 'Ngày sinh', t: 'date' }, { k: 'phone', l: 'Điện thoại', t: 'tel' }, { k: 'email', l: 'Email', t: 'email', req: false }, { k: 'level', l: 'Trình độ hiện tại', o: () => lv }, { k: 'status', l: 'Trạng thái', o: stOpt('Hoạt động', 'Ngừng') },
      { k: 'parentName', l: 'Tên phụ huynh (nếu học viên nhỏ tuổi)', req: false }, { k: 'parentPhone', l: 'Điện thoại / Zalo phụ huynh', t: 'tel', req: false }] },
  teachers: { title: 'Giáo viên', perm: 'master', pre: 'gv', init: { status: 'Đang dạy' },
    cols: [['code', 'Mã'], ['name', 'Họ tên'], ['phone', 'Điện thoại'], ['email', 'Email'], ['specialty', 'Chuyên môn'], ['status', 'Trạng thái', (r) => <Badge t={r.status} />]],
    fields: [{ k: 'code', l: 'Mã (để trống = tự sinh)', req: false }, { k: 'name', l: 'Họ và tên' }, { k: 'phone', l: 'Điện thoại' }, { k: 'email', l: 'Email', t: 'email' }, { k: 'specialty', l: 'Chuyên môn' }, { k: 'status', l: 'Trạng thái', o: stOpt('Đang dạy', 'Nghỉ') },
      { k: 'photo', l: 'Ảnh (vd images/gv-ha.jpg, hiện trên trang chủ)', req: false }, { k: 'degree', l: 'Bằng cấp (vd Thạc sĩ TESOL, CELTA)', req: false }, { k: 'ielts', l: 'Điểm IELTS (vd 8.0)', req: false }, { k: 'bio', l: 'Giới thiệu ngắn (1–2 câu)', req: false }] },
  branches: { title: 'Chi nhánh', perm: 'master', pre: 'br',
    cols: [['code', 'Mã'], ['name', 'Tên'], ['address', 'Địa chỉ'], ['phone', 'Điện thoại']],
    fields: [{ k: 'code', l: 'Mã viết tắt (2 chữ cái)' }, { k: 'name', l: 'Tên chi nhánh' }, { k: 'address', l: 'Địa chỉ' }, { k: 'phone', l: 'Điện thoại' }] },
  rooms: { title: 'Phòng học', perm: 'master', pre: 'rm',
    cols: [['name', 'Phòng'], ['branchId', 'Chi nhánh', (r, db) => by(db, 'branches', r.branchId).name], ['capacity', 'Sức chứa']],
    fields: [{ k: 'branchId', l: 'Chi nhánh', o: (db) => db.branches.map((b) => [b.id, b.name]) }, { k: 'name', l: 'Tên phòng' }, { k: 'capacity', l: 'Sức chứa', t: 'number', min: CFG.maxStudents }] },
  courses: { title: 'Khóa học', perm: 'master', pre: 'co',
    cols: [['code', 'Mã'], ['name', 'Tên khóa'], ['level', 'Cấp độ'], ['fee', 'Học phí', (r) => vnd(r.fee)], ['sessions', 'Số buổi']],
    fields: [{ k: 'code', l: 'Mã khóa' }, { k: 'name', l: 'Tên khóa học' }, { k: 'level', l: 'Cấp độ (chỉ chuyển lớp giữa các khóa cùng cấp độ)', t: 'number' }, { k: 'fee', l: 'Học phí (₫)', t: 'number' }, { k: 'sessions', l: 'Số buổi', t: 'number' }, { k: 'desc', l: 'Mô tả', req: false }] },
  terms: { title: 'Đợt đào tạo (3 tháng)', perm: 'master', pre: 'tm',
    cols: [['code', 'Mã'], ['name', 'Tên đợt'], ['start', 'Bắt đầu', (r) => dmy(r.start)], ['end', 'Kết thúc', (r) => dmy(r.end)]],
    fields: [{ k: 'code', l: 'Mã đợt (vd Q1-27)' }, { k: 'name', l: 'Tên đợt' }, { k: 'start', l: 'Bắt đầu', t: 'date' }, { k: 'end', l: 'Kết thúc', t: 'date' }] },
};

export function EditForm({ col, id }) {
  const { db, user } = useStore();
  const M = MASTER[col], r = id ? by(db, col, id) : { ...(M.init || {}) };
  return (
    <Form title={`${id ? 'Sửa' : 'Thêm'} – ${M.title}`} confirm={id ? 'Bạn có chắc chắn muốn lưu thay đổi này?' : null} onSubmit={(fd) => R.saveMaster(db, user, col, id, Object.fromEntries(fd))}>
      <Row2>{M.fields.map((f) => (
        <Fld key={f.k} label={f.l}>
          {f.o ? <Sel name={f.k} required={f.req !== false} defaultValue={r[f.k]} options={f.o(db)} /> : <In name={f.k} type={f.t || 'text'} required={f.req !== false} defaultValue={r[f.k] ?? ''} min={f.min} />}
        </Fld>
      ))}</Row2>
    </Form>
  );
}

export function Crud({ col, rows }) {
  const { db, user, openModal, act } = useStore();
  const M = MASTER[col], can = R.can(user, M.perm), ask = useAsk();
  const del = (id) => {
    if (R.isUsed(db, col, id)) return act(() => R.deleteMaster(db, user, col, id)); // báo lý do không xóa được
    const r = by(db, col, id);
    ask({ title: 'Bạn có chắc chắn muốn xóa?', message: `“${r.name || r.code}” sẽ bị xóa vĩnh viễn và không thể khôi phục.`, ok: 'Xóa', danger: true, onConfirm: () => act(() => R.deleteMaster(db, user, col, id), 'Đã xóa') });
  };
  return (
    <Table head={[...M.cols.map((c) => c[1]), '']} rows={(rows || db[col]).map((r) => (
      <tr key={r.id}>
        {M.cols.map(([k, , f]) => <td key={k}>{f ? f(r, db) : r[k]}</td>)}
        <td><div className="flex gap-1.5">
          {col === 'students' && <Btn v="ghost" sm onClick={() => openModal(<ProfileView id={r.id} />)}>Hồ sơ</Btn>}
          {can && <><Btn v="ghost" sm onClick={() => openModal(<EditForm col={col} id={r.id} />)}>Sửa</Btn><Btn v="ghost" sm onClick={() => del(r.id)}>Xóa</Btn></>}
        </div></td>
      </tr>
    ))} />
  );
}


/* ---------- Nhập học viên hàng loạt từ Excel / CSV ---------- */
function ImportStudents() {
  const { db, user, closeModal, act } = useStore();
  const [rows, setRows] = useState(null), [fname, setFname] = useState(''), [err, setErr] = useState('');
  let plan = null, planErr = '';
  if (rows) { try { plan = R.studentImportPlan(db, rows); } catch (e) { planErr = e.message; } }
  const pick = async (e) => {
    const f = e.target.files[0]; setErr(''); setRows(null); setFname(f ? f.name : '');
    if (!f) return;
    try { setRows(await readTableFile(f)); } catch (x) { setErr(x.message); }
  };
  const tpl = () => downloadXlsx('mau-nhap-hoc-vien', [{ name: 'Học viên', header: 0, rows: [R.IMPORT_HEADERS, ['', 'Nguyễn Văn An', '2012-05-17', '0912345678', 'an@example.com', 'A1', 'Hoạt động'], ['', 'Trần Thị Bình', '20/09/2011', '0987654321', '', 'A2', 'Hoạt động']] },
    { name: 'Hướng dẫn', rows: [['Cột', 'Cách điền'], ['Mã', 'Có thể để trống – hệ thống tự cấp (HV0001...).'], ['Họ tên', 'Bắt buộc.'], ['Ngày sinh', 'Bắt buộc. Dạng 2012-05-17 hoặc 17/05/2012.'], ['Điện thoại', 'Bắt buộc (8–16 chữ số). Trùng số với học viên khác chỉ bị cảnh báo.'], ['Email', 'Không bắt buộc.'], ['Trình độ', 'A1, A2, B1, B2 hoặc C1 (để trống = A1).'], ['Trạng thái', 'Hoạt động hoặc Ngừng (để trống = Hoạt động).'], [`Tối đa ${R.IMPORT_MAX} dòng mỗi lần. Dòng lỗi sẽ được bỏ qua, các dòng đúng vẫn được nhập.`]] }]);
  const ok = plan ? plan.filter((p) => p.state !== 'error').length : 0, bad = plan ? plan.length - ok : 0;
  const go = () => { if (act(() => R.importStudents(db, user, rows))) closeModal(); };
  return (
    <div className="fixed inset-0 z-50 grid animate-fade-in place-items-center bg-slate-950/40 p-4 backdrop-blur-xs" onMouseDown={(e) => e.target === e.currentTarget && closeModal()}>
      <div className="flex max-h-[92vh] w-full max-w-4xl animate-pop flex-col overflow-hidden rounded-[2rem] border border-slate-100 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-6 py-4"><h3 className="text-xl font-extrabold text-slate-900">Nhập học viên từ Excel</h3><button type="button" aria-label="Đóng" onClick={closeModal} className="grid size-8 cursor-pointer place-items-center rounded-lg text-xl text-slate-400 hover:bg-slate-200/60">×</button></div>
        <div className="min-h-0 flex-1 overflow-y-auto p-6">
          <p className="mb-3 text-sm text-slate-600">Chọn tệp <b>.xlsx</b> hoặc <b>.csv</b> có các cột: Mã, Họ tên, Ngày sinh, Điện thoại, Email, Trình độ, Trạng thái. Chưa có tệp? <button type="button" onClick={tpl} className="cursor-pointer font-bold text-blue-700 underline">Tải file mẫu</button>.</p>
          <input data-testid="import-file" type="file" accept=".xlsx,.csv,.txt" onChange={pick} className="block w-full cursor-pointer rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 text-sm" />
          {(err || planErr) && <div className="mt-3 rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-700">{err || planErr}</div>}
          {plan && <>
            <div className="mt-4 flex flex-wrap gap-2 text-sm font-bold"><span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">{ok} dòng hợp lệ</span>{bad > 0 && <span className="rounded-full bg-rose-50 px-3 py-1 text-rose-700">{bad} dòng lỗi (sẽ bỏ qua)</span>}<span className="px-1 py-1 text-slate-500">{fname}</span></div>
            <div className="mt-3 max-h-80 overflow-auto rounded-2xl border border-slate-200"><table className="w-full text-left text-sm"><thead className="sticky top-0 bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-2">Dòng</th><th className="px-3 py-2">Họ tên</th><th className="px-3 py-2">Ngày sinh</th><th className="px-3 py-2">Điện thoại</th><th className="px-3 py-2">Kết quả</th></tr></thead>
              <tbody>{plan.map((p) => <tr key={p.line} className="border-t border-slate-100"><td className="px-3 py-1.5 text-slate-400">{p.line}</td><td className="px-3 py-1.5 font-semibold">{p.raw.name}</td><td className="px-3 py-1.5">{p.raw.dob}</td><td className="px-3 py-1.5">{p.raw.phone}</td><td className={`px-3 py-1.5 font-semibold ${p.state === 'error' ? 'text-rose-600' : p.state === 'warn' ? 'text-amber-600' : 'text-emerald-600'}`}>{p.state === 'ok' ? 'Hợp lệ' : p.msg}</td></tr>)}</tbody></table></div>
          </>}
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50 px-6 py-4"><Btn v="ghost" onClick={closeModal}>Hủy</Btn><Btn disabled={!ok} onClick={go}>{ok ? `Nhập ${ok} học viên` : 'Nhập'}</Btn></div>
      </div>
    </div>
  );
}

export function Students() {
  const { db, user, openModal } = useStore();
  const [q, setQ] = useState('');
  const rows = db.students.filter((s) => !q || (s.name + s.code + s.phone).toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <Head title="Học viên">
        <Btn v="ghost" className="no-print" onClick={() => downloadXlsx(`hoc-vien-${U.today()}`, [{ name: 'Học viên', header: 0, rows: [['Mã', 'Họ tên', 'Ngày sinh', 'Điện thoại', 'Email', 'Trình độ', 'Số dư', 'Trạng thái'], ...rows.map((s) => [s.code, s.name, s.dob, s.phone, s.email, s.level, s.balance, s.status])] }])}><Icon name="file-xls" className="mr-1.5" /> Xuất Excel</Btn>
        {R.can(user, 'student') && <Btn v="ghost" className="no-print" onClick={() => openModal(<ImportStudents />)}><Icon name="upload" className="mr-1.5" /> Nhập từ Excel</Btn>}
        <Btn onClick={() => openModal(<EditForm col="students" />)}>+ Thêm học viên</Btn>
      </Head>
      <div className="mb-3.5"><In className="max-w-sm" placeholder="Tìm theo tên, mã, điện thoại…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <Crud col="students" rows={rows} />
    </>
  );
}

export function Master() {
  const { db, user, openModal, toast } = useStore();
  const keys = ['teachers', 'branches', 'rooms', 'courses', 'terms'], [t, setT] = useState('teachers');
  return (
    <>
      <Head title="Danh mục" />
      <div className="mb-4 flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-1">
        {keys.map((k) => (
          <button
            key={k}
            onClick={() => setT(k)}
            className={`cursor-pointer px-4 py-2 text-sm font-semibold transition-all rounded-xl ${
              k === t
                ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/25'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {MASTER[k].title}
          </button>
        ))}
        {R.can(user, 'master') && <Btn v="ghost" className="mb-0.5 ml-auto" title="Khóa học, lớp đang mở, cơ sở, giáo viên đang dạy (không có thông tin học viên)" onClick={() => { exportSiteData(db); toast('Đã tải site-data.json. Chép vào thư mục public/ rồi chạy npm run build:web (xem WEBSITE.md).', 'ok'); }}><Icon name="globe" className="mr-1.5" /> Xuất dữ liệu website</Btn>}
        {R.can(user, 'master') && <Btn className="mb-0.5" onClick={() => openModal(<EditForm col={t} />)}>+ Thêm mới</Btn>}
      </div>
      <Crud col={t} />
    </>
  );
}

/* ---------- Nhân viên (tài khoản đăng nhập) ---------- */
function StaffForm({ id }) {
  const { db, user } = useStore();
  const r = id ? by(db, 'users', id) : { role: 'enroll' };
  const [role, setRole] = useState(r.role);
  return (
    <Form title={id ? 'Sửa tài khoản nhân viên' : 'Thêm nhân viên'} confirm={id ? 'Bạn có chắc chắn muốn lưu thay đổi này?' : null} onSubmit={(fd) => R.saveUser(db, user, id, Object.fromEntries(fd))}>
      <Row2>
        <Fld label="Họ và tên"><In required name="name" defaultValue={r.name || ''} /></Fld>
        <Fld label="Tên đăng nhập"><In required name="username" defaultValue={r.username || ''} placeholder="vd: nguyenvana" /></Fld>
        <Fld label="Vai trò"><Sel required name="role" value={role} onChange={(e) => setRole(e.target.value)} options={Object.entries(ROLE)} /></Fld>
        <Fld label={id ? 'Mật khẩu mới (để trống = giữ nguyên)' : 'Mật khẩu (tối thiểu 6 ký tự)'}><In required={!id} name="password" type="text" autoComplete="off" /></Fld>
      </Row2>
      {role === 'teacher' && <Fld label="Gắn với giáo viên (để giáo viên chỉ thấy lịch dạy của mình)"><Sel required name="teacherId" defaultValue={r.teacherId} ph="— Chọn giáo viên —" options={db.teachers.map((t) => [t.id, `${t.name} (${t.code})`])} /></Fld>}
      <p className="text-slate-500">Quản lý: toàn quyền · Ghi danh: học viên, đăng ký, tạo yêu cầu · Kế toán: thu học phí, thu chi, báo cáo · Giáo viên: thời khóa biểu, điểm danh · Chủ trung tâm: xem mọi số liệu, không sửa được.</p>
    </Form>
  );
}

export function Staff() {
  const { db, user, act, openModal } = useStore(), ask = useAsk();
  return (
    <>
      <Head title="Nhân viên"><Btn onClick={() => openModal(<StaffForm />)}>+ Thêm nhân viên</Btn></Head>
      <Table head={['Họ tên', 'Tên đăng nhập', 'Vai trò', 'Giáo viên liên kết', '']} rows={db.users.map((u) => (
        <tr key={u.id}><td className="font-semibold">{u.name}{u.id === user.id && <span className="ml-2"><Badge t="Bạn" c="blue" /></span>}</td><td>{u.username}</td><td><Badge t={ROLE[u.role]} c={u.role === 'manager' ? 'purple' : u.role === 'teacher' ? 'teal' : 'blue'} /></td><td>{u.teacherId ? by(db, 'teachers', u.teacherId).name : '—'}</td>
          <td><div className="flex gap-1.5"><Btn v="ghost" sm onClick={() => openModal(<StaffForm id={u.id} />)}>Sửa</Btn>
            <Btn v="ghost" sm onClick={() => ask({ title: 'Bạn có chắc chắn muốn xóa tài khoản?', message: `Tài khoản “${u.username}” (${u.name}) sẽ bị xóa và không thể đăng nhập nữa.`, ok: 'Xóa', danger: true, onConfirm: () => act(() => R.deleteUser(db, user, u.id)) })}>Xóa</Btn></div></td></tr>
      ))} />
    </>
  );
}
