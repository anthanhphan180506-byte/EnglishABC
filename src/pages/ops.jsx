/* ops.jsx – Thu chi & lãi lỗ, Nhắc phụ huynh qua Zalo/SMS */
import { useState } from 'react';
import { Btn, Badge, Card, Note, H3, Bar, Table, In, Sel, Filter, Form, Fld, Row2, Area } from '../ui.jsx';
import { useStore } from '../store.jsx';
import { R, U } from '../lib/rules.js';
import { by, vnd, dmy, downloadXlsx } from '../lib/util.js';
import { Icon } from '../icons.jsx';
import { Head } from './pages.jsx';
import { SITE } from '../site.config.js';

/* ---------------- Thu chi & lãi lỗ ---------------- */
function ExpenseForm() {
  const { db, user } = useStore();
  return (
    <Form title="Ghi khoản chi" ok="Ghi khoản chi" onSubmit={(fd) => R.addExpense(db, user, Object.fromEntries(fd))}>
      <Row2>
        <Fld label="Ngày chi"><In required type="date" name="date" defaultValue={U.today()} max={U.today()} /></Fld>
        <Fld label="Số tiền (₫)"><In required type="number" name="amount" min="1" step="1000" placeholder="vd 15000000" /></Fld>
        <Fld label="Hạng mục"><Sel required name="category" options={R.EXPENSE_CATS.map((c) => [c, c])} ph="Chọn hạng mục" /></Fld>
        <Fld label="Chi nhánh (để trống = chi chung)"><Sel name="branchId" options={db.branches.map((b) => [b.id, b.name])} ph="Chi chung toàn trung tâm" /></Fld>
      </Row2>
      <Fld label="Nội dung (vd: lương GV tháng 11, tiền nhà Q4)"><In name="note" maxLength={300} /></Fld>
    </Form>
  );
}

