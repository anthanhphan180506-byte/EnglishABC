import { Btn, Badge, Table, Form, Fld, In, Area, Sel, Row2, H3 } from './ui.jsx';
import { useStore } from './store.jsx';
import { R, U, CFG, RuleError } from './lib/rules.js';
import { by, vnd, dmy, enLabel } from './lib/util.js';
import * as Backup from './lib/backup.js';
import { useEffect, useState } from 'react';

const Hint = ({ children }) => <p className="mt-1 text-slate-500">{children}</p>;
const seats = (db, c) => CFG.maxStudents - R.live(db, c.id).length;

export function NewClassForm() {
  const { db, user } = useStore();
  let createdId = null; // chỉ chuyển sang trang lớp sau khi đã lưu thành công
  return (
    <Form title="Tạo lớp mới" ok="Tạo lớp" onDone={() => { location.hash = '#/app/class/' + createdId; }} onSubmit={(fd) => { const c = R.createClass(db, user, Object.fromEntries(fd)); createdId = c.id; return 'Đã tạo lớp ' + c.code; }}>
      <Fld label="Khóa học"><Sel required name="courseId" options={db.courses.map((c) => [c.id, `${c.name} – ${vnd(c.fee)}`])} /></Fld>
      <Fld label="Chi nhánh"><Sel required name="branchId" options={db.branches.map((b) => [b.id, b.name])} /></Fld>
      <Fld label="Đợt đào tạo"><Sel required name="termId" options={db.terms.map((t) => [t.id, t.name])} /></Fld>
      <Hint>Sau khi tạo, vào chi tiết lớp để xếp lịch rồi mở đăng ký.</Hint>
    </Form>
  );
}

