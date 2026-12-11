import { excelDate } from './xlsx.js';
/* =====================================================================
 * rules.js – Lớp nghiệp vụ (service layer) của Trung tâm Anh ngữ ABC.
 * Mọi luật quan trọng được kiểm tra ở đây; giao diện chỉ gọi hàm.
 * Không phụ thuộc DOM nên có thể chạy kiểm thử độc lập (xem tests.js).
 *
 * CÁC CON SỐ TRONG CFG LÀ GIẢ ĐỊNH, cần giảng viên (chủ đầu tư) xác nhận.
 * ===================================================================== */
class RuleError extends Error {}
const fail = (m) => { throw new RuleError(m); };

const U = {
  id: (p) => p + '_' + Math.random().toString(36).slice(2, 9),
  iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); },
  parse(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); },
  today() { return U.iso(new Date()); },
  addDays(s, n) { const d = U.parse(s); d.setDate(d.getDate() + n); return U.iso(d); },
  addMonths(s, n) { const d = U.parse(s); d.setMonth(d.getMonth() + n); return U.iso(d); },
  dow(s) { return U.parse(s).getDay(); },
  monday(s) { const d = U.dow(s); return U.addDays(s, d === 0 ? -6 : 1 - d); },
  dmy(s) { if (!s) return ''; const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`; },
  vnd(n) { return new Intl.NumberFormat('vi-VN').format(Math.round(n || 0)) + ' ₫'; },
  DOW: ['CN', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'],
};

const CFG = {
  minStudents: 10,     // sĩ số tối thiểu để mở lớp (đã xác nhận)
  maxStudents: 20,     // sĩ số tối đa
  minPaidPct: 0.5,     // đóng tối thiểu 50% học phí để được xác nhận chỗ
  maxReservePct: 0.5,  // chỉ được bảo lưu khi đã học không quá 50% số buổi
  reserveMonths: 3,    // thời hạn bảo lưu (1 chu kỳ)
  maxMakeup: 2,        // số buổi học bù tối đa / đăng ký học
  lateJoin: 2,         // lớp đã học quá số buổi này thì không nhận thêm
  holdDays: 7,         // giữ chỗ tối đa 7 ngày cho đăng ký chưa đủ mức xác nhận ở lớp chưa khai giảng; quá hạn tự hủy và hoàn tiền vào số dư
  certMinAttendance: 80, // chuyên cần tối thiểu (%) để được cấp giấy chứng nhận hoàn thành
  absentAlert: 3,      // vắng liên tiếp từng này buổi thì đưa vào danh sách cần liên hệ
  maxScore: 10,       // thang điểm bài tập về nhà (BTVN): 0 – 10
  attendanceEditDays: 7, // giáo viên sửa điểm danh trong 7 ngày kể từ buổi học; sau đó chỉ Quản lý đào tạo và phải ghi lý do
  termMonths: 3,       // đợt đào tạo kéo dài đúng 3 tháng (lớp mở trong đợt được phép kết thúc ở đợt sau)
};
/* Chính sách tiền khi bảo lưu / chuyển lớp / hủy đăng ký giữa chừng (giả định):
 *   tiền được giữ lại = tiền đã đóng − giá trị các buổi đã học (học phí × số buổi đã học / tổng số buổi), tối thiểu 0.
 * Học bù: giữ chỗ ngay khi gửi yêu cầu. Học viên bảo lưu/chuyển/hủy thì các buổi học bù đã xin tự hủy. */
const LIVE = ['Chờ đóng phí', 'Đã xác nhận', 'Hoàn thành']; // trạng thái chiếm chỗ trong lớp
const PERMS = {
  master: ['manager'], klass: ['manager'], approve: ['manager'],
  student: ['manager', 'enroll'], enroll: ['manager', 'enroll'], request: ['manager', 'enroll'], lead: ['manager', 'enroll'],
  discount: ['manager'], pay: ['manager', 'accountant'], report: ['manager', 'accountant'], attend: ['manager', 'teacher'],
  finance: ['manager', 'accountant'], remind: ['manager', 'enroll', 'accountant'],
};
/* Chủ trung tâm (owner): xem mọi số liệu nhưng không có quyền ghi nào ở trên. R.canView dùng cho các trang chỉ xem. */
const VIEW_ONLY = ['owner'];

const R = { CFG, LIVE, PERMS };
R.COLLECTIBLE = ['Chờ đóng phí', 'Đã xác nhận', 'Hoàn thành']; // đăng ký còn được thu học phí (kể cả đã hoàn thành mà còn nợ)
R.METHODS = ['Tiền mặt', 'Chuyển khoản', 'Số dư'];
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const validIso = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && U.iso(U.parse(s)) === s;

/* ---------- tiện ích truy cập dữ liệu ---------- */
R.can = (u, a) => !!u && (PERMS[a] || []).includes(u.role);
R.canView = (u, a) => R.can(u, a) || (!!u && VIEW_ONLY.includes(u.role));
R.readOnly = (u) => !!u && VIEW_ONLY.includes(u.role);
R.need = (u, a) => { if (!R.can(u, a)) fail('Bạn không có quyền thực hiện thao tác này.'); };
R.by = (db, col, id) => db[col].find((x) => x.id === id);
R.must = (db, col, id, label) => R.by(db, col, id) || fail(`Không tìm thấy ${label || col}.`);
R.atomic = (db, fn) => { // lỗi giữa chừng => khôi phục nguyên trạng
  const snap = JSON.stringify(db);
  try { return fn(); } catch (e) {
    const o = JSON.parse(snap); Object.keys(db).forEach((k) => delete db[k]); Object.assign(db, o); throw e;
  }
};
R.paid = (db, eid) => db.payments.filter((p) => p.enrollmentId === eid && !p.voided).reduce((s, p) => s + p.amount, 0);
R.migrate = (db) => { ['ledger', 'audit', 'expenses', 'remindLog'].forEach((k) => { if (!Array.isArray(db[k])) db[k] = []; }); return db; }; // bảng thêm về sau
/* Mọi thay đổi số dư học viên đều ghi vào sổ số dư (ledger) để có lịch sử */
R._balance = (db, studentId, delta, type, note, by, ref) => {
  const st = R.must(db, 'students', studentId, 'học viên'); R.migrate(db);
  st.balance = (st.balance || 0) + delta;
  db.ledger.push({ id: U.id('lg'), studentId, date: U.today(), amount: delta, type, note: note || '', by: by || '', ref: ref || '', balanceAfter: st.balance });
};
/* Giá trị các buổi đã học của một đăng ký, và số tiền còn được giữ lại khi rời lớp giữa chừng */
R.studied = (db, e) => { const total = R.sessions(db, e.classId).length; return total ? Math.round(e.fee * R.held(db, e.classId) / total) : 0; };
R.refundable = (db, e) => Math.max(0, R.paid(db, e.id) - R.studied(db, e));
/* Hủy các yêu cầu học bù còn hiệu lực của một đăng ký (khi đăng ký bảo lưu/chuyển/hủy) */
R._dropMakeups = (db, eid, why) => { for (const r of db.requests) if (r.type === 'makeup' && ['Chờ duyệt', 'Đã duyệt'].includes(r.status) && r.data.enrollmentId === eid) { r.status = 'Đã hủy'; r.note = why; } };
R.due = (db, e) => Math.max(0, e.fee - R.paid(db, e.id));
R.live = (db, cid) => db.enrollments.filter((e) => e.classId === cid && LIVE.includes(e.status));
R.confirmed = (db, cid) => db.enrollments.filter((e) => e.classId === cid && (e.status === 'Đã xác nhận' || e.status === 'Hoàn thành'));
R.sessions = (db, cid) => db.sessions.filter((s) => s.classId === cid).sort((a, b) => a.no - b.no);
R.held = (db, cid) => R.sessions(db, cid).filter((s) => s.held).length;
R.classLabel = (db, c) => c ? c.code : '';
R.scheduleText = (c) => c && c.weekdays && c.weekdays.length ? `${c.weekdays.map((d) => U.DOW[d]).join(', ')} · ${c.start}-${c.end}` : 'Chưa xếp lịch';

/* ---------- kiểm tra trùng lịch ---------- */
const overlap = (a, b) => a.date === b.date && a.start < b.end && b.start < a.end;

R.resourceConflicts = (db, sessions, roomId, teacherId, excludeClassId, excludeSessionId) => {
  const out = [], room = R.by(db, 'rooms', roomId), tch = R.by(db, 'teachers', teacherId);
  for (const t of sessions) for (const s of db.sessions) {
    if (s.classId === excludeClassId || s.id === excludeSessionId || !overlap(s, t)) continue;
    const c = R.by(db, 'classes', s.classId);
    if (s.roomId === roomId) out.push(`phòng ${room.name} đã có lớp ${c ? c.code : '?'} ngày ${U.dmy(t.date)} (${s.start}-${s.end})`);
    if (s.teacherId === teacherId) out.push(`giáo viên ${tch.name} đã dạy lớp ${c ? c.code : '?'} ngày ${U.dmy(t.date)} (${s.start}-${s.end})`);
  }
  return [...new Set(out)];
};

/* Các khoảng thời gian học viên đã bận: buổi của các lớp đang học + buổi học bù đã/đang xin */
R.studentBusy = (db, studentId, { excludeEid, excludeClass, excludeReq } = {}) => {
  const out = [];
  for (const e of db.enrollments) {
    if (e.studentId !== studentId || !LIVE.includes(e.status) || e.id === excludeEid || e.classId === excludeClass) continue;
    const c = R.by(db, 'classes', e.classId);
    for (const s of R.sessions(db, e.classId)) out.push({ ...s, label: `lớp ${c.code}` });
  }
  for (const r of db.requests) {
    if (r.type !== 'makeup' || r.studentId !== studentId || r.id === excludeReq || !['Chờ duyệt', 'Đã duyệt'].includes(r.status)) continue;
    const s = R.by(db, 'sessions', r.data.targetSessionId); if (!s) continue;
    out.push({ ...s, label: `buổi học bù lớp ${R.by(db, 'classes', s.classId).code}` });
  }
  return out;
};
R.studentConflictWith = (db, studentId, sessions, opts) => {
  const busy = R.studentBusy(db, studentId, opts);
  for (const t of sessions) { const s = busy.find((x) => overlap(x, t)); if (s) return `Học viên trùng lịch với ${s.label} ngày ${U.dmy(t.date)} (${s.start}-${s.end}).`; }
  return null;
};
R.studentConflict = (db, studentId, classId, excludeEid) => R.studentConflictWith(db, studentId, R.sessions(db, classId), { excludeEid, excludeClass: classId });

/* ---------- lớp học & lịch ---------- */
/* Mã lớp = <khóa>-<chi nhánh>-<đợt>-<số thứ tự>; số thứ tự = lớn nhất đã dùng + 1 nên không bao giờ trùng dù có xóa/sửa */
const classCode = (db, course, br, term, selfId) => {
  const prefix = `${course.code}-${br.code}-${term.code}-`;
  const max = db.classes.filter((c) => c.id !== selfId && c.code.startsWith(prefix)).reduce((m, c) => Math.max(m, parseInt(c.code.slice(prefix.length), 10) || 0), 0);
  return prefix + String(max + 1).padStart(2, '0');
};
R.createClass = (db, u, p) => { R.need(u, 'klass'); return R.atomic(db, () => {
  const course = R.must(db, 'courses', p.courseId, 'khóa học'), br = R.must(db, 'branches', p.branchId, 'chi nhánh'), term = R.must(db, 'terms', p.termId, 'đợt đào tạo');
  const c = { id: U.id('cl'), code: classCode(db, course, br, term, null), courseId: course.id, branchId: br.id, termId: term.id, status: 'Nháp', weekdays: [], start: '', end: '', roomId: '', teacherId: '', startDate: '' };
  db.classes.push(c); return c;
}); };

R.setSchedule = (db, u, classId, p) => { R.need(u, 'klass'); return R.atomic(db, () => {
  const c = R.must(db, 'classes', classId, 'lớp'), course = R.by(db, 'courses', c.courseId), term = R.by(db, 'terms', c.termId);
  if (!['Nháp', 'Mở đăng ký'].includes(c.status)) fail('Chỉ sửa được lịch khi lớp ở trạng thái Nháp hoặc Mở đăng ký.');
  const wd = [...new Set((p.weekdays || []).map(Number))];
  if (!wd.length) fail('Chọn ít nhất một ngày học trong tuần.');
  if (wd.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) fail('Ngày học trong tuần không hợp lệ.');
  if (!TIME_RE.test(p.start || '') || !TIME_RE.test(p.end || '')) fail('Giờ học phải theo định dạng HH:mm (00:00–23:59).');
  if (p.start >= p.end) fail('Giờ học không hợp lệ (giờ kết thúc phải sau giờ bắt đầu).');
  if (!Number.isInteger(course.sessions) || course.sessions < 1 || course.sessions > 200) fail('Số buổi của khóa học không hợp lệ.');
  if (!validIso(p.startDate)) fail('Ngày khai giảng không hợp lệ.');
  const room = R.must(db, 'rooms', p.roomId, 'phòng học'), tch = R.must(db, 'teachers', p.teacherId, 'giáo viên');
  if (room.branchId !== c.branchId) fail('Phòng học không thuộc chi nhánh của lớp.');
  if (tch.status !== 'Đang dạy') fail('Giáo viên này hiện không nhận lớp.');
  if (p.startDate < term.start || p.startDate > term.end) fail(`Ngày khai giảng phải nằm trong ${term.name} (${U.dmy(term.start)} – ${U.dmy(term.end)}).`);
  const list = []; let d = p.startDate;
  while (list.length < course.sessions) { if (wd.includes(U.dow(d))) list.push(d); d = U.addDays(d, 1); }
  const ss = list.map((date, i) => ({ id: U.id('ss'), classId, no: i + 1, date, start: p.start, end: p.end, roomId: room.id, teacherId: tch.id, held: false }));
  const cf = R.resourceConflicts(db, ss, room.id, tch.id, classId);
  if (cf.length) fail('Không thể lưu lịch vì trùng: ' + cf.slice(0, 3).join('; ') + (cf.length > 3 ? ` … (và ${cf.length - 3} xung đột khác)` : '') + '.');
  for (const e of R.live(db, classId)) { // đổi lịch không được làm học viên đã ghi danh bị trùng lịch
    const msg = R.studentConflictWith(db, e.studentId, ss, { excludeClass: classId });
    if (msg) fail(`Không thể đổi lịch vì học viên ${R.by(db, 'students', e.studentId).name} sẽ bị trùng lịch. ${msg}`);
  }
  db.sessions = db.sessions.filter((s) => s.classId !== classId).concat(ss);
  Object.assign(c, { weekdays: wd, start: p.start, end: p.end, roomId: room.id, teacherId: tch.id, startDate: p.startDate, endDate: list[list.length - 1] });
  return c;
}); };

R.openRegistration = (db, u, classId) => { R.need(u, 'klass');
  const c = R.must(db, 'classes', classId, 'lớp');
  if (c.status !== 'Nháp') fail('Lớp không ở trạng thái Nháp.');
  if (!R.sessions(db, classId).length) fail('Phải xếp lịch học trước khi mở đăng ký.');
  c.status = 'Mở đăng ký'; return c; };

R.confirmOpen = (db, u, classId) => { R.need(u, 'klass'); return R.atomic(db, () => {
  const c = R.must(db, 'classes', classId, 'lớp');
  if (c.status !== 'Mở đăng ký') fail('Chỉ xác nhận mở lớp khi lớp đang Mở đăng ký.');
  const n = R.confirmed(db, classId).length;
  if (n < CFG.minStudents) fail(`Chưa đủ sĩ số tối thiểu: ${n}/${CFG.minStudents} học viên đã xác nhận (đóng ≥ ${CFG.minPaidPct * 100}% học phí).`);
  const cf = R.resourceConflicts(db, R.sessions(db, classId), c.roomId, c.teacherId, classId);
  if (cf.length) fail('Lịch lớp bị trùng: ' + cf[0] + '.');
  c.status = 'Đang học'; return c;
}); };

R.finishClass = (db, u, classId, reason) => { R.need(u, 'klass'); return R.atomic(db, () => {
  const c = R.must(db, 'classes', classId, 'lớp');
  if (c.status !== 'Đang học') fail('Chỉ kết thúc lớp đang học.');
  const total = R.sessions(db, classId).length, done = R.held(db, classId);
  if (!done) fail('Lớp chưa tổ chức buổi học nào nên chưa thể kết thúc.');
  if (done < total) {
    if (!String(reason || '').trim()) fail(`Lớp mới học ${done}/${total} buổi. Hãy nhập lý do nếu muốn kết thúc sớm.`);
    c.finishNote = String(reason).trim();
  }
  c.status = 'Kết thúc';
  db.enrollments.filter((e) => e.classId === classId && e.status === 'Đã xác nhận').forEach((e) => { e.status = 'Hoàn thành'; });
  return c;
}); };

/* Sửa thông tin lớp (chỉ khi còn Nháp). Đổi khóa/chi nhánh/đợt thì lịch cũ không còn đúng nên bị xóa. */
R.updateClass = (db, u, id, p) => { R.need(u, 'klass'); return R.atomic(db, () => {
  const c = R.must(db, 'classes', id, 'lớp');
  if (c.status !== 'Nháp') fail('Chỉ sửa thông tin lớp khi lớp ở trạng thái Nháp.');
  if (db.enrollments.some((e) => e.classId === id)) fail('Lớp đã có dữ liệu đăng ký nên không thể sửa.');
  const course = R.must(db, 'courses', p.courseId, 'khóa học'), br = R.must(db, 'branches', p.branchId, 'chi nhánh'), term = R.must(db, 'terms', p.termId, 'đợt đào tạo');
  const changed = c.courseId !== course.id || c.branchId !== br.id || c.termId !== term.id;
  if (changed) {
    db.sessions = db.sessions.filter((s) => s.classId !== id);
    Object.assign(c, { weekdays: [], start: '', end: '', roomId: '', teacherId: '', startDate: '', endDate: '' });
  }
  Object.assign(c, { courseId: course.id, branchId: br.id, termId: term.id });
  if (changed) c.code = classCode(db, course, br, term, id); // không đổi nhóm thì giữ nguyên mã
  return changed ? 'Đã lưu. Lịch học cũ bị xóa, hãy xếp lại lịch.' : 'Đã lưu';
}); };
/* Xóa lớp: chỉ lớp Nháp hoặc đã hủy và chưa có dữ liệu đăng ký */
R.deleteClass = (db, u, id) => { R.need(u, 'klass'); return R.atomic(db, () => {
  const c = R.must(db, 'classes', id, 'lớp');
  if (!['Nháp', 'Đã hủy'].includes(c.status)) fail('Chỉ xóa được lớp ở trạng thái Nháp hoặc Đã hủy. Lớp đang hoạt động hãy hủy hoặc kết thúc trước.');
  if (db.enrollments.some((e) => e.classId === id)) fail('Lớp đã có dữ liệu đăng ký học nên không thể xóa (cần giữ lịch sử).');
  db.sessions = db.sessions.filter((s) => s.classId !== id);
  db.classes = db.classes.filter((x) => x.id !== id);
  return 'Đã xóa lớp ' + c.code;
}); };

/* ---------- tài khoản nhân viên ---------- */
R.ROLES = ['manager', 'enroll', 'accountant', 'teacher', 'owner'];
R.ROLE_TITLE = { manager: 'Quản lý đào tạo', enroll: 'Nhân viên ghi danh', accountant: 'Kế toán', teacher: 'Giáo viên' };
R.saveUser = (db, u, id, p) => { R.need(u, 'master'); return R.atomic(db, () => {
  const name = String(p.name || '').trim(), username = String(p.username || '').trim().toLowerCase(), pw = String(p.password || '');
  if (!name) fail('Nhập họ tên nhân viên.');
  if (!/^[a-z0-9._-]{3,}$/.test(username)) fail('Tên đăng nhập tối thiểu 3 ký tự, chỉ gồm chữ thường không dấu, số và . _ -');
  if (!R.ROLES.includes(p.role)) fail('Vai trò không hợp lệ.');
  if (db.users.some((x) => x.id !== id && x.username === username)) fail('Tên đăng nhập đã tồn tại.');
  if (p.role === 'teacher' && !R.by(db, 'teachers', p.teacherId)) fail('Tài khoản giáo viên phải gắn với một giáo viên trong danh mục.');
  const old = id ? R.must(db, 'users', id, 'tài khoản') : null;
  if (!old && pw.length < 6) fail('Mật khẩu tối thiểu 6 ký tự.');
  if (old && pw && pw.length < 6) fail('Mật khẩu mới tối thiểu 6 ký tự.');
  if (old && old.role === 'manager' && p.role !== 'manager') {
    if (old.id === u.id) fail('Không thể tự hạ quyền của chính mình.');
    if (db.users.filter((x) => x.role === 'manager').length <= 1) fail('Hệ thống phải còn ít nhất một Quản lý đào tạo.');
  }
  const data = { name, username, role: p.role, title: R.ROLE_TITLE[p.role], teacherId: p.role === 'teacher' ? p.teacherId : undefined };
  if (old) { Object.assign(old, data); if (pw) old.password = pw; return 'Đã cập nhật tài khoản'; }
  db.users.push({ id: U.id('u'), password: pw, ...data }); return 'Đã thêm tài khoản';
}); };
R.changePassword = (db, u, { current, next }) => R.atomic(db, () => {
  const me = u && R.by(db, 'users', u.id); if (!me) fail('Không tìm thấy tài khoản.');
  if (String(current || '') !== me.password) fail('Mật khẩu hiện tại không đúng.');
  if (String(next || '').length < 6) fail('Mật khẩu mới tối thiểu 6 ký tự.');
  if (next === current) fail('Mật khẩu mới phải khác mật khẩu hiện tại.');
  me.password = String(next); return 'Đã đổi mật khẩu';
});
R.deleteUser = (db, u, id) => { R.need(u, 'master'); return R.atomic(db, () => {
  const t = R.must(db, 'users', id, 'tài khoản');
  if (t.id === u.id) fail('Không thể xóa tài khoản đang đăng nhập.');
  if (t.role === 'manager' && db.users.filter((x) => x.role === 'manager').length <= 1) fail('Hệ thống phải còn ít nhất một Quản lý đào tạo.');
  db.users = db.users.filter((x) => x.id !== id); return 'Đã xóa tài khoản ' + t.username;
}); };

/* Hoàn tiền mặt/chuyển khoản từ số dư của học viên */
R.refundBalance = (db, u, studentId, { amount, method, note }) => { R.need(u, 'pay'); return R.atomic(db, () => {
  const st = R.must(db, 'students', studentId, 'học viên'); amount = Math.round(Number(amount));
  if (!['Tiền mặt', 'Chuyển khoản'].includes(method)) fail('Hình thức hoàn tiền không hợp lệ.');
  if (!Number.isFinite(amount) || amount <= 0) fail('Số tiền hoàn phải lớn hơn 0.');
  if (amount > (st.balance || 0)) fail(`Số tiền hoàn vượt quá số dư của học viên (${U.vnd(st.balance || 0)}).`);
  R._balance(db, studentId, -amount, 'Hoàn tiền', `${method}${note ? ' – ' + note : ''}`, u.name);
  return `Đã hoàn ${U.vnd(amount)} cho ${st.name}`;
}); };

/* Hủy phiếu thu (không xóa, giữ lịch sử và lý do) */
R.voidPayment = (db, u, pid, reason) => { R.need(u, 'pay'); return R.atomic(db, () => {
  const p = R.must(db, 'payments', pid, 'phiếu thu');
  if (p.voided) fail('Phiếu thu này đã bị hủy trước đó.');
  if (!['Thu', 'Trừ số dư'].includes(p.type)) fail('Chỉ hủy được phiếu thu tiền mới hoặc phiếu trừ số dư.');
  if (!String(reason || '').trim()) fail('Nhập lý do hủy phiếu thu.');
  const e = R.must(db, 'enrollments', p.enrollmentId, 'đăng ký học');
  if (!R.COLLECTIBLE.includes(e.status)) fail('Đăng ký đã bảo lưu/chuyển lớp/hủy nên không thể hủy phiếu thu.');
  Object.assign(p, { voided: true, voidReason: String(reason).trim(), voidBy: u.name, voidAt: U.today() });
  if (p.type === 'Trừ số dư') R._balance(db, p.studentId, p.amount, 'Hoàn lại do hủy phiếu thu', p.no, u.name, e.id);
  const c = R.by(db, 'classes', e.classId);
  if (e.status === 'Đã xác nhận' && c.status === 'Mở đăng ký' && R.paid(db, e.id) < e.fee * CFG.minPaidPct) e.status = 'Chờ đóng phí';
  return `Đã hủy phiếu thu ${p.no}`;
}); };

/* Đổi ngày/giờ/phòng/giáo viên của MỘT buổi học (kiểm tra lại giáo viên, phòng, học viên và học bù liên quan; lưu lịch sử) */
R.rescheduleSession = (db, u, sid, p) => { R.need(u, 'klass'); return R.atomic(db, () => {
  const s = R.must(db, 'sessions', sid, 'buổi học'), c = R.by(db, 'classes', s.classId);
  if (!['Mở đăng ký', 'Đang học'].includes(c.status)) fail('Chỉ đổi buổi học của lớp đang mở đăng ký hoặc đang học.');
  if (s.held) fail('Buổi học đã diễn ra, không thể đổi.');
  if (!String(p.reason || '').trim()) fail('Nhập lý do đổi buổi học.');
  if (!validIso(p.date)) fail('Ngày học không hợp lệ.');
  if (p.date < U.today()) fail('Không thể đổi sang ngày đã qua.');
  if (!TIME_RE.test(p.start || '') || !TIME_RE.test(p.end || '') || p.start >= p.end) fail('Giờ học phải theo định dạng HH:mm và giờ kết thúc sau giờ bắt đầu.');
  const room = R.must(db, 'rooms', p.roomId, 'phòng học'), tch = R.must(db, 'teachers', p.teacherId, 'giáo viên');
  if (room.branchId !== c.branchId) fail('Phòng học không thuộc chi nhánh của lớp.');
  if (tch.status !== 'Đang dạy') fail('Giáo viên này hiện không nhận lớp.');
  const t = { date: p.date, start: p.start, end: p.end };
  if (R.sessions(db, c.id).some((x) => x.id !== s.id && overlap(x, t))) fail('Trùng với một buổi khác của chính lớp này.');
  const cf = R.resourceConflicts(db, [t], room.id, tch.id, null, s.id);
  if (cf.length) fail('Không thể đổi buổi học vì trùng: ' + cf.slice(0, 3).join('; ') + '.');
  for (const e of R.live(db, c.id)) { // học viên của lớp
    const m = R.studentConflictWith(db, e.studentId, [t], { excludeClass: c.id });
    if (m) fail(`Học viên ${R.by(db, 'students', e.studentId).name} sẽ bị trùng lịch. ${m}`);
  }
  for (const r of db.requests) { // học viên học bù vào buổi này
    if (r.type !== 'makeup' || r.data.targetSessionId !== s.id || !['Chờ duyệt', 'Đã duyệt'].includes(r.status)) continue;
    const m = R.studentConflictWith(db, r.studentId, [t], { excludeReq: r.id });
    if (m) fail(`Học viên học bù ${R.by(db, 'students', r.studentId).name} sẽ bị trùng lịch. ${m}`);
  }
  s.history = (s.history || []).concat({ at: U.today(), by: u.name, reason: String(p.reason).trim(), from: { date: s.date, start: s.start, end: s.end, roomId: s.roomId, teacherId: s.teacherId } });
  Object.assign(s, { date: p.date, start: p.start, end: p.end, roomId: room.id, teacherId: tch.id });
  const all = R.sessions(db, c.id); c.endDate = all.map((x) => x.date).sort().pop();
  return `Đã đổi buổi ${s.no} của lớp ${c.code} sang ${U.dmy(p.date)} ${p.start}-${p.end}`;
}); };

R.cancelClass = (db, u, classId) => { R.need(u, 'klass'); return R.atomic(db, () => {
  const c = R.must(db, 'classes', classId, 'lớp');
  if (!['Nháp', 'Mở đăng ký'].includes(c.status)) fail('Chỉ hủy được lớp chưa khai giảng.');
  for (const e of db.enrollments.filter((x) => x.classId === classId && LIVE.includes(x.status))) { // tiền đã đóng -> số dư học viên
    const back = R.paid(db, e.id); if (back > 0) R._balance(db, e.studentId, back, 'Hoàn từ hủy lớp', `Lớp ${c.code}`, u.name, e.id);
    e.status = 'Đã hủy'; e.cancelNote = 'Lớp bị hủy'; R._dropMakeups(db, e.id, 'Lớp bị hủy');
  }
  db.sessions = db.sessions.filter((s) => s.classId !== classId);
  c.status = 'Đã hủy'; return c;
}); };

/* ---------- đăng ký học & học phí ---------- */
/* Kiểm tra điều kiện đưa học viên vào lớp – dùng chung cho ghi danh, chuyển lớp, học lại (excludeEid = đăng ký cũ được bỏ qua) */
R.enrollCheck = (db, studentId, classId, excludeEid) => {
  const st = R.must(db, 'students', studentId, 'học viên'), c = R.must(db, 'classes', classId, 'lớp');
  if (st.status !== 'Hoạt động') fail('Hồ sơ học viên đang ngừng hoạt động.');
  if (!['Mở đăng ký', 'Đang học'].includes(c.status)) fail('Lớp chưa mở đăng ký hoặc đã đóng đăng ký.');
  if (c.status === 'Đang học' && R.held(db, classId) > CFG.lateJoin) fail(`Lớp đã học quá ${CFG.lateJoin} buổi, không nhận thêm học viên.`);
  const live = R.live(db, classId);
  if (live.some((e) => e.studentId === studentId && e.id !== excludeEid)) fail('Học viên đã đăng ký lớp này.');
  if (live.length >= CFG.maxStudents) fail(`Lớp đã hết chỗ (đủ sĩ số tối đa ${CFG.maxStudents}).`);
  const dup = db.enrollments.find((e) => e.id !== excludeEid && e.studentId === studentId && LIVE.includes(e.status) && (() => { const o = R.by(db, 'classes', e.classId); return o.courseId === c.courseId && o.termId === c.termId; })());
  if (dup) fail('Học viên đã đăng ký khóa học này trong đợt này ở lớp khác.');
  const cf = R.studentConflict(db, studentId, classId, excludeEid); if (cf) fail(cf);
  return { st, c };
};
R._enroll = (db, studentId, classId) => {
  const { c } = R.enrollCheck(db, studentId, classId, null);
  const e = { id: U.id('en'), studentId, classId, fee: R.by(db, 'courses', c.courseId).fee, status: 'Chờ đóng phí', createdAt: U.today() };
  db.enrollments.push(e); return e;
};
R.enroll = (db, u, studentId, classId) => { R.need(u, 'enroll'); return R.atomic(db, () => R._enroll(db, studentId, classId)); };

R.refresh = (db, e) => { if (e.status === 'Chờ đóng phí' && R.paid(db, e.id) >= e.fee * CFG.minPaidPct) e.status = 'Đã xác nhận'; };
R._pay = (db, e, amount, method, type, note, by) => {
  db.meta.receiptSeq++;
  const p = { id: U.id('pt'), no: 'PT' + String(db.meta.receiptSeq).padStart(5, '0'), enrollmentId: e.id, studentId: e.studentId, amount, method, type, note: note || '', date: U.today(), by: by || '' };
  db.payments.push(p); R.refresh(db, e); return p;
};
R.addPayment = (db, u, eid, { amount, method, note }) => { R.need(u, 'pay'); return R.atomic(db, () => {
  const e = R.must(db, 'enrollments', eid, 'đăng ký học'); amount = Math.round(Number(amount));
  if (!R.COLLECTIBLE.includes(e.status)) fail('Đăng ký này không còn ở trạng thái thu phí.');
  if (!R.METHODS.includes(method)) fail('Hình thức thanh toán không hợp lệ.');
  if (!Number.isFinite(amount) || !(amount > 0)) fail('Số tiền phải là số lớn hơn 0.');
  if (amount > R.due(db, e)) fail(`Số tiền vượt quá khoản còn phải đóng (${U.vnd(R.due(db, e))}).`);
  if (method === 'Số dư') {
    const st = R.by(db, 'students', e.studentId);
    if (amount > st.balance) fail(`Số dư của học viên không đủ (${U.vnd(st.balance)}).`);
    R._balance(db, st.id, -amount, 'Trừ số dư học phí', `Lớp ${R.by(db, 'classes', e.classId).code}`, u.name, e.id); return R._pay(db, e, amount, method, 'Trừ số dư', note, u.name);
  }
  return R._pay(db, e, amount, method, 'Thu', note, u.name);
}); };
R._credit = (db, e, amount, note) => { // đưa khoản tiền đã có vào đăng ký mới; phần dư vào số dư học viên
  const use = Math.min(amount, e.fee);
  if (use > 0) R._pay(db, e, use, 'Chuyển nội bộ', 'Chuyển nội bộ', note, 'Hệ thống');
  if (amount > use) R._balance(db, e.studentId, amount - use, 'Phần dư cộng vào số dư', note, 'Hệ thống', e.id);
};

/* ---------- yêu cầu đặc biệt: bảo lưu / chuyển lớp / học bù ---------- */
R.V = {
  reserve(db, d) {
    const e = R.must(db, 'enrollments', d.enrollmentId, 'đăng ký học');
    if (e.status !== 'Đã xác nhận') fail('Chỉ bảo lưu được khi học viên đang học (đã đóng tối thiểu ' + CFG.minPaidPct * 100 + '% học phí).');
    const c = R.by(db, 'classes', e.classId);
    if (c.status !== 'Đang học') fail('Chỉ bảo lưu cho lớp đang học. Lớp chưa khai giảng thì hủy đăng ký/chuyển lớp.');
    const total = R.sessions(db, c.id).length, done = R.held(db, c.id);
    if (total && done / total > CFG.maxReservePct) fail(`Đã học ${done}/${total} buổi, vượt ${CFG.maxReservePct * 100}% nên không được bảo lưu.`);
    return { e, c, total, done };
  },
  transfer(db, d) {
    const e = R.must(db, 'enrollments', d.enrollmentId, 'đăng ký học');
    if (!['Chờ đóng phí', 'Đã xác nhận'].includes(e.status)) fail('Đăng ký này không thể chuyển lớp (phải đang học hoặc chờ đóng phí).');
    const from = R.by(db, 'classes', e.classId), to = R.must(db, 'classes', d.toClassId, 'lớp đích');
    if (to.id === from.id) fail('Lớp đích trùng lớp hiện tại.');
    const fc = R.by(db, 'courses', from.courseId), tc = R.by(db, 'courses', to.courseId);
    if (fc.level !== tc.level) fail(`Lớp đích khác trình độ (${fc.name} → ${tc.name}). Chỉ chuyển giữa các khóa cùng trình độ.`);
    R.enrollCheck(db, e.studentId, to.id, e.id); // cùng luật với ghi danh: học viên hoạt động, lớp mở, còn chỗ, không trùng khóa/đợt, không trùng lịch
    const pct = R.discountPct(e), newFee = R.transferFee(db, e, to);
    return { e, from, to, fc, tc, pct, newFee, diff: newFee - e.fee };
  },
  cancel(db, d) {
    const e = R.must(db, 'enrollments', d.enrollmentId, 'đăng ký học');
    if (!['Chờ đóng phí', 'Đã xác nhận'].includes(e.status)) fail('Chỉ hủy được đăng ký đang chờ đóng phí hoặc đang học.');
    const c = R.by(db, 'classes', e.classId);
    if (!['Mở đăng ký', 'Đang học'].includes(c.status)) fail('Lớp không còn ở trạng thái cho phép hủy đăng ký.');
    return { e, c, paid: R.paid(db, e.id), studied: R.studied(db, e), refund: R.refundable(db, e) };
  },
  makeup(db, d, r) {
    const e = R.must(db, 'enrollments', d.enrollmentId, 'đăng ký học');
    if (e.status !== 'Đã xác nhận') fail('Chỉ học viên đang học mới được đăng ký học bù.');
    const missed = R.by(db, 'sessions', d.missedSessionId), target = R.by(db, 'sessions', d.targetSessionId);
    if (!missed || !target) fail('Chưa chọn buổi vắng và buổi học bù.');
    if (!db.attendance.find((a) => a.sessionId === missed.id && a.enrollmentId === e.id && a.status === 'Vắng')) fail('Buổi này học viên không ở trạng thái vắng.');
    const mc = R.by(db, 'classes', missed.classId), tc = R.by(db, 'classes', target.classId);
    if (mc.courseId !== tc.courseId) fail('Buổi học bù phải thuộc cùng khóa học.');
    if (mc.id === tc.id) fail('Học bù phải sắp xếp ở lớp khác cùng khóa học.');
    if (tc.status !== 'Đang học') fail('Lớp học bù phải đang học.');
    if (target.held || target.date < U.today()) fail('Buổi học bù phải ở tương lai.');
    const mine = db.requests.filter((x) => x.type === 'makeup' && x.id !== (r && r.id) && ['Chờ duyệt', 'Đã duyệt'].includes(x.status));
    if (mine.some((x) => x.data.missedSessionId === missed.id && x.data.enrollmentId === e.id)) fail('Buổi vắng này đã có yêu cầu học bù.');
    if (mine.filter((x) => x.data.enrollmentId === e.id).length >= CFG.maxMakeup) fail(`Mỗi đăng ký chỉ học bù tối đa ${CFG.maxMakeup} buổi.`);
    const room = R.by(db, 'rooms', target.roomId);
    const seats = room.capacity - R.live(db, tc.id).length - mine.filter((x) => x.data.targetSessionId === target.id).length; // giữ chỗ ngay khi gửi yêu cầu (chờ duyệt cũng tính)
    if (seats <= 0) fail('Buổi học bù đã hết chỗ.');
    const cf = R.studentConflictWith(db, e.studentId, [target], { excludeReq: r && r.id }); // gồm cả các buổi học bù khác đã/đang xin
    if (cf) fail(cf);
    return { e, missed, target, mc, tc };
  },
};

/* Các buổi vắng của một đăng ký mà chưa có yêu cầu học bù (đang chờ/đã duyệt) – chỉ tính yêu cầu của chính đăng ký này */
R.makeupMissed = (db, eid) => {
  const used = db.requests.filter((r) => r.type === 'makeup' && ['Chờ duyệt', 'Đã duyệt'].includes(r.status) && r.data.enrollmentId === eid).map((r) => r.data.missedSessionId);
  return db.attendance.filter((a) => a.enrollmentId === eid && a.status === 'Vắng' && !used.includes(a.sessionId)).map((a) => R.by(db, 'sessions', a.sessionId)).filter(Boolean);
};

R.X = { // thực thi sau khi duyệt
  reserve(db, ctx, r) {
    const { e, total, done } = ctx, credit = R.refundable(db, e); // tiền đã đóng trừ giá trị buổi đã học
    e.status = 'Bảo lưu'; R._dropMakeups(db, e.id, 'Học viên bảo lưu');
    const rv = { id: U.id('rv'), studentId: e.studentId, enrollmentId: e.id, credit, createdAt: U.today(), expires: U.addMonths(U.today(), CFG.reserveMonths), status: 'Đang bảo lưu' };
    db.reservations.push(rv); r.result = `Giữ lại ${U.vnd(credit)} (còn ${total - done}/${total} buổi), hạn đến ${U.dmy(rv.expires)}.`;
  },
  transfer(db, ctx, r) {
    const { e, from, to, tc, diff, pct, newFee } = ctx, paidAll = R.paid(db, e.id), paid = R.refundable(db, e); // chỉ chuyển phần tiền chưa dùng cho các buổi đã học
    e.status = 'Đã chuyển lớp'; e.movedTo = to.id; R._dropMakeups(db, e.id, 'Học viên chuyển lớp');
    const n = { id: U.id('en'), studentId: e.studentId, classId: to.id, fee: newFee, status: 'Chờ đóng phí', createdAt: U.today(), transferredFrom: e.id };
    if (pct > 0) { n.listFee = tc.fee; n.discount = { ...e.discount, amount: tc.fee - newFee, note: 'Giữ nguyên tỷ lệ giảm khi chuyển lớp' }; }
    db.enrollments.push(n); R._credit(db, n, paid, 'Chuyển từ lớp ' + from.code);
    const after = R.due(db, n);
    r.result = `${from.code} → ${to.code}. Chênh lệch ${diff >= 0 ? '+' : '−'}${U.vnd(Math.abs(diff))}${paidAll > paid ? ` (đã trừ ${U.vnd(paidAll - paid)} giá trị buổi đã học)` : ''}; ` + (after > 0 ? `học viên còn phải đóng ${U.vnd(after)}.` : 'không phải đóng thêm' + (paid > newFee ? `, ${U.vnd(paid - newFee)} được cộng vào số dư.` : '.'));
  },
  cancel(db, ctx, r) {
    const { e, c, paid, studied, refund } = ctx;
    e.status = 'Đã hủy'; e.cancelNote = 'Hủy đăng ký theo yêu cầu'; R._dropMakeups(db, e.id, 'Đăng ký đã hủy');
    if (refund > 0) R._balance(db, e.studentId, refund, 'Hoàn từ hủy đăng ký', `Lớp ${c.code}`, 'Duyệt yêu cầu hủy', e.id);
    r.result = `Hủy đăng ký lớp ${c.code}. Đã đóng ${U.vnd(paid)}, trừ giá trị buổi đã học ${U.vnd(studied)}, hoàn ${U.vnd(refund)} vào số dư học viên.`;
  },
  makeup(db, ctx, r) { r.result = `Học bù buổi ${ctx.target.no} lớp ${ctx.tc.code} ngày ${U.dmy(ctx.target.date)}.`; },
};

R.createRequest = (db, u, type, data, reason) => { R.need(u, 'request'); return R.atomic(db, () => {
  if (!R.V[type]) fail('Loại yêu cầu không hợp lệ.');
  R.V[type](db, data, null);
  if (db.requests.some((x) => x.type === type && x.status === 'Chờ duyệt' && x.data.enrollmentId === data.enrollmentId && (type !== 'makeup' || x.data.missedSessionId === data.missedSessionId))) fail('Đã có yêu cầu cùng loại đang chờ duyệt.');
  if (!String(reason || '').trim()) fail('Vui lòng nhập lý do.');
  const e = R.by(db, 'enrollments', data.enrollmentId);
  const r = { id: U.id('rq'), type, status: 'Chờ duyệt', studentId: e.studentId, data, reason: reason.trim(), createdBy: u.name, createdAt: U.today() };
  db.requests.push(r); return r;
}); };
R.approve = (db, u, rid, note) => { R.need(u, 'approve'); return R.atomic(db, () => {
  const r = R.must(db, 'requests', rid, 'yêu cầu');
  if (r.status !== 'Chờ duyệt') fail('Yêu cầu đã được xử lý.');
  const ctx = R.V[r.type](db, r.data, r); R.X[r.type](db, ctx, r);
  Object.assign(r, { status: 'Đã duyệt', decidedBy: u.name, decidedAt: U.today(), note: note || '' }); return r;
}); };
R.reject = (db, u, rid, note) => { R.need(u, 'approve');
  const r = R.must(db, 'requests', rid, 'yêu cầu');
  if (r.status !== 'Chờ duyệt') fail('Yêu cầu đã được xử lý.');
  if (!String(note || '').trim()) fail('Nhập lý do từ chối.');
  Object.assign(r, { status: 'Từ chối', decidedBy: u.name, decidedAt: U.today(), note }); return r; };

R.resume = (db, u, rvId, classId) => { R.need(u, 'enroll'); return R.atomic(db, () => {
  const rv = R.must(db, 'reservations', rvId, 'phiếu bảo lưu');
  if (rv.status !== 'Đang bảo lưu') fail('Phiếu bảo lưu này không còn hiệu lực.');
  if (rv.expires < U.today()) fail('Phiếu bảo lưu đã hết hạn ' + U.dmy(rv.expires) + '.'); // trạng thái Hết hạn do R.syncExpiry ghi nhận, không sửa trong giao dịch bị hủy
  const old = R.by(db, 'enrollments', rv.enrollmentId), oc = R.by(db, 'classes', old.classId), nc = R.must(db, 'classes', classId, 'lớp');
  if (nc.courseId !== oc.courseId) fail('Học lại phải chọn lớp cùng khóa học đã bảo lưu.');
  const n = R._enroll(db, rv.studentId, classId); n.resumedFrom = rv.id;
  R._credit(db, n, rv.credit, 'Học phí bảo lưu');
  rv.status = 'Đã học lại'; rv.resumedTo = n.id; return n;
}); };

/* Trạng thái bảo lưu hiển thị: tính từ hạn; syncExpiry ghi nhận vào dữ liệu (gọi ngoài giao dịch nghiệp vụ, vd khi mở ứng dụng) */
R.rvStatus = (rv) => (rv.status === 'Đang bảo lưu' && rv.expires < U.today() ? 'Hết hạn' : rv.status);
R.syncExpiry = (db) => { let n = 0; for (const rv of db.reservations) { const s = R.rvStatus(rv); if (s !== rv.status) { rv.status = s; n++; } } return n; };

/* Giữ chỗ hết hạn: đăng ký chưa đủ mức xác nhận ở lớp chưa khai giảng quá CFG.holdDays ngày thì tự hủy, tiền đã đóng (nếu có) vào số dư */
R.expireHolds = (db) => {
  let n = 0; const today = U.today();
  for (const e of db.enrollments) {
    if (e.status !== 'Chờ đóng phí') continue;
    const c = R.by(db, 'classes', e.classId); if (!c || c.status !== 'Mở đăng ký') continue;
    if (U.addDays(e.createdAt || today, CFG.holdDays) >= today) continue;
    const paid = R.paid(db, e.id); if (paid > 0) R._balance(db, e.studentId, paid, 'Hoàn từ đăng ký quá hạn giữ chỗ', `Lớp ${c.code}`, 'Hệ thống', e.id);
    e.status = 'Đã hủy'; e.cancelNote = `Quá ${CFG.holdDays} ngày giữ chỗ nhưng chưa đóng đủ ${CFG.minPaidPct * 100}% học phí`; R._dropMakeups(db, e.id, 'Đăng ký đã hủy'); n++;
  }
  return n;
};
R.syncAuto = (db) => { R.migrate(db); return { reservations: R.syncExpiry(db), holds: R.expireHolds(db) }; };

/* ---------- điểm danh ---------- */
/* Danh sách điểm danh của một buổi: (1) người đã có bản ghi điểm danh buổi này – dù sau đó chuyển lớp/bảo lưu;
 * (2) học viên đang học trong lớp và đã ghi danh từ ngày buổi học trở về trước; (3) học viên được duyệt học bù vào buổi này. */
R.attendees = (db, sessionId) => {
  const s = R.must(db, 'sessions', sessionId, 'buổi học'), rows = [], seen = new Set();
  const add = (e, makeup) => { if (e && !seen.has(e.id)) { seen.add(e.id); rows.push({ e, makeup }); } };
  db.attendance.filter((a) => a.sessionId === sessionId && !a.makeupReq).forEach((a) => add(R.by(db, 'enrollments', a.enrollmentId), null));
  R.confirmed(db, s.classId).filter((e) => (e.createdAt || '') <= s.date).forEach((e) => add(e, null));
  db.requests.filter((r) => r.type === 'makeup' && r.status === 'Đã duyệt' && r.data.targetSessionId === sessionId)
    .forEach((r) => add(R.by(db, 'enrollments', r.data.enrollmentId), r));
  return rows;
};
R.markAttendance = (db, u, sessionId, entries, reason) => { R.need(u, 'attend'); return R.atomic(db, () => {
  const s = R.must(db, 'sessions', sessionId, 'buổi học');
  const cls = R.by(db, 'classes', s.classId);
  if (u.role === 'teacher' && s.teacherId !== u.teacherId) fail('Bạn chỉ điểm danh được buổi học do mình phụ trách.');
  if (cls.status === 'Kết thúc') { if (u.role !== 'manager') fail('Lớp đã kết thúc: chỉ Quản lý đào tạo được sửa điểm danh.'); }
  else if (cls.status !== 'Đang học') fail('Lớp chưa được xác nhận mở (hoặc đã hủy) nên chưa thể điểm danh.');
  if (s.date > U.today()) fail('Chưa đến ngày học, chưa thể điểm danh.');
  if (s.held && s.date < U.addDays(U.today(), -CFG.attendanceEditDays)) { // sửa điểm danh quá hạn
    if (u.role === 'teacher') fail(`Đã quá ${CFG.attendanceEditDays} ngày kể từ buổi học, chỉ Quản lý đào tạo được sửa điểm danh.`);
    if (!String(reason || '').trim()) fail('Sửa điểm danh quá hạn cần nhập lý do.');
  }
  const allowed = R.attendees(db, sessionId);
  for (const en of entries) {
    const row = allowed.find((a) => a.e.id === en.enrollmentId); if (!row) fail('Học viên không thuộc buổi học này.');
    if (!['Có mặt', 'Vắng'].includes(en.status)) fail('Trạng thái điểm danh không hợp lệ.');
    const hw = R.parseScore(en.hw, row.e);
    let a = db.attendance.find((x) => x.sessionId === sessionId && x.enrollmentId === en.enrollmentId);
    if (!a) { a = { id: U.id('at'), sessionId, enrollmentId: en.enrollmentId, studentId: row.e.studentId }; db.attendance.push(a); }
    if (a.status && a.status !== en.status && s.confirm) { s.confirm = undefined; s.confirmReset = U.today(); } // điểm danh đổi sau khi đã xác nhận: quản lý phải duyệt lại
    if (a.status && a.status !== en.status) a.history = (a.history || []).concat({ at: U.today(), by: u.name, from: a.status, to: en.status, reason: String(reason || '') });
    if (hw !== undefined) a.hw = hw;   // undefined = không đụng tới điểm cũ; null = xóa điểm
    a.status = en.status; if (row.makeup) { a.makeupReq = row.makeup.id; row.makeup.data.done = en.status === 'Có mặt'; }
  }
  s.held = true; return s;
}); };

/* ---------- điểm BTVN, thống kê ca dạy, bảng điểm ---------- */
R.parseScore = (v) => {
  if (v === undefined) return undefined;
  if (v === null || String(v).trim() === '') return null;
  const n = Number(String(v).trim().replace(',', '.'));
  if (!Number.isFinite(n) || n < 0 || n > CFG.maxScore) fail(`Điểm BTVN phải là số từ 0 đến ${CFG.maxScore}.`);
  return Math.round(n * 100) / 100;
};
/* "Ca" = một buổi dạy. Chỉ tính buổi đã điểm danh (held) là ca đã dạy. */
R.teacherStats = (db, teacherId, today = U.today()) => {
  const okCls = (s) => { const c = R.by(db, 'classes', s.classId); return c && ['Mở đăng ký', 'Đang học', 'Kết thúc'].includes(c.status); };
  const mine = db.sessions.filter((s) => s.teacherId === teacherId && okCls(s));
  const taught = mine.filter((s) => s.held);
  const month = today.slice(0, 7);
  const pending = mine.filter((s) => !s.held && s.date <= today && R.by(db, 'classes', s.classId).status === 'Đang học');
  const upcoming = mine.filter((s) => !s.held && s.date > today || (!s.held && s.date <= today && R.by(db, 'classes', s.classId).status === 'Mở đăng ký'));
  const byMonth = {}; mine.forEach((s) => { const m = s.date.slice(0, 7), r = byMonth[m] || (byMonth[m] = { month: m, taught: 0, scheduled: 0 }); r.scheduled++; if (s.held) r.taught++; });
  const byClass = {}; mine.forEach((s) => { const r = byClass[s.classId] || (byClass[s.classId] = { cls: R.by(db, 'classes', s.classId), taught: 0, total: 0, pending: 0 }); r.total++; if (s.held) r.taught++; else if (pending.includes(s)) r.pending++; });
  const cf = (s) => (s.confirm && s.confirm.status) || '';
  const confirmed = taught.filter((s) => cf(s) === 'Đã xác nhận').length, rejected = taught.filter((s) => cf(s) === 'Từ chối').length;
  Object.values(byMonth).forEach((r) => { r.confirmed = taught.filter((s) => s.date.slice(0, 7) === r.month && cf(s) === 'Đã xác nhận').length; });
  return {
    confirmed, rejected, awaiting: taught.length - confirmed - rejected,
    taught: taught.length, thisMonth: taught.filter((s) => s.date.slice(0, 7) === month).length, total: mine.length,
    remaining: upcoming.length, pending: pending.length, pendingList: pending.slice().sort((a, b) => a.date.localeCompare(b.date)),
    taughtList: taught.slice().sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)),
    byMonth: Object.values(byMonth).sort((a, b) => b.month.localeCompare(a.month)), byClass: Object.values(byClass).sort((a, b) => a.cls.code.localeCompare(b.cls.code)),
  };
};
/* Lớp mà người dùng được xem bảng điểm: giáo viên – lớp mình có dạy; quản lý – mọi lớp đã khai giảng */
R.scoreClasses = (db, u) => db.classes.filter((c) => ['Đang học', 'Kết thúc'].includes(c.status)
  && (u.role !== 'teacher' || db.sessions.some((s) => s.classId === c.id && s.teacherId === u.teacherId))).sort((a, b) => a.code.localeCompare(b.code));
R.scoreSheet = (db, u, classId) => {
  R.need(u, 'attend');
  const c = R.must(db, 'classes', classId, 'lớp');
  if (!R.scoreClasses(db, u).some((x) => x.id === c.id)) fail('Bạn không có quyền xem bảng điểm của lớp này.');
  const ss = R.sessions(db, classId).slice().sort((a, b) => a.no - b.no), heldCount = ss.filter((s) => s.held).length;
  const rows = db.enrollments.filter((e) => e.classId === classId && R.LIVE.includes(e.status)).map((e) => {
    const st = R.by(db, 'students', e.studentId);
    const cells = ss.map((s) => { const a = db.attendance.find((x) => x.sessionId === s.id && x.enrollmentId === e.id); return { s, status: a ? a.status || '' : '', hw: a && a.hw != null ? a.hw : null }; });
    const present = cells.filter((x) => x.status === 'Có mặt').length, absent = cells.filter((x) => x.status === 'Vắng').length, sc = cells.filter((x) => x.hw !== null).map((x) => x.hw);
    return { e, st, cells, present, absent, graded: sc.length, avg: sc.length ? Math.round((sc.reduce((p, q) => p + q, 0) / sc.length) * 100) / 100 : null, rate: heldCount ? Math.round((present / heldCount) * 100) : null };
  }).sort((a, b) => a.st.name.localeCompare(b.st.name, 'vi'));
  const avs = rows.filter((r) => r.avg !== null).map((r) => r.avg), rts = rows.filter((r) => r.rate !== null).map((r) => r.rate);
  return { cls: c, sessions: ss, heldCount, rows, classAvg: avs.length ? Math.round((avs.reduce((p, q) => p + q, 0) / avs.length) * 100) / 100 : null, classRate: rts.length ? Math.round(rts.reduce((p, q) => p + q, 0) / rts.length) : null };
};

/* Dời lịch hàng loạt (nghỉ lễ/Tết): các buổi CHƯA DIỄN RA nằm trong khoảng [from, to] được dời sang các ngày học kế tiếp
 * (theo đúng thứ trong tuần của lớp, sau buổi cuối cùng, tránh khoảng nghỉ, tránh trùng phòng/giáo viên/học viên). Số buổi của lớp giữ nguyên, lớp kết thúc muộn hơn. */
R.BULK_MAX_DAYS = 60;
R._bulkShift = (db, o) => {
  const { from, to } = o, branchId = o.branchId || '', classId = o.classId || '';
  if (!validIso(from) || !validIso(to)) fail('Khoảng ngày nghỉ không hợp lệ.');
  if (to < from) fail('Ngày kết thúc nghỉ phải sau hoặc cùng ngày bắt đầu.');
  if (from < U.today()) fail('Chỉ dời được các buổi từ hôm nay trở đi (ngày bắt đầu nghỉ không được ở quá khứ).');
  if (Math.round((U.parse(to) - U.parse(from)) / 864e5) + 1 > R.BULK_MAX_DAYS) fail(`Khoảng nghỉ tối đa ${R.BULK_MAX_DAYS} ngày.`);
  if (!String(o.reason || '').trim()) fail('Nhập lý do dời lịch (ví dụ: Nghỉ Tết Nguyên đán).');
  if (branchId) R.must(db, 'branches', branchId, 'chi nhánh'); if (classId) R.must(db, 'classes', classId, 'lớp');
  const out = [], classes = db.classes.filter((c) => ['Mở đăng ký', 'Đang học'].includes(c.status) && (!branchId || c.branchId === branchId) && (!classId || c.id === classId));
  for (const c of classes) {
    const all = R.sessions(db, c.id), inRange = (x) => x.date >= from && x.date <= to, moving = all.filter((x) => !x.held && inRange(x)).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    if (!moving.length) continue;
    if (!c.weekdays || !c.weekdays.length) fail(`Lớp ${c.code} chưa có lịch theo thứ trong tuần nên không thể dời tự động.`);
    const stay = all.filter((x) => !moving.includes(x)); let cursor = U.addDays(stay.map((x) => x.date).sort().pop() || from, 1);
    for (const sess of moving) {
      let placed = '', tries = 0;
      for (let d = cursor; tries < 200; d = U.addDays(d, 1), tries++) {
        if (inRange({ date: d }) || !c.weekdays.includes(U.dow(d))) continue;
        const t = { date: d, start: sess.start, end: sess.end };
        if (R.sessions(db, c.id).some((x) => x.id !== sess.id && overlap(x, t))) continue;
        if (R.resourceConflicts(db, [t], sess.roomId, sess.teacherId, null, sess.id).length) continue;
        if (R.live(db, c.id).some((e) => R.studentConflictWith(db, e.studentId, [t], { excludeClass: c.id }))) continue;
        if (db.requests.some((r) => r.type === 'makeup' && r.data.targetSessionId === sess.id && ['Chờ duyệt', 'Đã duyệt'].includes(r.status) && R.studentConflictWith(db, r.studentId, [t], { excludeReq: r.id }))) continue;
        placed = d; break;
      }
      if (!placed) fail(`Không tìm được ngày học bù phù hợp cho buổi ${sess.no} của lớp ${c.code} trong 200 ngày tới (trùng phòng/giáo viên/học viên).`);
      out.push({ sessionId: sess.id, classId: c.id, code: c.code, no: sess.no, from: sess.date, to: placed });
      sess.history = (sess.history || []).concat({ at: U.today(), by: o.by || 'Hệ thống', reason: 'Dời lịch hàng loạt: ' + String(o.reason).trim(), from: { date: sess.date, start: sess.start, end: sess.end, roomId: sess.roomId, teacherId: sess.teacherId } });
      sess.date = placed; cursor = U.addDays(placed, 1);
    }
    R.sessions(db, c.id).slice().sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)).forEach((x, i) => { x.no = i + 1; });
    const dates = R.sessions(db, c.id).map((x) => x.date).sort(); c.startDate = dates[0]; c.endDate = dates[dates.length - 1];
  }
  return out;
};
/* Xem trước (không ghi dữ liệu) */
R.bulkShiftPlan = (db, u, o) => { R.need(u, 'klass'); const work = JSON.parse(JSON.stringify(db)); const plan = R._bulkShift(work, { ...o, by: u.name }); return { plan, classes: new Set(plan.map((x) => x.classId)).size }; };
R.bulkShift = (db, u, o) => { R.need(u, 'klass'); return R.atomic(db, () => {
  const plan = R._bulkShift(db, { ...o, by: u.name }), n = new Set(plan.map((x) => x.classId)).size;
  if (!plan.length) fail('Không có buổi học nào (chưa diễn ra) trong khoảng ngày này để dời.');
  return `Đã dời ${plan.length} buổi của ${n} lớp (${U.dmy(o.from)} – ${U.dmy(o.to)}): ${String(o.reason).trim()}`;
}); };

/* ---------- giảm học phí / học bổng và chia đợt đóng tiền ---------- */
/* e.fee là số tiền học viên phải đóng (đã trừ giảm giá). e.listFee = giá niêm yết, e.discount = { kind, value, amount, reason, by, at }. */
R.discountPct = (e) => (e.discount && e.listFee ? e.discount.amount / e.listFee : 0);
R.transferFee = (db, e, toClass) => Math.round(R.by(db, 'courses', toClass.courseId).fee * (1 - R.discountPct(e)));
R.setDiscount = (db, u, eid, { kind, value, reason }) => { R.need(u, 'discount'); return R.atomic(db, () => {
  const e = R.must(db, 'enrollments', eid, 'đăng ký học');
  if (!R.COLLECTIBLE.includes(e.status)) fail('Chỉ áp dụng giảm học phí cho đăng ký đang học, chờ đóng phí hoặc đã hoàn thành.');
  const list = e.listFee || e.fee, v = Number(value), paid = R.paid(db, e.id);
  if (!['pct', 'amt'].includes(kind)) fail('Chọn hình thức giảm: theo phần trăm hoặc theo số tiền.');
  if (!Number.isFinite(v) || v < 0) fail('Mức giảm phải là số không âm.');
  if (kind === 'pct' && v > 100) fail('Giảm theo phần trăm tối đa 100%.');
  if (kind === 'pct' && !Number.isInteger(v)) fail('Phần trăm giảm phải là số nguyên.');
  const amount = kind === 'pct' ? Math.round(list * v / 100) : Math.round(v);
  if (amount > list) fail(`Số tiền giảm không được vượt học phí niêm yết (${U.vnd(list)}).`);
  const c = R.by(db, 'classes', e.classId), hadPlan = !!(e.plan && e.plan.length);
  if (amount === 0) { // bỏ giảm giá, trả về giá niêm yết
    if (!e.discount) fail('Đăng ký này chưa có giảm học phí.');
    e.fee = list; delete e.listFee; delete e.discount;
    if (hadPlan) delete e.plan;
    if (e.status === 'Đã xác nhận' && c && c.status === 'Mở đăng ký' && paid < e.fee * CFG.minPaidPct) e.status = 'Chờ đóng phí';
    return `Đã bỏ giảm học phí, học phí về ${U.vnd(list)}${hadPlan ? ' (kế hoạch chia đợt đã bị xóa, hãy lập lại)' : ''}`;
  }
  if (!String(reason || '').trim() || String(reason).trim().length < 3) fail('Nhập lý do giảm học phí (học bổng, anh em ruột, khuyến mãi…).');
  const fee = list - amount;
  if (paid > fee) fail(`Học viên đã đóng ${U.vnd(paid)}, nhiều hơn học phí sau giảm (${U.vnd(fee)}). Hãy hủy phiếu thu hoặc hoàn tiền trước.`);
  e.listFee = list; e.fee = fee; e.discount = { kind, value: v, amount, reason: String(reason).trim(), by: u.name, at: U.today() };
  if (hadPlan) delete e.plan;
  R.refresh(db, e);
  return `Đã giảm ${U.vnd(amount)} cho ${R.by(db, 'students', e.studentId).name} – học phí còn ${U.vnd(fee)}${hadPlan ? ' (kế hoạch chia đợt đã bị xóa, hãy lập lại)' : ''}`;
}); };
/* Kế hoạch chia đợt: e.plan = [{ due: 'yyyy-mm-dd', amount }]; tổng các đợt phải đúng bằng học phí. Đợt nào đã đóng đủ tính theo tổng tiền đã đóng, lần lượt từ đợt đầu. */
R.PLAN_MAX = 12;
R.setPlan = (db, u, eid, items) => { R.need(u, 'pay'); return R.atomic(db, () => {
  const e = R.must(db, 'enrollments', eid, 'đăng ký học');
  if (!R.COLLECTIBLE.includes(e.status)) fail('Chỉ lập kế hoạch đóng tiền cho đăng ký đang học, chờ đóng phí hoặc đã hoàn thành.');
  if (!Array.isArray(items) || !items.length) { if (!e.plan) fail('Đăng ký này chưa có kế hoạch chia đợt.'); delete e.plan; return 'Đã xóa kế hoạch chia đợt'; }
  if (items.length > R.PLAN_MAX) fail(`Tối đa ${R.PLAN_MAX} đợt.`);
  const plan = items.map((x, i) => ({ due: String(x.due || ''), amount: Math.round(Number(x.amount)) }));
  plan.forEach((x, i) => { if (!validIso(x.due)) fail(`Đợt ${i + 1}: ngày hạn không hợp lệ.`); if (!Number.isFinite(x.amount) || x.amount <= 0) fail(`Đợt ${i + 1}: số tiền phải lớn hơn 0.`); if (i && x.due < plan[i - 1].due) fail(`Đợt ${i + 1}: hạn phải sau hoặc cùng ngày với đợt trước.`); });
  const sum = plan.reduce((t, x) => t + x.amount, 0);
  if (sum !== e.fee) fail(`Tổng các đợt (${U.vnd(sum)}) phải bằng học phí (${U.vnd(e.fee)}), đang ${sum > e.fee ? 'thừa' : 'thiếu'} ${U.vnd(Math.abs(sum - e.fee))}.`);
  e.plan = plan; return `Đã lập kế hoạch ${plan.length} đợt cho ${R.by(db, 'students', e.studentId).name}`;
}); };
R.planStatus = (db, e, today = U.today()) => {
  if (!e.plan || !e.plan.length) return [];
  const paid = R.paid(db, e.id); let cum = 0;
  return e.plan.map((x, i) => { cum += x.amount; const short = Math.max(0, Math.min(x.amount, cum - paid)), state = short === 0 ? 'Đã đóng' : x.due < today ? 'Quá hạn' : x.due <= U.addDays(today, 3) ? 'Sắp đến hạn' : 'Chưa đến hạn'; return { no: i + 1, ...x, cum, short, state }; });
};
/* Danh sách đợt cần nhắc (quá hạn hoặc đến hạn trong 3 ngày) */
R.installmentAlerts = (db, today = U.today()) => {
  const out = [];
  for (const e of db.enrollments) { if (!R.COLLECTIBLE.includes(e.status)) continue; for (const x of R.planStatus(db, e, today)) if (x.state === 'Quá hạn' || x.state === 'Sắp đến hạn') out.push({ e, ...x }); }
  return out.sort((a, b) => a.due.localeCompare(b.due));
};

/* ---------- nhận xét giáo viên, phiếu kết quả, giấy chứng nhận ---------- */
R.REMARK_MAX = 600;
R.saveRemark = (db, u, eid, text) => { R.need(u, 'attend'); return R.atomic(db, () => {
  const e = R.must(db, 'enrollments', eid, 'đăng ký học');
  if (!R.LIVE.includes(e.status)) fail('Chỉ nhận xét học viên đang theo học hoặc đã hoàn thành.');
  if (!R.scoreClasses(db, u).some((c) => c.id === e.classId)) fail('Bạn chỉ nhận xét được học viên thuộc lớp mình phụ trách.');
  const t = String(text || '').trim();
  if (t.length > R.REMARK_MAX) fail(`Nhận xét tối đa ${R.REMARK_MAX} ký tự (đang ${t.length}).`);
  if (!t) { delete e.remark; return 'Đã xóa nhận xét'; }
  e.remark = { text: t, by: u.name, at: U.today() }; return `Đã lưu nhận xét cho ${R.by(db, 'students', e.studentId).name}`;
}); };
/* Điều kiện cấp giấy chứng nhận: lớp đã kết thúc, học viên Hoàn thành, chuyên cần đủ ngưỡng. */
R.certCheck = (db, e, row) => {
  const c = R.by(db, 'classes', e.classId);
  if (!c || c.status !== 'Kết thúc') return { ok: false, why: 'Lớp chưa kết thúc' };
  if (e.status !== 'Hoàn thành') return { ok: false, why: 'Học viên chưa ở trạng thái Hoàn thành' };
  if (!row || row.rate === null) return { ok: false, why: 'Chưa có dữ liệu điểm danh' };
  if (row.rate < CFG.certMinAttendance) return { ok: false, why: `Chuyên cần ${row.rate}% (cần ≥ ${CFG.certMinAttendance}%)` };
  return { ok: true, why: '' };
};
/* Dữ liệu in phiếu kết quả của một đăng ký (giáo viên lớp đó hoặc quản lý). */
R.resultSlip = (db, u, eid) => {
  R.need(u, 'attend'); const e = R.must(db, 'enrollments', eid, 'đăng ký học'), sh = R.scoreSheet(db, u, e.classId), row = sh.rows.find((r) => r.e.id === eid);
  if (!row) fail('Học viên không thuộc danh sách lớp này.');
  const c = sh.cls, co = R.by(db, 'courses', c.courseId) || {}, tch = R.by(db, 'teachers', c.teacherId) || {}, br = R.by(db, 'branches', c.branchId) || {}, tm = R.by(db, 'terms', c.termId) || {};
  return { student: row.st, cls: c, course: co, teacher: tch, branch: br, term: tm, sessions: sh.sessions, row, heldCount: sh.heldCount, classAvg: sh.classAvg, classRate: sh.classRate, remark: e.remark || null, cert: R.certCheck(db, e, row) };
};
R.certificate = (db, u, eid) => {
  R.need(u, 'klass'); const d = R.resultSlip(db, u, eid), e = R.by(db, 'enrollments', eid);
  if (!d.cert.ok) fail('Chưa đủ điều kiện cấp giấy chứng nhận: ' + d.cert.why + '.');
  return { ...d, issuedAt: U.today(), no: `CN-${d.cls.code}-${d.student.code}`, enrollment: e };
};

/* ---------- việc cần làm hôm nay (theo vai trò) ---------- */
/* Số buổi vắng liên tiếp gần nhất của một đăng ký (chỉ tính các buổi đã điểm danh). */
R.absentStreak = (db, e) => {
  const held = R.sessions(db, e.classId).filter((s) => s.held).reverse(); let n = 0;
  for (const s of held) { const a = db.attendance.find((x) => x.sessionId === s.id && x.enrollmentId === e.id && !x.makeupReq); if (!a || !a.status) continue; if (a.status === 'Vắng') n++; else break; }
  return n;
};
R.todo = (db, u, today = U.today()) => {
  if (!u) return [];
  const out = [], add = (it) => { if (it.count > 0) out.push({ items: [], ...it }); };
  const role = u.role, mgr = role === 'manager', clsOf = (id) => R.by(db, 'classes', id) || {}, stOf = (id) => (R.by(db, 'students', id) || {}).name || '';
  const mineSession = (s) => role !== 'teacher' || s.teacherId === u.teacherId, running = (s) => clsOf(s.classId).status === 'Đang học';
  const lines = (arr, n = 5) => arr.slice(0, n);
  // --- giáo viên / quản lý: điểm danh & chấm công ---
  if (R.can(u, 'attend')) {
    const miss = db.sessions.filter((s) => !s.held && s.date <= today && running(s) && mineSession(s)).sort((a, b) => a.date.localeCompare(b.date));
    add({ key: 'att', tone: miss.some((s) => s.date < today) ? 'rose' : 'amber', icon: 'clipboard-check', count: miss.length, title: role === 'teacher' ? 'Buổi dạy chưa điểm danh' : 'Buổi học đã đến ngày nhưng chưa điểm danh',
      sub: 'Chưa điểm danh thì buổi học chưa được tính là ca đã dạy.', href: `#/app/attendance/${miss[0] ? miss[0].id : ''}`, items: lines(miss).map((s) => ({ text: `${U.dmy(s.date)} · ${clsOf(s.classId).code} · buổi ${s.no}`, href: `#/app/attendance/${s.id}` })) });
    if (role === 'teacher') {
      const st = R.teacherStats(db, u.teacherId, today);
      add({ key: 'rej', tone: 'rose', icon: 'circle-exclamation', count: st.rejected, title: 'Ca dạy bị quản lý từ chối', sub: 'Xem lý do và sửa điểm danh nếu có nhầm lẫn.', href: '#/app/timetable' });
    }
  }
  if (mgr) {
    const aw = db.sessions.filter((s) => s.held && !s.confirm && ['Đang học', 'Kết thúc'].includes(clsOf(s.classId).status));
    add({ key: 'conf', tone: 'amber', icon: 'calendar-check', count: aw.length, title: 'Ca dạy chờ xác nhận chấm công', sub: 'Giáo viên đã điểm danh, chờ bạn công nhận ca.', href: '#/app/timekeeping' });
    add({ key: 'req', tone: 'amber', icon: 'envelope-open-text', count: db.requests.filter((r) => r.status === 'Chờ duyệt').length, title: 'Yêu cầu chờ duyệt', sub: 'Bảo lưu, chuyển lớp, học bù…', href: '#/app/requests' });
  }
  // --- lớp sắp khai giảng ---
  if (mgr || role === 'enroll') {
    const opening = db.classes.filter((c) => c.status === 'Mở đăng ký' && c.startDate), low = [], ready = [];
    for (const c of opening) {
      const n = R.confirmed(db, c.id).length, days = Math.round((U.parse(c.startDate) - U.parse(today)) / 864e5);
      if (n < CFG.minStudents && days <= 14) low.push({ c, n, days }); else if (n >= CFG.minStudents && mgr) ready.push(c);
    }
    add({ key: 'low', tone: low.some((x) => x.days <= 7) ? 'rose' : 'amber', icon: 'users', count: low.length, title: 'Lớp sắp khai giảng nhưng chưa đủ sĩ số', sub: `Cần tối thiểu ${CFG.minStudents} học viên đã xác nhận.`, href: `#/app/classes/${low[0] ? low[0].c.id : ''}`,
      items: lines(low.sort((a, b) => a.days - b.days)).map((x) => ({ text: `${x.c.code}: ${x.n}/${CFG.minStudents} HV · ${x.days < 0 ? `quá ${-x.days} ngày` : x.days === 0 ? 'khai giảng hôm nay' : `còn ${x.days} ngày`}`, href: `#/app/classes/${x.c.id}` })) });
    add({ key: 'ready', tone: 'sky', icon: 'circle-check', count: ready.length, title: 'Lớp đủ sĩ số, có thể xác nhận mở lớp', sub: 'Vào chi tiết lớp để bấm “Xác nhận mở lớp”.', href: `#/app/classes/${ready[0] ? ready[0].id : ''}`, items: lines(ready).map((c) => ({ text: c.code, href: `#/app/classes/${c.id}` })) });
    const holds = db.enrollments.filter((e) => e.status === 'Chờ đóng phí' && clsOf(e.classId).status === 'Mở đăng ký' && U.addDays(e.createdAt || today, CFG.holdDays) <= U.addDays(today, 2)).sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
    add({ key: 'hold', tone: 'amber', icon: 'hourglass-half', count: holds.length, title: 'Giữ chỗ sắp hết hạn', sub: `Quá ${CFG.holdDays} ngày chưa đóng đủ ${CFG.minPaidPct * 100}% thì đăng ký tự hủy.`, href: '#/app/enrollments',
      items: lines(holds).map((e) => ({ text: `${stOf(e.studentId)} · ${clsOf(e.classId).code} · hạn ${U.dmy(U.addDays(e.createdAt || today, CFG.holdDays))}`, href: '#/app/enrollments' })) });
    const rvs = db.reservations.filter((r) => r.status === 'Đang bảo lưu' && r.expires >= today && r.expires <= U.addDays(today, 14)).sort((a, b) => a.expires.localeCompare(b.expires));
    add({ key: 'rv', tone: 'sky', icon: 'bell', count: rvs.length, title: 'Phiếu bảo lưu sắp hết hạn (≤ 14 ngày)', sub: 'Liên hệ học viên để xếp lớp trước khi quá hạn.', href: '#/app/enrollments', items: lines(rvs).map((r) => ({ text: `${stOf(r.studentId)} · hạn ${U.dmy(r.expires)}`, href: '#/app/enrollments' })) });
  }
  if (R.can(u, 'lead')) {
    const ld = (db.leads || []).filter((l) => l.status === 'Mới');
    add({ key: 'lead', tone: 'sky', icon: 'comments', count: ld.length, title: 'Khách hỏi tư vấn chưa liên hệ', sub: 'Gọi lại sớm để không mất khách.', href: '#/app/leads', items: lines(ld).map((l) => ({ text: `${l.name} · ${l.phone}`, href: '#/app/leads' })) });
  }
  // --- học phí ---
  if (R.can(u, 'pay') || role === 'enroll') {
    const debts = db.enrollments.filter((e) => R.COLLECTIBLE.includes(e.status) && R.due(db, e) > 0 && ['Đang học', 'Kết thúc'].includes(clsOf(e.classId).status)).sort((a, b) => R.due(db, b) - R.due(db, a));
    const ins = R.installmentAlerts(db, today), late = ins.filter((x) => x.state === 'Quá hạn');
    add({ key: 'inst', tone: late.length ? 'rose' : 'amber', icon: 'calendar-days', count: ins.length, title: late.length ? `Đợt đóng tiền quá hạn / sắp đến hạn (${late.length} quá hạn)` : 'Đợt đóng tiền sắp đến hạn (≤ 3 ngày)', sub: 'Theo kế hoạch chia đợt đã lập cho học viên.', href: '#/app/payments',
      items: lines(ins).map((x) => ({ text: `${stOf(x.e.studentId)} · ${clsOf(x.e.classId).code} · đợt ${x.no} hạn ${U.dmy(x.due)} · còn ${U.vnd(x.short)}`, href: '#/app/payments' })) });
    add({ key: 'debt', tone: debts.some((e) => clsOf(e.classId).status === 'Kết thúc' || e.status === 'Hoàn thành') ? 'rose' : 'amber', icon: 'sack-dollar', count: debts.length, title: `Học viên còn nợ học phí (${U.vnd(debts.reduce((t, e) => t + R.due(db, e), 0))})`, sub: 'Lớp đang học hoặc đã kết thúc mà chưa đóng đủ.', href: '#/app/payments',
      items: lines(debts).map((e) => ({ text: `${stOf(e.studentId)} · ${clsOf(e.classId).code} · còn ${U.vnd(R.due(db, e))}`, href: '#/app/payments' })) });
  }
  // --- học viên nghỉ liên tiếp ---
  if (mgr || role === 'enroll' || role === 'teacher') {
    const ab = [];
    for (const e of db.enrollments) {
      if (e.status !== 'Đã xác nhận') continue; const c = clsOf(e.classId); if (c.status !== 'Đang học') continue;
      if (role === 'teacher' && !db.sessions.some((s) => s.classId === c.id && s.teacherId === u.teacherId)) continue;
      const n = R.absentStreak(db, e); if (n >= CFG.absentAlert) ab.push({ e, n, c });
    }
    ab.sort((a, b) => b.n - a.n);
    add({ key: 'abs', tone: 'amber', icon: 'triangle-exclamation', count: ab.length, title: `Học viên vắng liên tiếp từ ${CFG.absentAlert} buổi`, sub: 'Nên liên hệ phụ huynh/học viên để biết lý do.', href: '#/app/students', items: lines(ab).map((x) => ({ text: `${stOf(x.e.studentId)} · ${x.c.code} · vắng ${x.n} buổi liên tiếp`, href: '#/app/students' })) });
  }
  const rank = { rose: 0, amber: 1, sky: 2, slate: 3 };
  return out.sort((a, b) => rank[a.tone] - rank[b.tone]);
};