export function Finance() {
  const { db, user, openModal } = useStore();
  const today = U.today(), [from, setFrom] = useState(today.slice(0, 7) + '-01'), [to, setTo] = useState(today), [branchId, setBranchId] = useState('');
  if (!R.canView(user, 'finance')) return <Note>Không có quyền truy cập.</Note>;
  const can = R.can(user, 'finance'), r = R.pnl(db, { from, to, branchId }), maxCat = Math.max(1, ...r.byCat.map((x) => x.amount));
  const preset = (k) => {
    const d = U.parse(today);
    if (k === 'month') { setFrom(today.slice(0, 7) + '-01'); setTo(today); }
    if (k === 'last') { const a = new Date(d.getFullYear(), d.getMonth() - 1, 1), b = new Date(d.getFullYear(), d.getMonth(), 0); setFrom(U.iso(a)); setTo(U.iso(b)); }
    if (k === 'quarter') { setFrom(U.iso(new Date(d.getFullYear(), Math.floor(d.getMonth() / 3) * 3, 1))); setTo(today); }
    if (k === 'year') { setFrom(`${d.getFullYear()}-01-01`); setTo(today); }
  };
  const voidIt = (x) => openModal(<Form title="Hủy khoản chi" ok="Hủy khoản chi" onSubmit={(fd) => R.deleteExpense(db, user, x.id, fd.get('reason'))}><p className="mb-3 text-sm text-slate-600">{dmy(x.date)} · {x.category} · <b>{vnd(x.amount)}</b>. Khoản chi bị hủy vẫn được giữ trong lịch sử.</p><Fld label="Lý do hủy (bắt buộc)"><In required name="reason" placeholder="vd: ghi trùng" /></Fld></Form>);
  const exportXlsx = () => downloadXlsx(`thu-chi-${from}-${to}`, [
    { name: 'Lãi lỗ', header: 3, rows: [[`Báo cáo thu chi ${dmy(from)} – ${dmy(to)}${branchId ? ' · ' + by(db, 'branches', branchId).name : ''}`], [], ['Tháng', 'Tiền thu học phí', 'Hoàn tiền', 'Chi phí', 'Lãi / lỗ'], ...r.byMonth.map((m) => [m.month, m.revenue, m.refunded, m.spent, m.profit]), ['Tổng', r.revenue, r.refunded, r.spent, r.profit]] },
    { name: 'Khoản chi', header: 0, rows: [['Ngày', 'Hạng mục', 'Chi nhánh', 'Số tiền', 'Nội dung', 'Người ghi'], ...r.expenses.map((x) => [dmy(x.date), x.category, x.branchId ? by(db, 'branches', x.branchId).name : 'Chung', x.amount, x.note, x.by])] },
  ]);
  const Kpi = ({ label, v, tone, sub }) => <Card><span className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">{label}</span><b className={`text-2xl font-extrabold ${tone}`}>{v}</b>{sub && <span className="mt-1 block text-xs text-slate-500">{sub}</span>}</Card>;
  return (
    <>
      <Head title="Thu chi & lãi lỗ">
        <Btn v="ghost" className="no-print" onClick={exportXlsx}><Icon name="file-xls" className="mr-1.5" /> Xuất Excel</Btn>
        {can && <Btn className="no-print" onClick={() => openModal(<ExpenseForm />)}>+ Ghi khoản chi</Btn>}
      </Head>
      <div className="no-print mb-4 flex flex-wrap items-center gap-2.5">
        {[['month', 'Tháng này'], ['last', 'Tháng trước'], ['quarter', 'Quý này'], ['year', 'Năm nay']].map(([k, l]) => <Btn key={k} sm v="ghost" onClick={() => preset(k)}>{l}</Btn>)}
        <label className="flex items-center gap-1.5 text-sm text-slate-500">Từ <In type="date" className="w-auto" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="flex items-center gap-1.5 text-sm text-slate-500">đến <In type="date" className="w-auto" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <Filter value={branchId} onChange={(e) => setBranchId(e.target.value)} ph="Toàn trung tâm" options={db.branches.map((b) => [b.id, b.name])} />
      </div>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Tiền thu học phí" v={vnd(r.revenue)} tone="text-emerald-600" sub="Phiếu thu chưa hủy (không gồm trừ số dư)" />
        <Kpi label="Hoàn tiền" v={vnd(r.refunded)} tone="text-amber-600" sub={branchId ? 'Không tách theo chi nhánh' : 'Hoàn số dư cho học viên'} />
        <Kpi label="Chi phí" v={vnd(r.spent)} tone="text-rose-600" sub={`${r.expenses.length} khoản chi`} />
        <Kpi label={r.profit >= 0 ? 'Lãi' : 'Lỗ'} v={vnd(r.profit)} tone={r.profit >= 0 ? 'text-blue-600' : 'text-rose-600'} sub={r.margin == null ? 'Chưa có doanh thu' : `Biên lợi nhuận ${r.margin}%`} />
      </div>
      {branchId && <Note>Khi lọc theo chi nhánh: chỉ tính khoản chi gắn với chi nhánh đó (không gồm chi chung) và không tính hoàn tiền.</Note>}
      <div className="grid gap-6 lg:grid-cols-2">
        <div><H3>Theo tháng</H3><Table head={['Tháng', 'Thu', 'Hoàn', 'Chi', 'Lãi / lỗ']} right={[1, 2, 3, 4]} rows={r.byMonth.map((m) => <tr key={m.month}><td>{m.month.slice(5)}/{m.month.slice(0, 4)}</td><td className="text-right">{vnd(m.revenue)}</td><td className="text-right">{vnd(m.refunded)}</td><td className="text-right">{vnd(m.spent)}</td><td className={`text-right font-bold ${m.profit >= 0 ? 'text-blue-600' : 'text-rose-600'}`}>{vnd(m.profit)}</td></tr>)} /></div>
        <div><H3>Chi phí theo hạng mục</H3><Table head={['Hạng mục', 'Số tiền', '']} right={[1]} rows={r.byCat.map((x) => <tr key={x.cat}><td>{x.cat}</td><td className="text-right font-semibold">{vnd(x.amount)}</td><td className="w-40"><Bar v={x.amount} max={maxCat} c="bg-rose-400" /></td></tr>)} /></div>
      </div>
      <H3>Các khoản chi</H3>
      <Table head={['Ngày', 'Hạng mục', 'Chi nhánh', 'Số tiền', 'Nội dung', 'Người ghi', '']} right={[3]} rows={r.expenses.map((x) => <tr key={x.id}><td>{dmy(x.date)}</td><td>{x.category}</td><td>{x.branchId ? by(db, 'branches', x.branchId).name : 'Chung'}</td><td className="text-right font-semibold">{vnd(x.amount)}</td><td>{x.note}</td><td>{x.by}</td><td>{can && <Btn sm v="ghost" onClick={() => voidIt(x)}>Hủy</Btn>}</td></tr>)} />
      <p className="mt-3 text-sm text-slate-500">Lãi lỗ tính theo dòng tiền thực thu, thực chi trong khoảng ngày đã chọn. Lương giáo viên/nhân viên nhập như một khoản chi (phần mềm không tính lương).</p>
    </>
  );
}

/* ---------------- Nhắc phụ huynh qua Zalo / SMS ---------------- */
const TYPES = { fee: ['Học phí', 'red'], absent: ['Vắng nhiều', 'amber'], start: ['Sắp khai giảng', 'blue'] };
const copy = async (text) => { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } };

function EditMsg({ item, onSend }) {
  const [text, setText] = useState(item.text);
  return (
    <Form title={`Tin nhắn cho ${item.st.name}`} ok="Đóng">
      <Fld label={`Gửi tới ${item.to}: ${item.phone || 'chưa có số điện thoại'}`}><Area rows={6} value={text} onChange={(e) => setText(e.target.value)} /></Fld>
      <p className="mb-3 text-xs text-slate-500">{text.length} ký tự{text.length > 160 ? ' · SMS dài sẽ bị tính thành nhiều tin' : ''}</p>
      <div className="flex flex-wrap gap-2"><Btn onClick={() => onSend(item, 'zalo', text)} disabled={!item.phone}>Sao chép & mở Zalo</Btn><Btn v="ghost" onClick={() => onSend(item, 'sms', text)} disabled={!item.phone}>Gửi SMS</Btn><Btn v="ghost" onClick={() => onSend(item, 'copy', text)}>Chỉ sao chép</Btn></div>
    </Form>
  );
}

export function Remind() {
  const { db, user, act, toast, openModal, closeModal } = useStore();
  const [type, setType] = useState(''), [showDone, setShowDone] = useState(false);
  if (!R.can(user, 'remind')) return <Note>Không có quyền truy cập.</Note>;
  const hotline = SITE.hotline || db.branches[0]?.phone || '';
  const all = R.reminders(db, { center: SITE.fullName, hotline });
  const list = all.filter((x) => (!type || x.type === type) && (showDone || !x.done));
  const send = async (item, channel, text = item.text) => {
    const ok = await copy(text), phone = item.phone.replace(/\D/g, '');
    if (channel === 'zalo') { if (phone) open(`https://zalo.me/${phone}`, '_blank', 'noopener'); toast(ok ? 'Đã sao chép tin nhắn. Dán (Ctrl+V) vào khung chat Zalo rồi gửi.' : 'Không sao chép được, hãy chọn và sao chép tin nhắn thủ công.', ok ? 'ok' : 'err'); }
    else if (channel === 'sms') { location.href = `sms:${phone}?body=${encodeURIComponent(text)}`; }
    else toast(ok ? 'Đã sao chép tin nhắn.' : 'Không sao chép được.', ok ? 'ok' : 'err');
    closeModal();
    if (channel !== 'copy') act(() => R.markReminded(db, user, item.key, channel === 'zalo' ? 'Zalo' : 'SMS'), 'Đã đánh dấu đã nhắc');
  };
  const count = (t) => all.filter((x) => x.type === t && !x.done).length;
  return (
    <>
      <Head title="Nhắc phụ huynh & học viên" />
      <Note>Phần mềm soạn sẵn tin nhắn. Bấm <b>Zalo</b>: tin được sao chép và mở cửa sổ chat Zalo với số điện thoại đó, bạn chỉ cần dán rồi gửi. Bấm <b>SMS</b>: mở ứng dụng nhắn tin (trên điện thoại hoặc máy có liên kết điện thoại). Muốn gửi tự động hàng loạt cần đăng ký Zalo OA/ZNS hoặc SMS brandname và có máy chủ. Ô <b>Điện thoại phụ huynh</b> nằm trong hồ sơ học viên; không có thì dùng số của học viên.</Note>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {[['', `Tất cả (${all.filter((x) => !x.done).length})`], ...Object.entries(TYPES).map(([k, [l]]) => [k, `${l} (${count(k)})`])].map(([k, l]) => <Btn key={k || 'all'} sm v={type === k ? undefined : 'ghost'} onClick={() => setType(k)}>{l}</Btn>)}
        <label className="ml-auto flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> Hiện cả tin đã nhắc</label>
      </div>
      <Table head={['Loại', 'Học viên', 'Gửi tới', 'Nội dung', 'Trạng thái', '']} rows={list.map((x) => <tr key={x.key} className={x.done ? 'opacity-60' : ''}>
        <td><Badge t={TYPES[x.type][0]} c={TYPES[x.type][1]} /></td>
        <td className="whitespace-nowrap font-semibold">{x.st.name}<br /><small className="font-normal text-slate-400">{by(db, 'classes', x.e.classId).code}</small></td>
        <td className="whitespace-nowrap">{x.phone || <span className="text-rose-600">Chưa có số</span>}<br /><small className="text-slate-400">{x.to}</small></td>
        <td className="max-w-md text-xs leading-relaxed text-slate-600"><span className="line-clamp-3">{x.text}</span></td>
        <td className="whitespace-nowrap text-xs">{x.done ? <>Đã nhắc qua {x.done.channel}<br />{dmy(x.done.date)} · {x.done.by}</> : <span className="font-bold text-amber-600">Chưa nhắc</span>}</td>
        <td className="whitespace-nowrap"><div className="flex gap-1.5"><Btn sm disabled={!x.phone} onClick={() => send(x, 'zalo')}>Zalo</Btn><Btn sm v="ghost" disabled={!x.phone} onClick={() => send(x, 'sms')}>SMS</Btn><Btn sm v="ghost" onClick={() => openModal(<EditMsg item={x} onSend={send} />)}>Sửa tin</Btn></div></td>
      </tr>)} />
      {!list.length && <p className="mt-3 text-sm text-slate-500">Không có việc cần nhắc{type ? ' trong mục này' : ''}.</p>}
    </>
  );
}