export function ScheduleForm({ id }) {
  const { db, user } = useStore();
  const c = by(db, 'classes', id), t = by(db, 'terms', c.termId), wd = c.weekdays || [];
  return (
    <Form title={`Xếp lịch – ${c.code}`} ok="Lưu lịch" confirm={R.sessions(db, id).length ? 'Lịch cũ sẽ bị thay bằng lịch mới. Bạn có chắc chắn?' : null} onSubmit={(fd) => { R.setSchedule(db, user, id, { weekdays: fd.getAll('wd'), start: fd.get('start'), end: fd.get('end'), roomId: fd.get('roomId'), teacherId: fd.get('teacherId'), startDate: fd.get('startDate') }); return 'Đã lưu lịch học'; }}>
      <p className="mb-1.5 text-[13.5px] font-semibold text-slate-500">Ngày học trong tuần</p>
      <div className="mb-3.5 flex flex-wrap gap-2">{[1, 2, 3, 4, 5, 6, 0].map((d) => <label key={d} className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"><input type="checkbox" name="wd" value={d} defaultChecked={wd.includes(d)} />{U.DOW[d]}</label>)}</div>
      <Row2>
        <Fld label="Giờ bắt đầu"><In required type="time" name="start" defaultValue={c.start || '18:00'} /></Fld>
        <Fld label="Giờ kết thúc"><In required type="time" name="end" defaultValue={c.end || '19:30'} /></Fld>
        <Fld label="Phòng học"><Sel required name="roomId" defaultValue={c.roomId} options={db.rooms.filter((r) => r.branchId === c.branchId).map((r) => [r.id, r.name])} /></Fld>
        <Fld label="Giáo viên"><Sel required name="teacherId" defaultValue={c.teacherId} options={db.teachers.filter((x) => x.status === 'Đang dạy').map((x) => [x.id, `${x.name} (${x.specialty})`])} /></Fld>
      </Row2>
      <Fld label={`Ngày khai giảng (trong ${t.name}: ${dmy(t.start)} – ${dmy(t.end)})`}><In required type="date" name="startDate" defaultValue={c.startDate || t.start} min={t.start} max={t.end} /></Fld>
      <Hint>Hệ thống tự sinh {by(db, 'courses', c.courseId).sessions} buổi và từ chối nếu trùng phòng hoặc giáo viên.</Hint>
    </Form>
  );
}

export function EnrollForm({ cid }) {
  const { db, user } = useStore();
  const c = by(db, 'classes', cid), taken = R.live(db, cid).map((e) => e.studentId);
  return (
    <Form title={`Đăng ký học viên vào lớp ${c.code}`} ok="Đăng ký" celebrate onSubmit={(fd) => { R.enroll(db, user, fd.get('studentId'), cid); return 'Đã đăng ký – chờ đóng học phí'; }}>
      <Fld label="Học viên"><Sel required name="studentId" ph="— Chọn học viên —" options={db.students.filter((s) => s.status === 'Hoạt động' && !taken.includes(s.id)).map((s) => [s.id, `${s.name} (${s.code})`])} /></Fld>
      <Hint>Học phí {vnd(by(db, 'courses', c.courseId).fee)}. Đóng tối thiểu {CFG.minPaidPct * 100}% để được xác nhận chỗ. Hệ thống kiểm tra sĩ số, trùng lịch học viên và đăng ký trùng khóa.</Hint>
    </Form>
  );
}

export function ResumeForm({ rvId }) {
  const { db, user } = useStore();
  const rv = by(db, 'reservations', rvId), co = by(db, 'classes', by(db, 'enrollments', rv.enrollmentId).classId).courseId;
  const cl = db.classes.filter((c) => c.courseId === co && ['Mở đăng ký', 'Đang học'].includes(c.status));
  return (
    <Form title="Học lại sau bảo lưu" ok="Xác nhận học lại" onSubmit={(fd) => { R.resume(db, user, rvId, fd.get('classId')); return 'Đã xếp học viên vào lớp mới'; }}>
      <p className="mb-3">Học phí bảo lưu <b>{vnd(rv.credit)}</b> sẽ được trừ vào lớp mới.</p>
      <Fld label="Lớp học lại (cùng khóa)"><Sel required name="classId" ph="— Chọn lớp —" options={cl.map((c) => [c.id, `${c.code} · ${R.scheduleText(c)} · còn ${seats(db, c)} chỗ`])} /></Fld>
    </Form>
  );
}

export function PayForm({ eid }) {
  const { db, user } = useStore();
  const e = by(db, 'enrollments', eid), st = by(db, 'students', e.studentId), due = R.due(db, e);
  return (
    <Form title={`Thu học phí – ${st.name}`} ok="Ghi nhận thu" celebrate confirm="Bạn có chắc chắn muốn ghi nhận khoản thu này?" onSubmit={(fd) => { const p = R.addPayment(db, user, eid, { amount: fd.get('amount'), method: fd.get('method'), note: fd.get('note') }); return `Đã lập phiếu thu ${p.no}`; }}>
      <p className="mb-3">Lớp <b>{by(db, 'classes', e.classId).code}</b> · học phí {vnd(e.fee)}{e.discount && <> (đã giảm {vnd(e.discount.amount)}: {e.discount.reason})</>} · còn nợ <b>{vnd(due)}</b></p>
      <Fld label="Số tiền (₫)"><In required type="number" name="amount" defaultValue={due} min="1" max={due} /></Fld>
      <Fld label="Hình thức"><Sel required name="method" options={[['Tiền mặt', 'Tiền mặt'], ['Chuyển khoản', 'Chuyển khoản'], ...(st.balance > 0 ? [['Số dư', `Trừ số dư (${vnd(st.balance)})`]] : [])]} /></Fld>
      <Fld label="Ghi chú"><In name="note" /></Fld>
    </Form>
  );
}

export function ReserveForm({ eid }) {
  const { db, user } = useStore();
  const e = by(db, 'enrollments', eid), c = by(db, 'classes', e.classId), total = R.sessions(db, c.id).length, done = R.held(db, c.id);
  return (
    <Form title="Yêu cầu bảo lưu" ok="Gửi yêu cầu" onSubmit={(fd) => { R.createRequest(db, user, 'reserve', { enrollmentId: eid }, fd.get('reason')); return 'Đã gửi yêu cầu bảo lưu – chờ duyệt'; }}>
      <p className="mb-3"><b>{enLabel(db, e)}</b> – đã học {done}/{total} buổi.</p>
      <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[13.5px] text-amber-900">Chỉ bảo lưu khi đã học không quá {CFG.maxReservePct * 100}% số buổi. Học phí các buổi chưa học được giữ lại, hạn bảo lưu {CFG.reserveMonths} tháng kể từ ngày duyệt.</div>
      <Fld label="Lý do bảo lưu"><Area required name="reason" /></Fld>
    </Form>
  );
}

export function TransferForm({ eid }) {
  const { db, user } = useStore();
  const e = by(db, 'enrollments', eid), from = by(db, 'classes', e.classId), lvl = by(db, 'courses', from.courseId).level;
  const cand = db.classes.filter((c) => c.id !== from.id && ['Mở đăng ký', 'Đang học'].includes(c.status) && by(db, 'courses', c.courseId).level === lvl);
  const label = (c) => { const d = by(db, 'courses', c.courseId).fee - e.fee; return `${c.code} · ${by(db, 'branches', c.branchId).name} · ${R.scheduleText(c)} · còn ${seats(db, c)} chỗ · ${d === 0 ? 'cùng học phí' : (d > 0 ? 'đóng thêm ' : 'giảm ') + vnd(Math.abs(d))}`; };
  return (
    <Form title="Yêu cầu chuyển lớp" ok="Gửi yêu cầu" onSubmit={(fd) => { R.createRequest(db, user, 'transfer', { enrollmentId: eid, toClassId: fd.get('toClassId') }, fd.get('reason')); return 'Đã gửi yêu cầu chuyển lớp – chờ duyệt'; }}>
      <p className="mb-3"><b>{enLabel(db, e)}</b> – học phí hiện tại {vnd(e.fee)}, đã đóng {vnd(R.paid(db, e.id))}.</p>
      <Fld label="Lớp đích (cùng trình độ)"><Sel required name="toClassId" ph="— Chọn lớp đích —" options={cand.map((c) => [c.id, label(c)])} /></Fld>
      <Fld label="Lý do"><Area required name="reason" /></Fld>
      <Hint>Lớp đắt hơn → học viên đóng thêm; lớp rẻ hơn → phần dư cộng vào số dư học viên.</Hint>
    </Form>
  );
}

export function MakeupForm({ eid }) {
  const { db, user } = useStore();
  const e = by(db, 'enrollments', eid), c = by(db, 'classes', e.classId), today = U.today();
  const missed = R.makeupMissed(db, eid); // chỉ loại các buổi đã xin bù của chính đăng ký này
  const targets = db.sessions.filter((s) => s.date >= today && !s.held && s.classId !== c.id && by(db, 'classes', s.classId).courseId === c.courseId && by(db, 'classes', s.classId).status === 'Đang học').sort((a, b) => a.date.localeCompare(b.date)).slice(0, 40);
  return (
    <Form title="Đăng ký học bù" ok="Gửi yêu cầu" onSubmit={(fd) => { R.createRequest(db, user, 'makeup', { enrollmentId: eid, missedSessionId: fd.get('missed'), targetSessionId: fd.get('target') }, fd.get('reason')); return 'Đã gửi yêu cầu học bù – chờ duyệt'; }}>
      <p className="mb-3"><b>{enLabel(db, e)}</b> · tối đa {CFG.maxMakeup} buổi học bù / đăng ký.</p>
      <Fld label="Buổi đã vắng"><Sel required name="missed" options={missed.map((s) => [s.id, `Buổi ${s.no} – ${dmy(s.date)}`])} /></Fld>
      <Fld label="Buổi học bù (lớp khác, cùng khóa)"><Sel required name="target" ph="— Chọn buổi —" options={targets.map((s) => [s.id, `${dmy(s.date)} ${s.start} · ${by(db, 'classes', s.classId).code} · buổi ${s.no} · ${by(db, 'rooms', s.roomId).name}`])} /></Fld>
      <Fld label="Lý do"><Area required name="reason" /></Fld>
    </Form>
  );
}

export function RejectForm({ id }) {
  const { db, user } = useStore();
  return (
    <Form title="Từ chối yêu cầu" ok="Từ chối" confirm="Bạn có chắc chắn muốn từ chối yêu cầu này?" onSubmit={(fd) => { R.reject(db, user, id, fd.get('note')); return 'Đã từ chối yêu cầu'; }}>
      <Fld label="Lý do từ chối"><Area required name="note" /></Fld>
    </Form>
  );
}

export function ProfileView({ id }) {
  const { db, user, openModal } = useStore();
  const s = by(db, 'students', id), ens = db.enrollments.filter((e) => e.studentId === id), rvs = db.reservations.filter((v) => v.studentId === id);
  return (
    <Form title={`Hồ sơ – ${s.name}`} lg>
      <dl className="mb-4 grid grid-cols-[130px_1fr] gap-1.5 [&_dd]:font-semibold [&_dt]:text-slate-500">
        <dt>Mã / Trình độ</dt><dd>{s.code} · {s.level}</dd><dt>Liên hệ</dt><dd>{s.phone} · {s.email}</dd><dt>Số dư học phí</dt><dd>{vnd(s.balance)}</dd>
      </dl>
      <H3>Các lần đăng ký</H3>
      <Table head={['Lớp', 'Trạng thái', 'Học phí', 'Đã đóng']} right={[2, 3]} rows={ens.map((e) => <tr key={e.id}><td>{by(db, 'classes', e.classId).code}</td><td><Badge t={e.status} /></td><td className="text-right">{vnd(e.fee)}</td><td className="text-right">{vnd(R.paid(db, e.id))}</td></tr>)} />
      <H3>Sổ số dư {R.can(user, 'pay') && s.balance > 0 && <Btn sm className="ml-2" onClick={() => openModal(<RefundForm studentId={id} />)}>Hoàn tiền</Btn>}</H3>
      <Table head={['Ngày', 'Nội dung', 'Ghi chú', 'Biến động', 'Số dư sau']} right={[3, 4]} rows={(db.ledger || []).filter((l) => l.studentId === id).slice().reverse().map((l) => <tr key={l.id}><td>{dmy(l.date)}</td><td>{l.type}</td><td>{l.note}</td><td className={`text-right font-semibold ${l.amount < 0 ? 'text-red-600' : 'text-green-700'}`}>{l.amount > 0 ? '+' : ''}{vnd(l.amount)}</td><td className="text-right">{vnd(l.balanceAfter)}</td></tr>)} />
      <H3>Bảo lưu</H3>
      <Table head={['Lớp', 'Học phí giữ lại', 'Hạn', 'Trạng thái', '']} rows={rvs.map((v) => {
        const st = R.rvStatus(v);
        return <tr key={v.id}><td>{by(db, 'classes', by(db, 'enrollments', v.enrollmentId).classId).code}</td><td>{vnd(v.credit)}</td><td>{dmy(v.expires)}</td><td><Badge t={st} /></td><td>{st === 'Đang bảo lưu' && R.can(user, 'enroll') && <Btn sm onClick={() => openModal(<ResumeForm rvId={v.id} />)}>Học lại</Btn>}</td></tr>;
      })} />
    </Form>
  );
}

export function ClassEditForm({ id }) {
  const { db, user } = useStore();
  const c = by(db, 'classes', id), hasSched = R.sessions(db, id).length > 0;
  return (
    <Form title={`Sửa thông tin lớp – ${c.code}`} confirm="Bạn có chắc chắn muốn lưu thay đổi này?" onSubmit={(fd) => R.updateClass(db, user, id, Object.fromEntries(fd))}>
      <Fld label="Khóa học"><Sel required name="courseId" defaultValue={c.courseId} options={db.courses.map((x) => [x.id, `${x.name} – ${vnd(x.fee)}`])} /></Fld>
      <Fld label="Chi nhánh"><Sel required name="branchId" defaultValue={c.branchId} options={db.branches.map((b) => [b.id, b.name])} /></Fld>
      <Fld label="Đợt đào tạo"><Sel required name="termId" defaultValue={c.termId} options={db.terms.map((t) => [t.id, t.name])} /></Fld>
      <Hint>Chỉ sửa được khi lớp còn Nháp. {hasSched ? 'Nếu đổi khóa học, chi nhánh hoặc đợt, lịch học hiện tại sẽ bị xóa và cần xếp lại.' : ''} Muốn đổi giờ/phòng/giáo viên, dùng nút “Sửa lịch”.</Hint>
    </Form>
  );
}

export function FinishForm({ id }) {
  const { db, user } = useStore();
  const c = by(db, 'classes', id), total = R.sessions(db, id).length, done = R.held(db, id);
  return (
    <Form title={`Kết thúc lớp ${c.code}`} ok="Kết thúc lớp" confirm="Bạn có chắc chắn muốn kết thúc lớp này?" onSubmit={(fd) => { R.finishClass(db, user, id, fd.get('reason')); return 'Đã kết thúc lớp'; }}>
      <p className="mb-3">Đã học <b>{done}/{total}</b> buổi. Học viên đã xác nhận được ghi nhận <b>Hoàn thành</b>; khoản học phí còn nợ (nếu có) vẫn thu được ở trang Học phí.</p>
      {done === 0 && <p className="mb-3 font-semibold text-red-600">Lớp chưa học buổi nào nên chưa thể kết thúc.</p>}
      {done > 0 && done < total && <Fld label="Lý do kết thúc sớm (bắt buộc)"><Area required name="reason" /></Fld>}
    </Form>
  );
}

export function CancelForm({ eid }) {
  const { db, user } = useStore();
  const e = by(db, 'enrollments', eid); let ctx = null, err = '';
  try { ctx = R.V.cancel(db, { enrollmentId: eid }); } catch (x) { err = x.message; }
  return (
    <Form title="Yêu cầu hủy đăng ký" ok="Gửi yêu cầu" onSubmit={(fd) => { R.createRequest(db, user, 'cancel', { enrollmentId: eid }, fd.get('reason')); return 'Đã gửi yêu cầu hủy đăng ký – chờ duyệt'; }}>
      <p className="mb-3"><b>{enLabel(db, e)}</b></p>
      {err ? <p className="mb-3 font-semibold text-red-600">{err}</p> : (
        <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[13.5px] text-amber-900">
          Đã đóng <b>{vnd(ctx.paid)}</b> − giá trị buổi đã học <b>{vnd(ctx.studied)}</b> = hoàn <b>{vnd(ctx.refund)}</b> vào số dư học viên (sau đó kế toán hoàn tiền mặt/chuyển khoản). Các buổi học bù đã xin sẽ bị hủy.
        </div>
      )}
      <Fld label="Lý do hủy"><Area required name="reason" /></Fld>
    </Form>
  );
}

export function RescheduleForm({ sid }) {
  const { db, user } = useStore();
  const s = by(db, 'sessions', sid), c = by(db, 'classes', s.classId);
  return (
    <Form title={`Đổi buổi ${s.no} – lớp ${c.code}`} ok="Lưu thay đổi" confirm="Bạn có chắc chắn muốn đổi buổi học này?" onSubmit={(fd) => R.rescheduleSession(db, user, sid, Object.fromEntries(fd))}>
      <p className="mb-3 text-slate-600">Hiện tại: {dmy(s.date)} {s.start}-{s.end}, phòng {by(db, 'rooms', s.roomId).name}, {by(db, 'teachers', s.teacherId).name}.</p>
      <Row2>
        <Fld label="Ngày học mới"><In required type="date" name="date" defaultValue={s.date} min={U.today()} /></Fld>
        <Fld label="Giáo viên (đổi nếu cần thay thế)"><Sel required name="teacherId" defaultValue={s.teacherId} options={db.teachers.filter((x) => x.status === 'Đang dạy').map((x) => [x.id, x.name])} /></Fld>
        <Fld label="Giờ bắt đầu"><In required type="time" name="start" defaultValue={s.start} /></Fld>
        <Fld label="Giờ kết thúc"><In required type="time" name="end" defaultValue={s.end} /></Fld>
      </Row2>
      <Fld label="Phòng học"><Sel required name="roomId" defaultValue={s.roomId} options={db.rooms.filter((r) => r.branchId === c.branchId).map((r) => [r.id, r.name])} /></Fld>
      <Fld label="Lý do đổi (bắt buộc)"><Area required name="reason" /></Fld>
      <Hint>Hệ thống kiểm tra lại trùng giáo viên, phòng, lịch của từng học viên và học viên học bù vào buổi này.</Hint>
    </Form>
  );
}

export function VoidForm({ pid }) {
  const { db, user } = useStore();
  const p = by(db, 'payments', pid);
  return (
    <Form title={`Hủy phiếu thu ${p.no}`} ok="Hủy phiếu" confirm="Phiếu thu sẽ bị đánh dấu hủy (vẫn lưu lịch sử). Bạn có chắc chắn?" onSubmit={(fd) => R.voidPayment(db, user, pid, fd.get('reason'))}>
      <p className="mb-3">{vnd(p.amount)} · {p.method} · {dmy(p.date)} · {by(db, 'students', p.studentId).name}</p>
      <Fld label="Lý do hủy (bắt buộc)"><Area required name="reason" /></Fld>
    </Form>
  );
}

export function RefundForm({ studentId }) {
  const { db, user } = useStore();
  const st = by(db, 'students', studentId);
  return (
    <Form title={`Hoàn tiền – ${st.name}`} ok="Ghi nhận hoàn tiền" confirm="Bạn có chắc chắn đã hoàn số tiền này cho học viên?" onSubmit={(fd) => R.refundBalance(db, user, studentId, { amount: fd.get('amount'), method: fd.get('method'), note: fd.get('note') })}>
      <p className="mb-3">Số dư hiện có: <b>{vnd(st.balance)}</b></p>
      <Fld label="Số tiền hoàn (₫)"><In required type="number" name="amount" defaultValue={st.balance} min="1" max={st.balance} /></Fld>
      <Fld label="Hình thức"><Sel required name="method" options={[['Tiền mặt', 'Tiền mặt'], ['Chuyển khoản', 'Chuyển khoản']]} /></Fld>
      <Fld label="Ghi chú"><In name="note" /></Fld>
    </Form>
  );
}

export function ChangePasswordForm() {
  const { db, user } = useStore();
  return (
    <Form title="Đổi mật khẩu" ok="Đổi mật khẩu" onSubmit={(fd) => {
      if (fd.get('next') !== fd.get('again')) throw new RuleError('Mật khẩu nhập lại không khớp.');
      return R.changePassword(db, user, { current: fd.get('current'), next: fd.get('next') });
    }}>
      <p className="mb-3 text-slate-500">Tài khoản <b>{user.username}</b>. Mật khẩu mới tối thiểu 6 ký tự.</p>
      <Fld label="Mật khẩu hiện tại"><In required type="password" name="current" autoComplete="current-password" /></Fld>
      <Fld label="Mật khẩu mới"><In required type="password" name="next" minLength={6} autoComplete="new-password" /></Fld>
      <Fld label="Nhập lại mật khẩu mới"><In required type="password" name="again" minLength={6} autoComplete="new-password" /></Fld>
    </Form>
  );
}

/* ---------- Trung tâm sao lưu tự động ---------- */
const when = (t) => (t ? new Date(t).toLocaleString('vi-VN', { hour12: false }) : '—');
export function BackupCenter() {
  const { bk, closeModal, backupNow, pickFolder, regrantFolder, forgetFolder, restoreJson, refreshBk, exportData } = useStore();
  const [snaps, setSnaps] = useState(null), [files, setFiles] = useState([]), [busy, setBusy] = useState(false), [ask, setAsk] = useState(null);
  const load = async () => { try { setSnaps(await Backup.snapshots.list()); } catch { setSnaps([]); } try { setFiles(bk.state === 'granted' ? await Backup.folder.files() : []); } catch { setFiles([]); } };
  useEffect(() => { load(); }, [bk.state, bk.snapAt, bk.folderAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const run = async (fn) => { setBusy(true); try { await fn(); await refreshBk(); await load(); } finally { setBusy(false); } };
  const sup = Backup.folderSupported(), st = bk.state;
  const doRestore = async (kind, x) => { const json = kind === 'snap' ? (await Backup.snapshots.get(x.id)).json : await Backup.folder.read(x), from = kind === 'snap' ? `bản chụp ${when(x.at)}` : `tệp ${x}`; if (await restoreJson(json, from)) closeModal(); };
  const pill = (c, t) => <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${c}`}>{t}</span>;
  return (
    <div className="fixed inset-0 z-50 grid animate-fade-in place-items-center bg-slate-950/40 p-4 backdrop-blur-xs" onMouseDown={(e) => e.target === e.currentTarget && closeModal()}>
      <div className="flex max-h-[92vh] w-full max-w-3xl animate-pop flex-col overflow-hidden rounded-[2rem] border border-slate-100 bg-white shadow-2xl" data-testid="backup-center">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-6 py-4"><h3 className="text-xl font-extrabold text-slate-900">Sao lưu tự động</h3><button type="button" aria-label="Đóng" onClick={closeModal} className="grid size-8 cursor-pointer place-items-center rounded-lg text-xl text-slate-400 hover:bg-slate-200/60">×</button></div>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-6 text-sm text-slate-700">
          <section className="rounded-2xl border border-slate-200 p-4">
            <div className="mb-1 flex flex-wrap items-center gap-2 font-extrabold text-slate-900">Thư mục trên máy tính {st === 'granted' ? pill('bg-emerald-50 text-emerald-700', 'Đang hoạt động') : st === 'prompt' ? pill('bg-amber-50 text-amber-700', 'Cần cho phép lại') : st === 'unsupported' ? pill('bg-slate-100 text-slate-600', 'Trình duyệt không hỗ trợ') : pill('bg-rose-50 text-rose-700', 'Chưa bật')}</div>
            <p className="text-slate-600">Mỗi ngày hệ thống tự ghi một tệp <b>abc-backup-năm-tháng-ngày.json</b> vào thư mục bạn chọn (nên chọn thư mục trên ổ đĩa khác hoặc OneDrive/Google Drive). Tệp được ghi đè trong ngày và tự xóa sau 30 ngày. Dữ liệu vẫn còn dù bạn xóa lịch sử duyệt web.</p>
            {!sup && <p className="mt-2 font-semibold text-amber-700">Hãy dùng Chrome hoặc Edge để bật tính năng này. Trình duyệt hiện tại vẫn có bản chụp tự động bên dưới và nút tải file JSON.</p>}
            {sup && <p className="mt-2">Thư mục hiện tại: <b data-testid="backup-folder-name">{bk.name || 'chưa chọn'}</b>{bk.folderAt ? <> · lần ghi gần nhất {when(bk.folderAt)}</> : null}</p>}
            {bk.error && <p className="mt-2 font-semibold text-rose-600">{bk.error}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {sup && <Btn disabled={busy} onClick={() => run(pickFolder)}>{st === 'none' ? 'Chọn thư mục sao lưu' : 'Đổi thư mục'}</Btn>}
              {st === 'prompt' && <Btn disabled={busy} onClick={() => run(regrantFolder)}>Cho phép ghi lại</Btn>}
              {(st === 'granted' || st === 'prompt') && <Btn v="ghost" disabled={busy} onClick={() => run(forgetFolder)}>Bỏ thư mục</Btn>}
              <Btn v="ghost" disabled={busy} onClick={() => run(backupNow)} data-testid="backup-now">Sao lưu ngay</Btn>
              <Btn v="ghost" onClick={exportData}>Tải file JSON</Btn>
            </div>
          </section>
          <section>
            <div className="mb-2 font-extrabold text-slate-900">Bản chụp trong trình duyệt <span className="font-medium text-slate-500">(giữ {Backup.SNAP_KEEP} bản gần nhất, mỗi 30 phút khi có thay đổi)</span></div>
            {!snaps ? <p className="text-slate-500">Đang tải…</p> : !snaps.length ? <p className="rounded-xl bg-slate-50 p-3 text-slate-500">Chưa có bản chụp nào. Bản đầu tiên sẽ được tạo ngay sau thay đổi dữ liệu kế tiếp, hoặc bấm “Sao lưu ngay”.</p> :
              <div className="max-h-64 overflow-auto rounded-2xl border border-slate-200"><table className="w-full text-left"><thead className="sticky top-0 bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-2">Thời điểm</th><th className="px-3 py-2">Loại</th><th className="px-3 py-2">Nội dung</th><th /></tr></thead><tbody data-testid="snap-rows">{snaps.map((x) => <tr key={x.id} className="border-t border-slate-100"><td className="px-3 py-1.5 font-semibold">{when(x.at)}</td><td className="px-3 py-1.5">{x.label}</td><td className="px-3 py-1.5 text-slate-500">{x.info.students ?? '?'} học viên · {x.info.classes ?? '?'} lớp · {x.info.payments ?? '?'} phiếu thu</td><td className="px-3 py-1.5 text-right"><button type="button" className="cursor-pointer font-bold text-blue-700 underline" onClick={() => setAsk({ kind: 'snap', x })}>Khôi phục</button></td></tr>)}</tbody></table></div>}
          </section>
          {files.length > 0 && <section>
            <div className="mb-2 font-extrabold text-slate-900">Tệp trong thư mục sao lưu</div>
            <div className="max-h-44 overflow-auto rounded-2xl border border-slate-200"><table className="w-full text-left"><tbody data-testid="file-rows">{files.map((n) => <tr key={n} className="border-t border-slate-100 first:border-0"><td className="px-3 py-1.5 font-semibold">{n}</td><td className="px-3 py-1.5 text-right"><button type="button" className="cursor-pointer font-bold text-blue-700 underline" onClick={() => setAsk({ kind: 'file', x: n })}>Khôi phục</button></td></tr>)}</tbody></table></div>
          </section>}
          {ask && <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4"><p className="font-bold text-amber-900">Thay toàn bộ dữ liệu hiện tại bằng {ask.kind === 'snap' ? `bản chụp lúc ${when(ask.x.at)}` : `tệp ${ask.x}`}?</p><p className="mt-1 text-amber-800">Dữ liệu hiện tại sẽ được giữ lại thành một bản chụp “Trước khi khôi phục” để quay lại nếu cần.</p><div className="mt-3 flex gap-2"><Btn v="bad" disabled={busy} onClick={() => run(() => doRestore(ask.kind, ask.x))} data-testid="restore-confirm">Khôi phục</Btn><Btn v="ghost" onClick={() => setAsk(null)}>Hủy</Btn></div></div>}
        </div>
      </div>
    </div>
  );
}

/* ---------- Giảm học phí / học bổng ---------- */
export function DiscountForm({ eid }) {
  const { db, user } = useStore();
  const e = by(db, 'enrollments', eid), st = by(db, 'students', e.studentId), list = e.listFee || e.fee, d = e.discount;
  const [kind, setKind] = useState(d ? d.kind : 'pct'), [val, setVal] = useState(d ? d.value : 10);
  const amt = kind === 'pct' ? Math.round(list * (Number(val) || 0) / 100) : Math.round(Number(val) || 0);
  return (
    <Form title={`Giảm học phí – ${st.name}`} ok="Áp dụng" confirm="Xác nhận thay đổi học phí của đăng ký này?" onSubmit={(fd) => R.setDiscount(db, user, eid, { kind: fd.get('kind'), value: fd.get('value'), reason: fd.get('reason') })}>
      <p className="mb-3">Lớp <b>{by(db, 'classes', e.classId).code}</b> · giá niêm yết <b>{vnd(list)}</b> · đã đóng <b>{vnd(R.paid(db, e.id))}</b>{d && <> · đang giảm <b>{vnd(d.amount)}</b> ({d.reason})</>}</p>
      <Row2>
        <Fld label="Hình thức giảm"><Sel name="kind" value={kind} onChange={(x) => setKind(x.target.value)} options={[['pct', 'Theo phần trăm (%)'], ['amt', 'Theo số tiền (₫)']]} /></Fld>
        <Fld label={kind === 'pct' ? 'Phần trăm giảm (0–100)' : 'Số tiền giảm (₫)'}><In required type="number" name="value" min="0" max={kind === 'pct' ? 100 : list} step={1} value={val} onChange={(x) => setVal(x.target.value)} /></Fld>
      </Row2>
      <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13.5px] text-emerald-900">Giảm <b>{vnd(amt)}</b> → học phí phải đóng <b>{vnd(Math.max(0, list - amt))}</b>. Nhập 0 để bỏ giảm giá.</div>
      <Fld label="Lý do (học bổng, anh em ruột, khuyến mãi…)"><In name="reason" defaultValue={d ? d.reason : ''} /></Fld>
      <Hint>Khi đổi học phí, kế hoạch chia đợt cũ (nếu có) sẽ bị xóa. Khi chuyển lớp, tỷ lệ giảm được giữ nguyên.</Hint>
    </Form>
  );
}

/* ---------- Lập kế hoạch chia đợt đóng học phí ---------- */
export function PlanForm({ eid }) {
  const { db, user } = useStore();
  const e = by(db, 'enrollments', eid), st = by(db, 'students', e.studentId), today = U.today();
  const split = (n, start, gap) => { const base = Math.floor(e.fee / n / 1000) * 1000; return Array.from({ length: n }, (_, i) => ({ due: U.addDays(start, i * gap), amount: i === n - 1 ? e.fee - base * (n - 1) : base })); };
  const [n, setN] = useState(e.plan ? e.plan.length : 3), [start, setStart] = useState(e.plan ? e.plan[0].due : U.addDays(today, 7)), [gap, setGap] = useState(30), [rows, setRows] = useState(e.plan ? e.plan.map((x) => ({ ...x })) : split(3, U.addDays(today, 7), 30));
  const sum = rows.reduce((t, x) => t + (Number(x.amount) || 0), 0);
  const redo = () => { const k = Math.max(1, Math.min(R.PLAN_MAX, Number(n) || 1)); setRows(split(k, start, Number(gap) || 30)); };
  const upd = (i, k, v) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  return (
    <Form title={`Chia đợt đóng học phí – ${st.name}`} ok="Lưu kế hoạch" onSubmit={() => R.setPlan(db, user, eid, rows)}>
      <p className="mb-3">Lớp <b>{by(db, 'classes', e.classId).code}</b> · học phí <b>{vnd(e.fee)}</b> · đã đóng <b>{vnd(R.paid(db, e.id))}</b></p>
      <div className="mb-3 grid grid-cols-3 items-end gap-3">
        <Fld label="Số đợt"><In type="number" min="1" max={R.PLAN_MAX} value={n} onChange={(x) => setN(x.target.value)} /></Fld>
        <Fld label="Hạn đợt đầu"><In type="date" value={start} onChange={(x) => setStart(x.target.value)} /></Fld>
        <Fld label="Cách nhau (ngày)"><In type="number" min="1" value={gap} onChange={(x) => setGap(x.target.value)} /></Fld>
      </div>
      <div className="mb-3"><Btn v="ghost" sm onClick={redo}>Chia đều lại</Btn></div>
      <div className="space-y-2" data-testid="plan-rows">{rows.map((x, i) => <div key={i} className="grid grid-cols-[2rem_1fr_1fr] items-center gap-2"><span className="text-sm font-bold text-slate-500">#{i + 1}</span><In type="date" value={x.due} onChange={(ev) => upd(i, 'due', ev.target.value)} /><In type="number" min="1" step="1" value={x.amount} onChange={(ev) => upd(i, 'amount', ev.target.value)} /></div>)}</div>
      <div className={`mt-3 rounded-xl px-3.5 py-2.5 text-[13.5px] font-semibold ${sum === e.fee ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>Tổng các đợt: {vnd(sum)} / {vnd(e.fee)}{sum === e.fee ? ' ✓' : ` (${sum > e.fee ? 'thừa' : 'thiếu'} ${vnd(Math.abs(sum - e.fee))})`}</div>
      {e.plan && <p className="mt-3"><button type="button" className="cursor-pointer text-sm font-bold text-rose-600 underline" onClick={() => setRows([])}>Xóa kế hoạch (để trống rồi bấm Lưu)</button></p>}
    </Form>
  );
}

/* ---------- Dời lịch hàng loạt (nghỉ lễ, Tết, sự cố) ---------- */
export function BulkShiftForm() {
  const { db, user } = useStore(), today = U.today();
  const [o, setO] = useState({ from: U.addDays(today, 7), to: U.addDays(today, 7), reason: '', branchId: '', classId: '' }), [prev, setPrev] = useState(null), [perr, setPerr] = useState('');
  const set = (k, v) => { setO((x) => ({ ...x, [k]: v, ...(k === 'branchId' ? { classId: '' } : {}) })); setPrev(null); setPerr(''); };
  const classes = db.classes.filter((c) => ['Mở đăng ký', 'Đang học'].includes(c.status) && (!o.branchId || c.branchId === o.branchId));
  const preview = () => { try { setPrev(R.bulkShiftPlan(db, user, o)); setPerr(''); } catch (e) { setPrev(null); setPerr(e.message); } };
  return (
    <Form title="Dời lịch học dịp nghỉ" ok="Dời lịch" lg confirm={prev ? `Dời ${prev.plan.length} buổi của ${prev.classes} lớp sang ngày khác?` : 'Hãy bấm “Xem trước” trước khi dời lịch.'} onSubmit={() => { if (!prev) throw new Error('Hãy bấm “Xem trước” để kiểm tra các buổi sẽ được dời trước khi áp dụng.'); return R.bulkShift(db, user, o); }}>
      <Hint>Các buổi <b>chưa diễn ra</b> trong khoảng nghỉ được dời sang các ngày học kế tiếp (đúng thứ trong tuần của lớp, sau buổi cuối), tự tránh trùng phòng, giáo viên và học viên. Số buổi mỗi lớp không đổi, lớp sẽ kết thúc muộn hơn.</Hint>
      <Row2>
        <Fld label="Nghỉ từ ngày"><In required type="date" value={o.from} min={today} onChange={(e) => set('from', e.target.value)} /></Fld>
        <Fld label="Đến hết ngày"><In required type="date" value={o.to} min={o.from} onChange={(e) => set('to', e.target.value)} /></Fld>
      </Row2>
      <Row2>
        <Fld label="Chi nhánh"><Sel value={o.branchId} onChange={(e) => set('branchId', e.target.value)} options={[['', 'Tất cả chi nhánh'], ...db.branches.map((b) => [b.id, b.name])]} /></Fld>
        <Fld label="Lớp"><Sel value={o.classId} onChange={(e) => set('classId', e.target.value)} options={[['', 'Tất cả lớp'], ...classes.map((c) => [c.id, c.code])]} /></Fld>
      </Row2>
      <Fld label="Lý do"><In required value={o.reason} placeholder="Nghỉ Tết Nguyên đán, bão, mất điện…" onChange={(e) => set('reason', e.target.value)} /></Fld>
      <div className="mb-3 flex items-center gap-3"><Btn v="ghost" onClick={preview} data-testid="shift-preview">Xem trước</Btn>{perr && <span className="text-sm font-semibold text-rose-600">{perr}</span>}{prev && <span className="text-sm font-bold text-emerald-700">Sẽ dời {prev.plan.length} buổi của {prev.classes} lớp</span>}</div>
      {prev && <div className="max-h-64 overflow-auto rounded-2xl border border-slate-200"><table className="w-full text-left text-sm"><thead className="sticky top-0 bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-2">Lớp</th><th className="px-3 py-2">Buổi</th><th className="px-3 py-2">Ngày cũ</th><th className="px-3 py-2">Ngày mới</th></tr></thead><tbody data-testid="shift-rows">{prev.plan.map((x) => <tr key={x.sessionId} className="border-t border-slate-100"><td className="px-3 py-1.5 font-semibold">{x.code}</td><td className="px-3 py-1.5">{x.no}</td><td className="px-3 py-1.5">{dmy(x.from)}</td><td className="px-3 py-1.5 font-bold text-emerald-700">{dmy(x.to)}</td></tr>)}</tbody></table></div>}
    </Form>
  );
}