/* ---------- nhập học viên hàng loạt từ Excel / CSV ---------- */
const stripVN = (x) => String(x ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const IMPORT_COLS = { code: ['ma', 'ma hoc vien', 'ma hv', 'code'], name: ['ho ten', 'ho va ten', 'ten', 'hoc vien', 'name', 'full name'], dob: ['ngay sinh', 'sinh nhat', 'dob', 'birthday'],
  phone: ['dien thoai', 'so dien thoai', 'sdt', 'phone', 'tel', 'so dt'], email: ['email', 'mail', 'e mail'], level: ['trinh do', 'cap do', 'level'], status: ['trang thai', 'status'] };
R.IMPORT_HEADERS = ['Mã', 'Họ tên', 'Ngày sinh', 'Điện thoại', 'Email', 'Trình độ', 'Trạng thái'];
R.IMPORT_MAX = 1000;
R._cellText = (v) => (v === null || v === undefined ? '' : typeof v === 'number' ? String(v) : String(v).trim());
R._importDob = (v) => {
  if (v === null || v === undefined || v === '') return '';
  if (typeof v === 'number') return v > 20000 && v < 80000 ? excelDate(v) : String(v);
  const t = String(v).trim(), m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/.exec(t);
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : t;
};
/* Kiểm tra từng dòng trên bản sao dữ liệu (không đụng dữ liệu thật). rows[0] là dòng tiêu đề. */
R.studentImportPlan = (db, rows) => {
  if (!Array.isArray(rows) || rows.length < 2) fail('Tệp không có dòng dữ liệu nào (cần dòng tiêu đề và ít nhất một học viên).');
  const head = (rows[0] || []).map(stripVN), col = {};
  for (const [k, names] of Object.entries(IMPORT_COLS)) { const i = head.findIndex((h) => names.includes(h)); if (i >= 0) col[k] = i; }
  if (col.name === undefined) fail('Không tìm thấy cột "Họ tên" ở dòng đầu tiên. Hãy dùng đúng file mẫu.');
  if (col.phone === undefined) fail('Không tìm thấy cột "Điện thoại" ở dòng đầu tiên. Hãy dùng đúng file mẫu.');
  const data = rows.slice(1).map((r, i) => ({ r, line: i + 2 })).filter(({ r }) => (r || []).some((c) => R._cellText(c) !== ''));
  if (!data.length) fail('Tệp không có dòng dữ liệu nào.');
  if (data.length > R.IMPORT_MAX) fail(`Mỗi lần chỉ nhập tối đa ${R.IMPORT_MAX} học viên (tệp có ${data.length}).`);
  const work = JSON.parse(JSON.stringify(db)), seenPhone = new Map(), nextCode = () => {
    const n = work.students.reduce((m, x) => { const g = /^HV(\d+)$/i.exec(x.code || ''); return g ? Math.max(m, +g[1]) : m; }, work.students.length);
    return 'HV' + String(n + 1).padStart(4, '0');
  };
  const digits = (p) => String(p || '').replace(/\D/g, '');
  work.students.forEach((x) => { const d = digits(x.phone); if (d && !seenPhone.has(d)) seenPhone.set(d, x); });
  return data.map(({ r, line }) => {
    const g = (k) => (col[k] === undefined ? '' : r[col[k]]);
    let phone = R._cellText(g('phone')); if (/^[1-9]\d{8}$/.test(phone)) phone = '0' + phone; // Excel làm mất số 0 đầu (số 9 chữ số)
    const raw = { code: R._cellText(g('code')), name: R._cellText(g('name')), dob: R._importDob(g('dob')), phone, email: R._cellText(g('email')),
      level: (R._cellText(g('level')) || 'A1').toUpperCase(), status: R._cellText(g('status')) || 'Hoạt động' };
    const item = { line, raw, state: 'ok', msg: '' };
    try {
      if (!raw.code) raw.code = nextCode();
      R.saveMaster(work, { role: 'manager' }, 'students', null, raw);   // dùng đúng luật kiểm tra như khi nhập tay
      const d = digits(raw.phone), same = seenPhone.get(d);
      if (same) { item.state = 'warn'; item.msg = `Trùng điện thoại với ${same.name} (${same.code}) – có thể là anh/chị em, vẫn sẽ được nhập.`; }
      else seenPhone.set(d, work.students[work.students.length - 1]);
    } catch (e) { item.state = 'error'; item.msg = e.message; }
    return item;
  });
};
R.importStudents = (db, u, rows) => { R.need(u, 'student'); return R.atomic(db, () => {
  const plan = R.studentImportPlan(db, rows), good = plan.filter((p) => p.state !== 'error');
  if (!good.length) fail('Không có dòng nào hợp lệ để nhập. Hãy sửa các lỗi trong tệp rồi thử lại.');
  for (const p of good) R.saveMaster(db, u, 'students', null, p.raw);
  const bad = plan.length - good.length; return `Đã nhập ${good.length} học viên${bad ? `, bỏ qua ${bad} dòng lỗi` : ''}`;
}); };

/* ---------- chấm công giáo viên: Quản lý đào tạo xác nhận từng ca dạy ---------- */
R.confirmSessions = (db, u, ids, status, note) => { R.need(u, 'approve'); return R.atomic(db, () => {
  if (!Array.isArray(ids) || !ids.length) fail('Chưa chọn ca nào.');
  if (!['Đã xác nhận', 'Từ chối'].includes(status)) fail('Trạng thái xác nhận không hợp lệ.');
  if (status === 'Từ chối' && !String(note || '').trim()) fail('Nhập lý do khi từ chối ca dạy.');
  for (const id of ids) {
    const s = R.must(db, 'sessions', id, 'buổi học'), c = R.by(db, 'classes', s.classId);
    if (!s.held) fail(`Buổi ${s.no} lớp ${c.code} chưa được điểm danh nên chưa thể xác nhận.`);
    s.confirm = { status, by: u.name, at: U.today(), note: String(note || '').trim() };
  }
  return status === 'Đã xác nhận' ? `Đã xác nhận ${ids.length} ca dạy` : `Đã từ chối ${ids.length} ca dạy`;
}); };
/* Bảng chấm công theo tháng: mỗi giáo viên bao nhiêu ca đã dạy / đã xác nhận / chờ / bị từ chối / chưa điểm danh */
R.timekeeping = (db, { month, teacherId } = {}, today = U.today()) => {
  const m = month || today.slice(0, 7);
  const rows = db.teachers.filter((t) => !teacherId || t.id === teacherId).map((t) => {
    const all = db.sessions.filter((s) => s.teacherId === t.id && s.date.slice(0, 7) === m && ['Đang học', 'Kết thúc'].includes((R.by(db, 'classes', s.classId) || {}).status))
      .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    const st = (s) => (s.confirm && s.confirm.status) || '';
    const taught = all.filter((s) => s.held), confirmed = taught.filter((s) => st(s) === 'Đã xác nhận'), rejected = taught.filter((s) => st(s) === 'Từ chối');
    return { teacher: t, list: all, scheduled: all.length, taught: taught.length, confirmed: confirmed.length, rejected: rejected.length,
      awaiting: taught.length - confirmed.length - rejected.length, missing: all.filter((s) => !s.held && s.date <= today).length };
  }).filter((r) => r.scheduled > 0 || teacherId);
  return { month: m, rows };
};

/* ---------- danh mục: học viên, giáo viên, chi nhánh, phòng, khóa học, đợt ---------- */
/* f = [khóa, nhãn, kiểu]; kiểu: 's' bắt buộc, 'o' tùy chọn, 'c' mã tự sinh nếu trống, 'p' điện thoại, 'x' email bắt buộc, 'm' email tùy chọn,
 * 'd' ngày, mảng = liệt kê, {ref} = tham chiếu bảng khác, {n} = số */
R.MASTER = {
  students: { perm: 'student', pre: 'hv', init: { balance: 0, status: 'Hoạt động', level: 'A1' }, f: [['code', 'Mã học viên', 'c'], ['name', 'Họ và tên', 's'], ['dob', 'Ngày sinh', 'd'], ['phone', 'Điện thoại', 'p'], ['email', 'Email', 'm'], ['level', 'Trình độ', ['A1', 'A2', 'B1', 'B2', 'C1']], ['status', 'Trạng thái', ['Hoạt động', 'Ngừng']], ['parentName', 'Tên phụ huynh', 'o'], ['parentPhone', 'Điện thoại phụ huynh', 'o']] },
  teachers: { perm: 'master', pre: 'gv', init: { status: 'Đang dạy' }, f: [['code', 'Mã giáo viên', 'c'], ['name', 'Họ và tên', 's'], ['phone', 'Điện thoại', 'p'], ['email', 'Email', 'x'], ['specialty', 'Chuyên môn', 's'], ['status', 'Trạng thái', ['Đang dạy', 'Nghỉ']], ['photo', 'Ảnh', 'o'], ['degree', 'Bằng cấp', 'o'], ['ielts', 'Điểm IELTS', 'o'], ['bio', 'Giới thiệu ngắn', 'o']] },
  branches: { perm: 'master', pre: 'br', f: [['code', 'Mã chi nhánh', 's'], ['name', 'Tên chi nhánh', 's'], ['address', 'Địa chỉ', 's'], ['phone', 'Điện thoại', 'p']] },
  rooms: { perm: 'master', pre: 'rm', f: [['branchId', 'Chi nhánh', { ref: 'branches' }], ['name', 'Tên phòng', 's'], ['capacity', 'Sức chứa', { n: { int: 1, min: CFG.maxStudents } }]] },
  courses: { perm: 'master', pre: 'co', f: [['code', 'Mã khóa', 's'], ['name', 'Tên khóa học', 's'], ['level', 'Cấp độ', { n: { int: 1, min: 0 } }], ['fee', 'Học phí', { n: { int: 1, min: 1 } }], ['sessions', 'Số buổi', { n: { int: 1, min: 1, max: 200 } }], ['desc', 'Mô tả', 'o']] },
  terms: { perm: 'master', pre: 'tm', f: [['code', 'Mã đợt', 's'], ['name', 'Tên đợt', 's'], ['start', 'Ngày bắt đầu', 'd'], ['end', 'Ngày kết thúc', 'd']] },
};
R.saveMaster = (db, u, col, id, raw) => {
  const M = R.MASTER[col]; if (!M) fail('Danh mục không hợp lệ.');
  R.need(u, M.perm);
  return R.atomic(db, () => {
    const old = id ? R.must(db, col, id, 'mục cần sửa') : null, o = {};
    for (const [k, label, type] of M.f) {
      let v = raw[k]; v = v == null ? '' : typeof v === 'string' ? v.trim() : v;
      if (type === 'o' || type === 'c' || type === 'm') { if (v && type === 'm' && !/^\S+@\S+\.\S+$/.test(v)) fail(`${label} không hợp lệ.`); o[k] = v; continue; }
      if (v === '') fail(`Vui lòng nhập ${label.toLowerCase()}.`);
      if (Array.isArray(type)) { if (!type.includes(v)) fail(`${label} không hợp lệ.`); }
      else if (type && type.ref) { if (!R.by(db, type.ref, v)) fail(`${label} không tồn tại.`); }
      else if (type && type.n) {
        v = Number(v); const { int, min, max } = type.n;
        if (!Number.isFinite(v) || (int && !Number.isInteger(v))) fail(`${label} phải là số${int ? ' nguyên' : ''}.`);
        if (min != null && v < min) fail(`${label} phải từ ${min} trở lên.`);
        if (max != null && v > max) fail(`${label} tối đa ${max}.`);
      }
      else if (type === 'd') { if (!validIso(v)) fail(`${label} không hợp lệ.`); }
      else if (type === 'p') { if (!/^[0-9+()\-. ]{8,16}$/.test(v) || v.replace(/\D/g, '').length < 8) fail(`${label} không hợp lệ.`); }
      else if (type === 'x') { if (!/^\S+@\S+\.\S+$/.test(v)) fail(`${label} không hợp lệ.`); }
      o[k] = v;
    }
    if (col === 'terms') {
      if (o.start >= o.end) fail('Ngày kết thúc phải sau ngày bắt đầu.');
      const expect = U.addDays(U.addMonths(o.start, CFG.termMonths), -1);
      if (o.end !== expect) fail(`Đợt đào tạo phải kéo dài đúng ${CFG.termMonths} tháng: bắt đầu ${U.dmy(o.start)} thì kết thúc ${U.dmy(expect)}.`);
    }
    if (M.f[0][0] === 'code') {
      if (!o.code) o.code = M.pre.toUpperCase() + String(db[col].length + 1).padStart(4, '0');
      if (db[col].some((x) => x.id !== id && x.code && x.code.toLowerCase() === o.code.toLowerCase())) fail('Mã này đã tồn tại.');
    }
    if (old) { // sửa mục đang được dùng: chặn thay đổi làm dữ liệu lớp/lịch không còn nhất quán
      const inClass = (key) => db.classes.some((c) => c[key] === id);
      if (col === 'rooms' && o.branchId !== old.branchId && (inClass('roomId') || db.sessions.some((s) => s.roomId === id))) fail('Phòng đang có lịch học nên không thể chuyển sang chi nhánh khác.');
      if (col === 'courses' && inClass('courseId') && (o.sessions !== old.sessions || o.level !== old.level || o.code !== old.code)) fail('Khóa học đã có lớp nên không thể đổi mã, cấp độ hoặc số buổi (chỉ đổi được tên, học phí, mô tả).');
      if (col === 'terms' && inClass('termId') && (o.start !== old.start || o.end !== old.end || o.code !== old.code)) fail('Đợt đào tạo đã có lớp nên không thể đổi mã hoặc thời gian.');
      if (col === 'branches' && inClass('branchId') && o.code !== old.code) fail('Chi nhánh đã có lớp nên không thể đổi mã.');
      if (col === 'teachers' && o.status === 'Nghỉ' && old.status !== 'Nghỉ' && db.sessions.some((s) => s.teacherId === id && !s.held && s.date >= U.today())) fail('Giáo viên còn buổi dạy sắp tới, hãy đổi lịch/giáo viên trước khi chuyển sang trạng thái Nghỉ.');
    }
    if (old) Object.assign(old, o); else db[col].push({ id: U.id(M.pre), ...(M.init || {}), ...o });
    return 'Đã lưu';
  });
};
R.isUsed = (db, col, id) => Object.keys(db).some((k) => k !== col && Array.isArray(db[k]) && db[k].some((x) => Object.entries(x).some(([key, v]) => key.endsWith('Id') && v === id)));
R.deleteMaster = (db, u, col, id) => {
  const M = R.MASTER[col]; if (!M) fail('Danh mục không hợp lệ.');
  R.need(u, M.perm);
  return R.atomic(db, () => {
    R.must(db, col, id, 'mục cần xóa');
    if (R.isUsed(db, col, id)) fail(col === 'students' ? 'Học viên đã có dữ liệu đăng ký – hãy đặt trạng thái "Ngừng" thay vì xóa.' : 'Mục này đang được sử dụng nên không thể xóa.');
    db[col] = db[col].filter((x) => x.id !== id); return 'Đã xóa';
  });
};

/* ---------- báo cáo ---------- */
R.report = (db, { termId, from, to } = {}) => {
  const inRange = (d) => (!from || d >= from) && (!to || d <= to);
  const classOf = (eid) => { const e = R.by(db, 'enrollments', eid); return e && R.by(db, 'classes', e.classId); };
  const okClass = (c) => c.status !== 'Đã hủy' && (!termId || c.termId === termId);
  const uniq = (ens) => new Set(ens.map((e) => e.studentId)).size;
  const byBranch = db.branches.map((b) => {
    const cls = db.classes.filter((c) => c.branchId === b.id && okClass(c));
    const ens = db.enrollments.filter((e) => LIVE.includes(e.status) && cls.some((c) => c.id === e.classId));
    const revenue = db.payments.filter((p) => p.type === 'Thu' && !p.voided && inRange(p.date) && (() => { const c = classOf(p.enrollmentId); return c && c.branchId === b.id && (!termId || c.termId === termId); })()).reduce((s, p) => s + p.amount, 0);
    const receivable = ens.reduce((s, e) => s + R.due(db, e), 0);
    return { b, classes: cls.length, running: cls.filter((c) => c.status === 'Đang học').length, students: ens.length, uniqueStudents: uniq(ens), revenue, receivable };
  });
  const byCourse = db.courses.map((co) => {
    const cls = db.classes.filter((c) => c.courseId === co.id && okClass(c));
    const ens = db.enrollments.filter((e) => LIVE.includes(e.status) && cls.some((c) => c.id === e.classId));
    return { co, classes: cls.length, students: ens.length, uniqueStudents: uniq(ens) };
  });
  const cs = db.classes.filter((c) => !termId || c.termId === termId).map((c) => c.id);
  const sess = new Set(db.sessions.filter((s) => cs.includes(s.classId) && inRange(s.date)).map((s) => s.id));
  const marks = db.attendance.filter((a) => sess.has(a.sessionId));
  const att = marks.length ? marks.filter((a) => a.status === 'Có mặt').length / marks.length : null;
  R.migrate(db);
  const refunded = db.ledger.filter((l) => l.type === 'Hoàn tiền' && inRange(l.date)).reduce((s, l) => s - l.amount, 0);
  return { byBranch, byCourse, attRate: att, refunded, uniqueStudents: uniq(db.enrollments.filter((e) => LIVE.includes(e.status) && db.classes.some((c) => c.id === e.classId && okClass(c)))) };
};

/* ---------- Thu chi & lãi lỗ (theo dòng tiền) ----------
 * Tiền vào = phiếu thu học phí (loại "Thu", chưa hủy). "Trừ số dư"/"Chuyển nội bộ" không phải tiền mới nên không tính.
 * Tiền ra  = hoàn tiền cho học viên (sổ số dư) + các khoản chi ghi ở trang Thu chi. */
R.EXPENSE_CATS = ['Lương giáo viên', 'Lương nhân viên', 'Thuê mặt bằng', 'Điện, nước, internet', 'Marketing, quảng cáo', 'Tài liệu, giáo trình', 'Thiết bị, sửa chữa', 'Thuế, phí', 'Khác'];
R.addExpense = (db, u, { date, category, amount, branchId, note }) => { R.need(u, 'finance'); return R.atomic(db, () => {
  R.migrate(db); amount = Math.round(Number(amount)); date = String(date || '').trim(); note = String(note || '').trim().slice(0, 300);
  if (!validIso(date)) fail('Ngày chi không hợp lệ.');
  if (date > U.today()) fail('Không ghi khoản chi cho ngày trong tương lai.');
  if (!R.EXPENSE_CATS.includes(category)) fail('Hạng mục chi không hợp lệ.');
  if (!Number.isFinite(amount) || amount <= 0) fail('Số tiền chi phải lớn hơn 0.');
  if (branchId && !R.by(db, 'branches', branchId)) fail('Chi nhánh không tồn tại.');
  if (category === 'Khác' && !note) fail('Hạng mục "Khác" cần ghi nội dung chi.');
  db.expenses.push({ id: U.id('ex'), date, category, amount, branchId: branchId || '', note, by: u.name, createdAt: U.today() });
  return `Đã ghi khoản chi ${U.vnd(amount)}`;
}); };
R.deleteExpense = (db, u, id, reason) => { R.need(u, 'finance'); return R.atomic(db, () => {
  R.migrate(db); const x = R.must(db, 'expenses', id, 'khoản chi');
  if (x.voided) fail('Khoản chi này đã hủy.');
  if (!String(reason || '').trim()) fail('Vui lòng ghi lý do hủy khoản chi.');
  x.voided = { by: u.name, date: U.today(), reason: String(reason).trim() }; return 'Đã hủy khoản chi';
}); };
R.pnl = (db, { from, to, branchId } = {}) => {
  R.migrate(db);
  const inRange = (d) => (!from || d >= from) && (!to || d <= to), month = (d) => d.slice(0, 7);
  const branchOf = (p) => { const e = R.by(db, 'enrollments', p.enrollmentId), c = e && R.by(db, 'classes', e.classId); return c ? c.branchId : ''; };
  const income = db.payments.filter((p) => p.type === 'Thu' && !p.voided && inRange(p.date) && (!branchId || branchOf(p) === branchId));
  const refunds = branchId ? [] : db.ledger.filter((l) => l.type === 'Hoàn tiền' && inRange(l.date)); // hoàn tiền gắn với học viên, không gắn chi nhánh
  const exps = db.expenses.filter((x) => !x.voided && inRange(x.date) && (!branchId || x.branchId === branchId));
  const sum = (a, f) => a.reduce((t, x) => t + f(x), 0);
  const revenue = sum(income, (p) => p.amount), refunded = sum(refunds, (l) => -l.amount), spent = sum(exps, (x) => x.amount);
  const byCat = R.EXPENSE_CATS.map((cat) => ({ cat, amount: sum(exps.filter((x) => x.category === cat), (x) => x.amount) })).filter((x) => x.amount > 0).sort((a, b) => b.amount - a.amount);
  const months = [...new Set([...income.map((p) => month(p.date)), ...refunds.map((l) => month(l.date)), ...exps.map((x) => month(x.date))])].sort();
  const byMonth = months.map((m) => { const r = sum(income.filter((p) => month(p.date) === m), (p) => p.amount), f = sum(refunds.filter((l) => month(l.date) === m), (l) => -l.amount), e = sum(exps.filter((x) => month(x.date) === m), (x) => x.amount); return { month: m, revenue: r, refunded: f, spent: e, profit: r - f - e }; });
  const out = refunded + spent;
  return { revenue, refunded, spent, profit: revenue - out, margin: revenue ? Math.round(((revenue - out) / revenue) * 1000) / 10 : null, byCat, byMonth, expenses: exps.slice().sort((a, b) => b.date.localeCompare(a.date)) };
};

/* ---------- Điểm thi đầu vào / cuối kỳ ----------
 * Lưu trên đăng ký học. Thang điểm tùy khóa (IELTS 0–9, thang 10, thang 100): chỉ cần là số từ 0 đến 100. */
R.parseExam = (v) => { const t = String(v ?? '').trim().replace(',', '.'); if (!t) return null; const n = Number(t); if (!/^\d+(\.\d+)?$/.test(t) || n > 100) fail(`Điểm "${v}" không hợp lệ (nhập số từ 0 đến 100, vd 6.5).`); return n; };
R.saveExamScores = (db, u, eid, { entry, final }) => { R.need(u, 'attend'); return R.atomic(db, () => {
  const e = R.must(db, 'enrollments', eid, 'đăng ký học');
  if (!R.scoreClasses(db, u).some((c) => c.id === e.classId)) fail('Bạn không có quyền nhập điểm cho lớp này.');
  e.entryScore = R.parseExam(entry); e.finalScore = R.parseExam(final);
  return 'Đã lưu điểm thi';
}); };
R.examGain = (e) => (e.entryScore != null && e.finalScore != null ? Math.round((e.finalScore - e.entryScore) * 100) / 100 : null);

/* ---------- Nhắc phụ huynh / học viên (soạn sẵn tin nhắn gửi qua Zalo hoặc SMS) ----------
 * Phần mềm không tự gửi (cần Zalo OA / SMS brandname + máy chủ); nhân viên bấm để mở Zalo/SMS với nội dung soạn sẵn.
 * key cố định theo sự việc để đánh dấu "đã nhắc" không bị nhắc trùng. */
R.reminders = (db, { center = 'Trung tâm tiếng Anh ABC', hotline = '' } = {}, today = U.today()) => {
  R.migrate(db);
  const out = [], cls = (id) => R.by(db, 'classes', id) || {}, crs = (c) => (R.by(db, 'courses', c.courseId) || {}).name || '';
  const sign = `${center}${hotline ? ' – ' + hotline : ''}`;
  const who = (st) => (st.parentName ? `Kính gửi anh/chị ${st.parentName}` : `Chào ${st.name}`);
  const of = (st) => (st.parentName ? `học viên ${st.name}` : 'bạn');
  const push = (type, key, e, text) => { const st = R.by(db, 'students', e.studentId) || {}; const log = db.remindLog.find((x) => x.key === key); out.push({ type, key, e, st, phone: st.parentPhone || st.phone || '', to: st.parentPhone ? `PH ${st.parentName || ''}`.trim() : 'Học viên', text, done: log || null }); };
  for (const x of R.installmentAlerts(db, today)) {
    const c = cls(x.e.classId), st = R.by(db, 'students', x.e.studentId) || {};
    push('fee', `fee:${x.e.id}:${x.no}:${x.due}`, x.e, `${who(st)}, ${center} xin nhắc: đợt ${x.no} học phí lớp ${c.code} của ${of(st)} ${x.state === 'Quá hạn' ? 'đã quá hạn' : 'sắp đến hạn'} ngày ${U.dmy(x.due)}, số tiền còn lại ${U.vnd(x.short)}. Anh/chị có thể đóng tại quầy hoặc chuyển khoản. Xin cảm ơn! ${sign}`);
  }
  const planned = new Set(R.installmentAlerts(db, today).map((x) => x.e.id));
  for (const e of db.enrollments) {
    const c = cls(e.classId), st = R.by(db, 'students', e.studentId) || {};
    if (R.COLLECTIBLE.includes(e.status) && !planned.has(e.id) && ['Đang học', 'Kết thúc'].includes(c.status) && R.due(db, e) > 0 && !(e.plan && e.plan.length))
      push('fee', `debt:${e.id}:${R.due(db, e)}`, e, `${who(st)}, ${center} xin thông báo học phí lớp ${c.code} (${crs(c)}) của ${of(st)} còn ${U.vnd(R.due(db, e))} chưa hoàn thành. Mong anh/chị sắp xếp đóng sớm. Xin cảm ơn! ${sign}`);
    if (e.status === 'Đã xác nhận' && c.status === 'Đang học') {
      const n = R.absentStreak(db, e);
      if (n >= CFG.absentAlert) push('absent', `absent:${e.id}:${n}`, e, `${who(st)}, ${center} nhận thấy ${of(st)} đã vắng ${n} buổi liên tiếp ở lớp ${c.code}. Trung tâm mong được biết lý do để hỗ trợ học bù kịp bài (tối đa ${CFG.maxMakeup} buổi). Xin cảm ơn! ${sign}`);
    }
    if (['Chờ đóng phí', 'Đã xác nhận'].includes(e.status) && c.startDate && c.startDate >= today && c.startDate <= U.addDays(today, 3) && ['Mở đăng ký', 'Đang học'].includes(c.status)) {
      const room = R.by(db, 'rooms', c.roomId) || {}, br = R.by(db, 'branches', c.branchId) || {};
      push('start', `start:${e.id}:${c.startDate}`, e, `${who(st)}, lớp ${c.code} (${crs(c)}) của ${of(st)} khai giảng ngày ${U.dmy(c.startDate)}, lịch ${R.scheduleText(c)}${room.name ? `, phòng ${room.name}` : ''} tại ${br.name || 'trung tâm'}${br.address ? ` (${br.address})` : ''}. Hẹn gặp ${st.parentName ? 'con' : 'bạn'} ở buổi học đầu tiên! ${sign}`);
    }
  }
  const rank = { fee: 0, absent: 1, start: 2 };
  return out.sort((a, b) => (!!a.done - !!b.done) || rank[a.type] - rank[b.type]);
};
R.markReminded = (db, u, key, channel) => { R.need(u, 'remind'); return R.atomic(db, () => {
  R.migrate(db); if (!key) fail('Thiếu mã nhắc.');
  db.remindLog = db.remindLog.filter((x) => x.key !== key); db.remindLog.push({ key, channel, by: u.name, date: U.today() });
  if (db.remindLog.length > 3000) db.remindLog.splice(0, db.remindLog.length - 3000);
  return 'Đã đánh dấu đã nhắc';
}); };

export { R, U, CFG, RuleError, fail, LIVE };
