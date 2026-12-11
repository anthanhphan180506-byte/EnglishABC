import { R, U, CFG, RuleError } from './rules.js';
import { Seed } from './seed.js';
import { recordAudit } from './audit.js';
import { vnWords } from './util.js';
import { parseLeadRows } from './leads-import.js';
import { publicData } from './site-data.js';
import { makeLockout, MAX_USER, MAX_ALL, LOCK_MS, WINDOW_MS } from './lockout.js';
/* tests.js – ca kiểm thử bám theo luật nghiệp vụ (chạy trong trang "Kiểm thử" hoặc bằng node run-tests.js).
 * Mỗi ca chạy trên một CSDL mới, không ảnh hưởng dữ liệu thật. */
const Tests = (() => {
  const S = { id: 'sys', name: 'QL', role: 'manager' };
  const ENR = { id: 'e', name: 'GhiDanh', role: 'enroll' };
  const TCH = { id: 't', name: 'GV', role: 'teacher', teacherId: 'gv1' };
  const ACC = { id: 'a', name: 'KT', role: 'accountant' };

  const fresh = () => Seed.minimal();
  const sched = (db, o = {}) => ({ weekdays: [2, 4], start: '18:00', end: '19:30', roomId: 'br1r1', teacherId: 'gv1', startDate: db.terms[1].start, ...o });
  const mkClass = (db, { course = 'co2', branch = 'br1', open = true, s = {} } = {}) => {
    const c = R.createClass(db, S, { courseId: course, branchId: branch, termId: db.terms[1].id });
    R.setSchedule(db, S, c.id, sched(db, s)); if (open) R.openRegistration(db, S, c.id); return c;
  };
  const fill = (db, c, n, paid = true, from = 0) => {
    for (let i = from; i < from + n; i++) {
      const st = { id: 'x' + c.id + i, code: 'X', name: 'HV ' + i, dob: '2000-01-01', phone: '', email: '', level: 'A1', balance: 0, status: 'Hoạt động' };
      db.students.push(st);
      const e = R._enroll(db, st.id, c.id); if (paid) R.addPayment(db, ACC, e.id, { amount: e.fee, method: 'Tiền mặt' });
    }
  };
  const active = () => { const db = fresh(), c = mkClass(db); fill(db, c, CFG.minStudents); R.confirmOpen(db, S, c.id); return { db, c }; }; // lớp đang học có 10 học viên đã đóng đủ
  const throws = (fn, re) => { try { fn(); } catch (e) { if (!(e instanceof RuleError)) throw e; if (re && !re.test(e.message)) throw new Error('Sai thông báo lỗi: ' + e.message); return; } throw new Error('Đáng lẽ phải bị từ chối nhưng đã thành công.'); };
  const past = (db, c, n) => { db.enrollments.forEach((e) => { e.createdAt = U.addDays(U.today(), -90); }); const l = R.sessions(db, c.id).slice(0, n); l.forEach((x, i) => { x.date = U.addDays(U.today(), -(n - i) - 1); }); return l; }; // đưa n buổi đầu về quá khứ
  const eq = (a, b, m) => { if (a !== b) throw new Error(`${m || 'Giá trị'}: mong đợi ${b}, thực tế ${a}`); };

  // Chạy fn với "hôm nay" giả lập (để kiểm tra các lỗi phụ thuộc ngày)
  const RealDate = Date;
  const withDate = (iso, fn) => {
    const [y, m, d] = iso.split('-').map(Number), fixed = new RealDate(y, m - 1, d, 12).getTime();
    globalThis.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(fixed); } static now() { return fixed; } };
    try { return fn(); } finally { globalThis.Date = RealDate; }
  };

  const cases = [
    ['BR-01', 'Lớp thiếu 1 học viên so với mức tối thiểu: không được mở', () => {
      const db = fresh(), c = mkClass(db); fill(db, c, CFG.minStudents - 1);
      throws(() => R.confirmOpen(db, S, c.id), /Chưa đủ sĩ số/); eq(c.status, 'Mở đăng ký');
    }],
    ['BR-01', 'Lớp vừa đủ mức tối thiểu: được mở', () => {
      const db = fresh(), c = mkClass(db); fill(db, c, CFG.minStudents);
      R.confirmOpen(db, S, c.id); eq(c.status, 'Đang học');
    }],
    ['BR-01', 'Học viên chưa đóng tối thiểu 50% không được tính vào sĩ số mở lớp', () => {
      const db = fresh(), c = mkClass(db); fill(db, c, CFG.minStudents - 1); fill(db, c, 1, false, 99);
      throws(() => R.confirmOpen(db, S, c.id), /Chưa đủ sĩ số/);
    }],
    ['BR-02', 'Đăng ký vượt sĩ số tối đa: bị từ chối', () => {
      const db = fresh(), c = mkClass(db); fill(db, c, CFG.maxStudents, false);
      db.students.push({ id: 'z', code: 'Z', name: 'Z', level: 'A1', balance: 0, status: 'Hoạt động' });
      throws(() => R.enroll(db, ENR, 'z', c.id), /tối đa/);
    }],
    ['BR-03', 'Trùng phòng học: không được lưu lịch', () => {
      const db = fresh(); mkClass(db);
      const c2 = R.createClass(db, S, { courseId: 'co3', branchId: 'br1', termId: db.terms[1].id });
      throws(() => R.setSchedule(db, S, c2.id, sched(db, { teacherId: 'gv3', start: '19:00', end: '20:30' })), /phòng/);
      eq(R.sessions(db, c2.id).length, 0, 'Số buổi đã lưu');
    }],
    ['BR-03', 'Trùng giáo viên (khác phòng): không được lưu lịch', () => {
      const db = fresh(); mkClass(db);
      const c2 = R.createClass(db, S, { courseId: 'co3', branchId: 'br2', termId: db.terms[1].id });
      throws(() => R.setSchedule(db, S, c2.id, sched(db, { roomId: 'br2r1' })), /giáo viên/);
    }],
    ['BR-03', 'Cùng phòng nhưng khác giờ: lưu được', () => {
      const db = fresh(); mkClass(db);
      const c2 = R.createClass(db, S, { courseId: 'co3', branchId: 'br1', termId: db.terms[1].id });
      R.setSchedule(db, S, c2.id, sched(db, { teacherId: 'gv3', start: '19:30', end: '21:00' }));
      eq(R.sessions(db, c2.id).length, 24, 'Số buổi');
    }],
    ['BR-04', 'Học viên trùng lịch giữa hai lớp: không được đăng ký', () => {
      const db = fresh(), a = mkClass(db);
      const b = mkClass(db, { course: 'co3', branch: 'br2', s: { roomId: 'br2r1', teacherId: 'gv3', start: '18:30', end: '20:00' } });
      db.students.push({ id: 'h', code: 'H', name: 'H', level: 'A1', balance: 0, status: 'Hoạt động' });
      R.enroll(db, ENR, 'h', a.id); throws(() => R.enroll(db, ENR, 'h', b.id), /trùng lịch/);
    }],
    ['BR-05', 'Bảo lưu khi đã học quá 50% số buổi: không hợp lệ, trạng thái giữ nguyên', () => {
      const db = fresh(), c = mkClass(db); fill(db, c, CFG.minStudents); R.confirmOpen(db, S, c.id);
      R.sessions(db, c.id).slice(0, 14).forEach((s) => { s.held = true; });
      const e = R.confirmed(db, c.id)[0];
      throws(() => R.createRequest(db, ENR, 'reserve', { enrollmentId: e.id }, 'bận'), /vượt/); eq(e.status, 'Đã xác nhận');
    }],
    ['BR-05', 'Bảo lưu hợp lệ: duyệt xong giữ lại học phí của các buổi chưa học', () => {
      const db = fresh(), c = mkClass(db); fill(db, c, CFG.minStudents); R.confirmOpen(db, S, c.id);
      R.sessions(db, c.id).slice(0, 6).forEach((s) => { s.held = true; });
      const e = R.confirmed(db, c.id)[0], r = R.createRequest(db, ENR, 'reserve', { enrollmentId: e.id }, 'ốm');
      R.approve(db, S, r.id); eq(e.status, 'Bảo lưu'); eq(db.reservations[0].credit, Math.round(e.fee * 18 / 24), 'Học phí bảo lưu');
    }],
    ['BR-06', 'Học lại sau bảo lưu: học phí bảo lưu được trừ vào lớp mới', () => {
      const db = fresh(), c = mkClass(db); fill(db, c, CFG.minStudents); R.confirmOpen(db, S, c.id);
      R.sessions(db, c.id).slice(0, 6).forEach((s) => { s.held = true; });
      const e = R.confirmed(db, c.id)[0]; R.approve(db, S, R.createRequest(db, ENR, 'reserve', { enrollmentId: e.id }, 'ốm').id);
      const c2 = mkClass(db, { s: { start: '08:00', end: '09:30' } });
      const n = R.resume(db, ENR, db.reservations[0].id, c2.id); eq(R.paid(db, n.id), db.reservations[0].credit, 'Đã chuyển vào'); eq(db.reservations[0].status, 'Đã học lại');
    }],
    ['BR-07', 'Chuyển lớp sang lớp khác trình độ: bị từ chối', () => {
      const db = fresh(), a = mkClass(db), b = mkClass(db, { course: 'co4', s: { roomId: 'br1r2', teacherId: 'gv3' } });
      fill(db, a, 1, false); const e = db.enrollments[0];
      throws(() => R.createRequest(db, ENR, 'transfer', { enrollmentId: e.id, toClassId: b.id }, 'x'), /khác trình độ/);
    }],
    ['BR-07', 'Lớp đích hết chỗ: không được chuyển, đăng ký và học phí cũ giữ nguyên', () => {
      const db = fresh(), a = mkClass(db), b = mkClass(db, { branch: 'br2', s: { roomId: 'br2r1', teacherId: 'gv3' } });
      fill(db, a, 1, true); const e = db.enrollments[0], paidBefore = R.paid(db, e.id);
      const r = R.createRequest(db, ENR, 'transfer', { enrollmentId: e.id, toClassId: b.id }, 'đổi chi nhánh');
      fill(db, b, CFG.maxStudents, false, 50);
      const snap = JSON.stringify(db);
      throws(() => R.approve(db, S, r.id), /hết chỗ/);
      eq(JSON.stringify(db), snap, 'CSDL sau khi chuyển lớp thất bại'); eq(e.status, 'Đã xác nhận'); eq(R.paid(db, e.id), paidBefore, 'Học phí');
    }],
    ['BR-08', 'Chuyển sang lớp rẻ hơn: phần chênh lệch cộng vào số dư học viên', () => {
      const db = fresh(), a = mkClass(db, { course: 'co6' }), b = mkClass(db, { course: 'co5', s: { roomId: 'br1r2', teacherId: 'gv3' } });
      fill(db, a, 1, true); const e = db.enrollments[0];
      R.approve(db, S, R.createRequest(db, ENR, 'transfer', { enrollmentId: e.id, toClassId: b.id }, 'đổi khóa').id);
      const st = R.by(db, 'students', e.studentId); eq(e.status, 'Đã chuyển lớp'); eq(st.balance, 6200000 - 4900000, 'Số dư');
      const n = db.enrollments.find((x) => x.transferredFrom === e.id); eq(n.status, 'Đã xác nhận'); eq(R.due(db, n), 0, 'Còn nợ');
    }],
    ['BR-08', 'Chuyển sang lớp đắt hơn: học viên còn phải đóng thêm phần chênh lệch', () => {
      const db = fresh(), a = mkClass(db, { course: 'co5' }), b = mkClass(db, { course: 'co6', s: { roomId: 'br1r2', teacherId: 'gv3' } });
      fill(db, a, 1, true); const e = db.enrollments[0];
      R.approve(db, S, R.createRequest(db, ENR, 'transfer', { enrollmentId: e.id, toClassId: b.id }, 'nâng cấp').id);
      const n = db.enrollments.find((x) => x.transferredFrom === e.id); eq(R.due(db, n), 6200000 - 4900000, 'Còn phải đóng');
    }],
    ['BR-09', 'Học bù: chỉ khi vắng, cùng khóa, lớp khác; tối đa số buổi quy định', () => {
      const db = fresh(), a = mkClass(db); fill(db, a, CFG.minStudents); R.confirmOpen(db, S, a.id);
      const b = mkClass(db, { branch: 'br2', s: { roomId: 'br2r1', teacherId: 'gv3' } }); fill(db, b, CFG.minStudents, true, 100); R.confirmOpen(db, S, b.id);
      const e = R.confirmed(db, a.id)[0], [s1, s2, s3] = R.sessions(db, a.id), tg = R.sessions(db, b.id);
      throws(() => R.createRequest(db, ENR, 'makeup', { enrollmentId: e.id, missedSessionId: s1.id, targetSessionId: tg[5].id }, 'x'), /không ở trạng thái vắng|tương lai/);
      const [m1, m2, m3] = R.sessions(db, a.id).slice(0, 3), tg2 = R.sessions(db, b.id); // lấy lại sau khi CSDL được khôi phục
      [m1, m2, m3].forEach((s) => { s.held = true; db.attendance.push({ id: 'a' + s.id, sessionId: s.id, enrollmentId: e.id, studentId: e.studentId, status: 'Vắng' }); });
      tg2.forEach((s) => { s.date = U.addDays(U.today(), s.no); }); // đưa buổi học bù về tương lai
      R.approve(db, S, R.createRequest(db, ENR, 'makeup', { enrollmentId: e.id, missedSessionId: m1.id, targetSessionId: tg2[0].id }, 'x').id);
      R.approve(db, S, R.createRequest(db, ENR, 'makeup', { enrollmentId: e.id, missedSessionId: m2.id, targetSessionId: tg2[1].id }, 'x').id);
      throws(() => R.createRequest(db, ENR, 'makeup', { enrollmentId: e.id, missedSessionId: m3.id, targetSessionId: tg2[2].id }, 'x'), /tối đa/);
    }],
    ['NFR-01', 'Giáo viên không có quyền duyệt yêu cầu', () => {
      const db = fresh(), c = mkClass(db); fill(db, c, 1, true);
      const r = R.createRequest(db, ENR, 'transfer', { enrollmentId: db.enrollments[0].id, toClassId: mkClass(db, { branch: 'br2', s: { roomId: 'br2r1', teacherId: 'gv3' } }).id }, 'x');
      throws(() => R.approve(db, TCH, r.id), /không có quyền/); throws(() => R.approve(db, ENR, r.id), /không có quyền/); eq(r.status, 'Chờ duyệt');
    }],
    ['NFR-01', 'Kế toán không được tạo lớp / giáo viên không được ghi danh', () => {
      const db = fresh();
      throws(() => R.createClass(db, ACC, { courseId: 'co2', branchId: 'br1', termId: db.terms[1].id }), /không có quyền/);
      throws(() => R.enroll(db, TCH, 'hv1', 'x'), /không có quyền/);
    }],
    ['FR-10', 'Thu học phí: không vượt quá số còn nợ; đủ 50% thì xác nhận chỗ', () => {
      const db = fresh(), c = mkClass(db); fill(db, c, 1, false); const e = db.enrollments[0];
      throws(() => R.addPayment(db, ACC, e.id, { amount: e.fee + 1, method: 'Tiền mặt' }), /vượt quá/);
      const cur = () => R.by(db, 'enrollments', e.id);
      R.addPayment(db, ACC, e.id, { amount: e.fee * 0.4, method: 'Tiền mặt' }); eq(cur().status, 'Chờ đóng phí');
      R.addPayment(db, ACC, e.id, { amount: e.fee * 0.1, method: 'Tiền mặt' }); eq(cur().status, 'Đã xác nhận');
    }],
    ['FR-11', 'Điểm danh: giáo viên chỉ điểm danh buổi của mình, và không điểm danh buổi tương lai', () => {
      const db = fresh(), c = mkClass(db); fill(db, c, CFG.minStudents); R.confirmOpen(db, S, c.id);
      db.enrollments.forEach((e) => { e.createdAt = U.addDays(U.today(), -60); }); // ghi danh từ trước buổi học
      const s = R.sessions(db, c.id)[0], ent = R.attendees(db, s.id).map((a) => ({ enrollmentId: a.e.id, status: 'Có mặt' }));
      throws(() => R.markAttendance(db, TCH, s.id, ent), /chưa đến ngày/i);
      const cur = () => R.by(db, 'sessions', s.id);
      cur().date = U.addDays(U.today(), -1); cur().teacherId = 'gv2'; throws(() => R.markAttendance(db, TCH, s.id, ent), /phụ trách/);
      cur().teacherId = 'gv1'; R.markAttendance(db, TCH, s.id, ent); eq(cur().held, true);
    }],
    ['FR-12', 'Sửa thông tin lớp Nháp: đổi khóa học thì lịch cũ bị xóa; lớp đã mở thì không sửa được', () => {
      const db = fresh(), c = mkClass(db, { open: false });
      R.updateClass(db, S, c.id, { courseId: 'co3', branchId: 'br1', termId: db.terms[1].id });
      const cur = () => R.by(db, 'classes', c.id);
      eq(cur().courseId, 'co3'); eq(R.sessions(db, c.id).length, 0, 'Số buổi sau khi đổi khóa'); eq(cur().code.startsWith('A2-'), true, 'Mã lớp');
      R.setSchedule(db, S, c.id, sched(db)); R.openRegistration(db, S, c.id);
      throws(() => R.updateClass(db, S, c.id, { courseId: 'co2', branchId: 'br1', termId: db.terms[1].id }), /Nháp/);
    }],
    ['FR-12', 'Xóa lớp: lớp Nháp xóa được; lớp đã có đăng ký hoặc đang mở thì bị từ chối', () => {
      const db = fresh(), a = mkClass(db, { open: false });
      R.deleteClass(db, S, a.id); eq(db.classes.length, 0, 'Số lớp'); eq(db.sessions.length, 0, 'Số buổi');
      const b = mkClass(db); throws(() => R.deleteClass(db, S, b.id), /Nháp hoặc Đã hủy/);
      fill(db, b, 1, false); R.cancelClass(db, S, b.id); throws(() => R.deleteClass(db, S, b.id), /dữ liệu đăng ký/);
      throws(() => R.deleteClass(db, ENR, 'x'), /không có quyền/);
    }],
    ['FR-13', 'Tài khoản nhân viên: thêm, trùng tên đăng nhập, không xóa mình / quản lý cuối cùng', () => {
      const db = fresh(), me = db.users.find((x) => x.role === 'manager');
      R.saveUser(db, me, null, { name: 'Nhân viên mới', username: 'nv.moi', role: 'enroll', password: 'abcdef' });
      throws(() => R.saveUser(db, me, null, { name: 'Trùng', username: 'nv.moi', role: 'enroll', password: 'abcdef' }), /đã tồn tại/);
      throws(() => R.saveUser(db, me, null, { name: 'Yếu', username: 'matkhau', role: 'enroll', password: '123' }), /Mật khẩu/);
      throws(() => R.deleteUser(db, me, me.id), /đang đăng nhập/);
      const other = db.users.find((x) => x.username === 'nv.moi'); throws(() => R.deleteUser(db, other, me.id), /không có quyền/);
      throws(() => R.saveUser(db, me, me.id, { name: me.name, username: me.username, role: 'enroll' }), /tự hạ quyền/);
      R.deleteUser(db, me, other.id); eq(db.users.some((x) => x.username === 'nv.moi'), false, 'Còn tài khoản');
    }],
    ['B01', 'Seed khởi tạo được vào mọi ngày trong năm 2026 (không phụ thuộc ngày chạy)', () => {
      const bad = [];
      for (let d = new Date(2026, 0, 1); d.getFullYear() === 2026; d.setDate(d.getDate() + 1)) {
        const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        try { withDate(iso, () => Seed.build()); } catch (e) { bad.push(iso + ': ' + e.message.slice(0, 80)); }
      }
      if (bad.length) throw new Error(`${bad.length} ngày lỗi, ví dụ ${bad[0]}`);
    }],
    ['B02', 'Đổi lịch lớp đã ghi danh làm học viên trùng lịch: bị từ chối, lịch cũ giữ nguyên', () => {
      const db = fresh(), a = mkClass(db), b = mkClass(db, { course: 'co3', branch: 'br2', s: { roomId: 'br2r1', teacherId: 'gv3', start: '20:00', end: '21:30' } });
      db.students.push({ id: 'h', code: 'H', name: 'H', level: 'A1', balance: 0, status: 'Hoạt động' });
      R.enroll(db, ENR, 'h', a.id); R.enroll(db, ENR, 'h', b.id);
      throws(() => R.setSchedule(db, S, b.id, sched(db, { roomId: 'br2r1', teacherId: 'gv3', start: '18:30', end: '20:00' })), /trùng lịch/);
      eq(R.by(db, 'classes', b.id).start, '20:00', 'Giờ lớp B vẫn là lịch cũ');
    }],
    ['B03', 'Kết thúc lớp vẫn thu được học phí còn nợ của đăng ký đã hoàn thành', () => {
      const db = fresh(), c = mkClass(db); fill(db, c, CFG.minStudents - 1); fill(db, c, 1, false, 99);
      const e = db.enrollments[db.enrollments.length - 1]; R.addPayment(db, ACC, e.id, { amount: e.fee / 2, method: 'Tiền mặt' });
      R.confirmOpen(db, S, c.id); db.sessions.filter((s) => s.classId === c.id).forEach((s) => { s.held = true; }); R.finishClass(db, S, c.id);
      const cur = R.by(db, 'enrollments', e.id); eq(cur.status, 'Hoàn thành'); R.addPayment(db, ACC, e.id, { amount: e.fee / 2, method: 'Tiền mặt' }); eq(R.due(db, cur), 0, 'Còn nợ');
    }],
    ['B04', 'Kết thúc lớp: không được khi chưa học buổi nào; kết thúc sớm cần lý do', () => {
      const db = fresh(), c = mkClass(db); fill(db, c, CFG.minStudents); R.confirmOpen(db, S, c.id);
      throws(() => R.finishClass(db, S, c.id), /chưa tổ chức buổi học nào/);
      R.sessions(db, c.id).slice(0, 3).forEach((s) => { s.held = true; });
      throws(() => R.finishClass(db, S, c.id), /lý do/); R.finishClass(db, S, c.id, 'Giáo viên nghỉ việc'); eq(R.by(db, 'classes', c.id).status, 'Kết thúc');
    }],
    ['B05', 'Lớp chưa xác nhận mở: không điểm danh được', () => {
      const db = fresh(), c = mkClass(db); fill(db, c, 2);
      const s = R.sessions(db, c.id)[0]; s.date = U.addDays(U.today(), -1); db.enrollments.forEach((e) => { e.createdAt = U.addDays(U.today(), -30); });
      throws(() => R.markAttendance(db, S, s.id, R.attendees(db, s.id).map((a) => ({ enrollmentId: a.e.id, status: 'Có mặt' }))), /chưa được xác nhận mở/);
    }],
    ['B06', 'Chuyển lớp áp dụng đủ luật ghi danh: không để học viên có 2 đăng ký cùng khóa trong cùng đợt', () => {
      const db = fresh(), t0 = db.terms[0];
      const old = R.createClass(db, S, { courseId: 'co2', branchId: 'br1', termId: t0.id });
      R.setSchedule(db, S, old.id, sched(db, { startDate: t0.start, roomId: 'br1r2', teacherId: 'gv3' })); R.openRegistration(db, S, old.id);
      const b = mkClass(db), c = mkClass(db, { branch: 'br2', s: { roomId: 'br2r1', teacherId: 'gv4', weekdays: [1, 3], start: '08:00', end: '09:30' } });
      db.students.push({ id: 'h', code: 'H', name: 'H', level: 'A1', balance: 0, status: 'Hoạt động' });
      const e = R.enroll(db, ENR, 'h', old.id); R.enroll(db, ENR, 'h', b.id); // đã có A1 ở đợt sau (lớp b)
      throws(() => R.createRequest(db, ENR, 'transfer', { enrollmentId: e.id, toClassId: c.id }, 'x'), /khóa học này trong đợt này/);
    }],
    ['B06', 'Chuyển lớp: học viên đã ngừng hoạt động bị từ chối', () => {
      const db = fresh(), a = mkClass(db), b = mkClass(db, { branch: 'br2', s: { roomId: 'br2r1', teacherId: 'gv3' } });
      fill(db, a, 1, false); const e = db.enrollments[0]; R.by(db, 'students', e.studentId).status = 'Ngừng';
      throws(() => R.createRequest(db, ENR, 'transfer', { enrollmentId: e.id, toClassId: b.id }, 'x'), /ngừng hoạt động/);
    }],
    ['B07', 'Hai buổi học bù trùng giờ của cùng học viên: yêu cầu thứ hai bị từ chối', () => {
      const db = fresh(), a = mkClass(db); fill(db, a, CFG.minStudents); R.confirmOpen(db, S, a.id);
      const b = mkClass(db, { branch: 'br2', s: { roomId: 'br2r1', teacherId: 'gv3' } }), c = mkClass(db, { branch: 'br3', s: { roomId: 'br3r1', teacherId: 'gv4' } });
      [b, c].forEach((x, i) => { fill(db, x, CFG.minStudents, true, 100 + i * 50); R.confirmOpen(db, S, x.id); });
      const e = R.confirmed(db, a.id)[0], [m1, m2] = R.sessions(db, a.id);
      [m1, m2].forEach((s) => { s.held = true; db.attendance.push({ id: 'a' + s.id, sessionId: s.id, enrollmentId: e.id, studentId: e.studentId, status: 'Vắng' }); });
      const day = U.addDays(U.today(), 3); [R.sessions(db, b.id)[0], R.sessions(db, c.id)[0]].forEach((s) => { s.date = day; });
      R.approve(db, S, R.createRequest(db, ENR, 'makeup', { enrollmentId: e.id, missedSessionId: m1.id, targetSessionId: R.sessions(db, b.id)[0].id }, 'x').id);
      throws(() => R.createRequest(db, ENR, 'makeup', { enrollmentId: e.id, missedSessionId: m2.id, targetSessionId: R.sessions(db, c.id)[0].id }, 'x'), /trùng lịch/);
    }],
    ['B08', 'Buổi vắng của học viên B vẫn chọn được dù học viên A đã xin bù cùng buổi', () => {
      const db = fresh(), a = mkClass(db); fill(db, a, CFG.minStudents); R.confirmOpen(db, S, a.id);
      const b = mkClass(db, { branch: 'br2', s: { roomId: 'br2r1', teacherId: 'gv3' } }); fill(db, b, CFG.minStudents, true, 100); R.confirmOpen(db, S, b.id);
      const [ea, eb] = R.confirmed(db, a.id), s1 = R.sessions(db, a.id)[0]; s1.held = true;
      [ea, eb].forEach((e) => db.attendance.push({ id: 'a' + e.id, sessionId: s1.id, enrollmentId: e.id, studentId: e.studentId, status: 'Vắng' }));
      const tg = R.sessions(db, b.id)[0]; tg.date = U.addDays(U.today(), 2);
      R.createRequest(db, ENR, 'makeup', { enrollmentId: ea.id, missedSessionId: s1.id, targetSessionId: tg.id }, 'x');
      eq(R.makeupMissed(db, eb.id).length, 1, 'Số buổi vắng của B'); eq(R.makeupMissed(db, ea.id).length, 0, 'Số buổi vắng của A');
    }],
    ['B09', 'Điểm danh: giữ lịch sử khi chuyển lớp; học viên vào sau không xuất hiện ở buổi trước ngày ghi danh', () => {
      const db = fresh(), c = mkClass(db); fill(db, c, CFG.minStudents); R.confirmOpen(db, S, c.id);
      db.enrollments.forEach((e) => { e.createdAt = U.addDays(U.today(), -60); });
      const [s1] = R.sessions(db, c.id); s1.date = U.addDays(U.today(), -5);
      const e = R.confirmed(db, c.id)[0]; R.markAttendance(db, S, s1.id, R.attendees(db, s1.id).map((a) => ({ enrollmentId: a.e.id, status: 'Có mặt' })));
      R.by(db, 'enrollments', e.id).status = 'Đã chuyển lớp';
      eq(R.attendees(db, s1.id).some((a) => a.e.id === e.id), true, 'Học viên đã chuyển lớp vẫn có trong buổi cũ');
      fill(db, c, 1, true, 500); // học viên mới ghi danh hôm nay
      eq(R.attendees(db, s1.id).length, CFG.minStudents, 'Học viên mới không có mặt ở buổi trước ngày ghi danh');
    }],
    ['B10', 'Mã lớp luôn duy nhất sau khi xóa hoặc sửa lớp', () => {
      const db = fresh(), mk = () => R.createClass(db, S, { courseId: 'co2', branchId: 'br1', termId: db.terms[1].id });
      const a = mk(), b = mk(); R.deleteClass(db, S, a.id); const c = mk();
      const codes = db.classes.map((x) => x.code); eq(new Set(codes).size, codes.length, 'Mã lớp trùng: ' + codes.join(', '));
      const before = R.by(db, 'classes', b.id).code; R.updateClass(db, S, b.id, { courseId: 'co2', branchId: 'br1', termId: db.terms[1].id });
      eq(R.by(db, 'classes', b.id).code, before, 'Sửa không đổi nhóm phải giữ mã');
    }],
    ['B11', 'Phiếu bảo lưu hết hạn: học lại bị chặn và trạng thái Hết hạn được ghi nhận bởi syncExpiry', () => {
      const db = fresh(), c = mkClass(db); fill(db, c, CFG.minStudents); R.confirmOpen(db, S, c.id);
      R.sessions(db, c.id).slice(0, 2).forEach((s) => { s.held = true; });
      const e = R.confirmed(db, c.id)[0]; R.approve(db, S, R.createRequest(db, ENR, 'reserve', { enrollmentId: e.id }, 'ốm').id);
      db.reservations[0].expires = U.addDays(U.today(), -1); const c2 = mkClass(db, { s: { start: '08:00', end: '09:30' } });
      throws(() => R.resume(db, ENR, db.reservations[0].id, c2.id), /hết hạn/);
      eq(R.syncExpiry(db), 1, 'Số phiếu được cập nhật'); eq(db.reservations[0].status, 'Hết hạn');
    }],
    ['B12', 'Kiểm tra dữ liệu đầu vào: hình thức thu, giờ học, số tiền, ngày', () => {
      const db = fresh(), c = mkClass(db); fill(db, c, 1, false); const e = db.enrollments[0];
      throws(() => R.addPayment(db, ACC, e.id, { amount: 1000, method: 'abc-invalid' }), /Hình thức/);
      throws(() => R.addPayment(db, ACC, e.id, { amount: NaN, method: 'Tiền mặt' }), /số lớn hơn 0/);
      throws(() => R.setSchedule(db, S, c.id, sched(db, { start: '25:00', end: '26:00' })), /HH:mm/);
      throws(() => R.setSchedule(db, S, c.id, sched(db, { startDate: '2027-02-31' })), /không hợp lệ/);
      throws(() => R.setSchedule(db, S, c.id, sched(db, { weekdays: [9] })), /không hợp lệ/);
    }],
    ['B18', 'Sửa danh mục đang dùng: không đổi chi nhánh của phòng có lịch, không đổi số buổi khóa đã có lớp', () => {
      const db = fresh(); mkClass(db);
      throws(() => R.saveMaster(db, S, 'rooms', 'br1r1', { branchId: 'br2', name: 'P101', capacity: 24 }), /có lịch học/);
      throws(() => R.saveMaster(db, S, 'courses', 'co2', { code: 'A1', name: 'A1', level: 1, fee: 3600000, sessions: 12 }), /đã có lớp/);
      R.saveMaster(db, S, 'courses', 'co2', { code: 'A1', name: 'Giao tiếp A1 mới', level: 1, fee: 3700000, sessions: 24 });
      eq(R.by(db, 'courses', 'co2').fee, 3700000, 'Học phí');
    }],
    ['B19', 'Danh mục: tên toàn dấu cách, ngày/điện thoại/số sai bị từ chối; hợp lệ thì lưu', () => {
      const db = fresh(), ok = { name: 'Nguyễn A', dob: '2000-01-01', phone: '0912345678', email: '', level: 'A1', status: 'Hoạt động' };
      throws(() => R.saveMaster(db, ENR, 'students', null, { ...ok, name: '   ' }), /họ và tên/i);
      throws(() => R.saveMaster(db, ENR, 'students', null, { ...ok, phone: 'abc' }), /Điện thoại/);
      throws(() => R.saveMaster(db, ENR, 'students', null, { ...ok, dob: '2000-13-40' }), /Ngày sinh/);
      throws(() => R.saveMaster(db, S, 'courses', null, { code: 'X', name: 'X', level: 1, fee: -5, sessions: 24 }), /Học phí/);
      const n = db.students.length; R.saveMaster(db, ENR, 'students', null, ok); eq(db.students.length, n + 1, 'Số học viên');
      throws(() => R.saveMaster(db, ENR, 'courses', null, { code: 'X', name: 'X', level: 1, fee: 1000, sessions: 24 }), /không có quyền/);
    }],
    ['POL-01', 'Hủy đăng ký giữa chừng: hoàn tiền = đã đóng − giá trị buổi đã học, ghi sổ số dư', () => {
      const { db, c } = active(); R.sessions(db, c.id).slice(0, 6).forEach((s) => { s.held = true; });
      const e = R.confirmed(db, c.id)[0];
      R.approve(db, S, R.createRequest(db, ENR, 'cancel', { enrollmentId: e.id }, 'chuyển nhà').id);
      eq(R.by(db, 'enrollments', e.id).status, 'Đã hủy'); eq(R.by(db, 'students', e.studentId).balance, Math.round(e.fee * 18 / 24), 'Số dư');
      eq(db.ledger.length, 1, 'Số dòng sổ số dư'); eq(db.ledger[0].amount, Math.round(e.fee * 18 / 24), 'Số tiền ghi sổ');
    }],
    ['POL-02', 'Hủy đăng ký ở lớp chưa khai giảng: hoàn đủ học phí đã đóng', () => {
      const db = fresh(), c = mkClass(db); fill(db, c, 1, true); const e = db.enrollments[0];
      R.approve(db, S, R.createRequest(db, ENR, 'cancel', { enrollmentId: e.id }, 'đổi ý').id);
      eq(R.by(db, 'students', e.studentId).balance, e.fee, 'Số dư');
    }],
    ['POL-03', 'Chuyển lớp sau khi đã học dở: chỉ chuyển phần tiền chưa dùng cho buổi đã học', () => {
      const { db, c } = active(), b = mkClass(db, { branch: 'br2', s: { roomId: 'br2r1', teacherId: 'gv3' } });
      R.sessions(db, c.id).slice(0, 12).forEach((s) => { s.held = true; });
      const e = R.confirmed(db, c.id)[0];
      R.approve(db, S, R.createRequest(db, ENR, 'transfer', { enrollmentId: e.id, toClassId: b.id }, 'đổi chi nhánh').id);
      const n = db.enrollments.find((x) => x.transferredFrom === e.id);
      eq(R.paid(db, n.id), e.fee / 2, 'Tiền chuyển sang'); eq(R.due(db, n), e.fee / 2, 'Còn phải đóng ở lớp mới');
    }],
    ['POL-04', 'Bảo lưu khi mới đóng một phần: tiền giữ lại = đã đóng − giá trị buổi đã học (không âm)', () => {
      const db = fresh(), c = mkClass(db); fill(db, c, CFG.minStudents - 1); fill(db, c, 1, false, 200);
      const e = db.enrollments[db.enrollments.length - 1]; R.addPayment(db, ACC, e.id, { amount: e.fee / 2, method: 'Tiền mặt' });
      R.confirmOpen(db, S, c.id); R.sessions(db, c.id).slice(0, 12).forEach((s) => { s.held = true; });
      R.approve(db, S, R.createRequest(db, ENR, 'reserve', { enrollmentId: e.id }, 'bận').id); eq(db.reservations[0].credit, 0, 'Tiền giữ lại');
    }],
    ['POL-05', 'Hủy đăng ký / bảo lưu / chuyển lớp: các buổi học bù đã xin tự hủy', () => {
      const { db, c: a } = active(), b = mkClass(db, { branch: 'br2', s: { roomId: 'br2r1', teacherId: 'gv3' } }); fill(db, b, CFG.minStudents, true, 100); R.confirmOpen(db, S, b.id);
      const e = R.confirmed(db, a.id)[0], s1 = R.sessions(db, a.id)[0]; s1.held = true;
      db.attendance.push({ id: 'a1', sessionId: s1.id, enrollmentId: e.id, studentId: e.studentId, status: 'Vắng' });
      const tg = R.sessions(db, b.id)[0]; tg.date = U.addDays(U.today(), 2);
      const mk = R.createRequest(db, ENR, 'makeup', { enrollmentId: e.id, missedSessionId: s1.id, targetSessionId: tg.id }, 'x'); R.approve(db, S, mk.id);
      R.approve(db, S, R.createRequest(db, ENR, 'cancel', { enrollmentId: e.id }, 'x').id);
      eq(R.by(db, 'requests', mk.id).status, 'Đã hủy', 'Yêu cầu học bù');
    }],
    ['POL-06', 'Học bù giữ chỗ ngay khi gửi yêu cầu (yêu cầu đang chờ cũng chiếm chỗ)', () => {
      const { db, c: a } = active(), b = mkClass(db, { branch: 'br2', s: { roomId: 'br2r1', teacherId: 'gv3' } });
      fill(db, b, CFG.minStudents, true, 100); R.confirmOpen(db, S, b.id);
      const tg = R.sessions(db, b.id)[0]; tg.date = U.addDays(U.today(), 2); R.by(db, 'rooms', 'br2r1').capacity = CFG.minStudents + 1; // còn đúng 1 chỗ
      const [e1, e2] = R.confirmed(db, a.id), s1 = R.sessions(db, a.id)[0]; s1.held = true;
      [e1, e2].forEach((e) => db.attendance.push({ id: 'a' + e.id, sessionId: s1.id, enrollmentId: e.id, studentId: e.studentId, status: 'Vắng' }));
      R.createRequest(db, ENR, 'makeup', { enrollmentId: e1.id, missedSessionId: s1.id, targetSessionId: tg.id }, 'x'); // đang chờ duyệt
      throws(() => R.createRequest(db, ENR, 'makeup', { enrollmentId: e2.id, missedSessionId: s1.id, targetSessionId: tg.id }, 'x'), /hết chỗ/);
    }],
    ['LEDGER', 'Hoàn tiền từ số dư: không vượt số dư, ghi sổ, chỉ kế toán/quản lý', () => {
      const db = fresh(); R._balance(db, 'hv1', 2000000, 'Thử', '', 'x');
      throws(() => R.refundBalance(db, ACC, 'hv1', { amount: 3000000, method: 'Tiền mặt' }), /vượt quá/);
      throws(() => R.refundBalance(db, ACC, 'hv1', { amount: 1000, method: 'Bitcoin' }), /Hình thức/);
      throws(() => R.refundBalance(db, ENR, 'hv1', { amount: 1000, method: 'Tiền mặt' }), /không có quyền/);
      R.refundBalance(db, ACC, 'hv1', { amount: 500000, method: 'Chuyển khoản', note: 'hoàn' });
      eq(R.by(db, 'students', 'hv1').balance, 1500000, 'Số dư'); eq(db.ledger.length, 2, 'Số dòng sổ'); eq(db.ledger[1].balanceAfter, 1500000, 'Số dư sau');
    }],
    ['VOID', 'Hủy phiếu thu: giữ lịch sử, trả lại số dư, đăng ký quay về Chờ đóng phí nếu dưới 50%', () => {
      const db = fresh(), c = mkClass(db); fill(db, c, 1, false); const e = db.enrollments[0], cur = () => R.by(db, 'enrollments', e.id);
      const p = R.addPayment(db, ACC, e.id, { amount: e.fee / 2, method: 'Tiền mặt' }); eq(cur().status, 'Đã xác nhận');
      throws(() => R.voidPayment(db, ACC, p.id, ''), /lý do/); R.voidPayment(db, ACC, p.id, 'Nhập nhầm');
      eq(cur().status, 'Chờ đóng phí'); eq(R.paid(db, e.id), 0, 'Đã đóng'); eq(db.payments.length, 1, 'Phiếu vẫn được giữ');
      throws(() => R.voidPayment(db, ACC, p.id, 'x'), /đã bị hủy/);
      R._balance(db, e.studentId, 1000000, 'Thử', '', 'x'); const q = R.addPayment(db, ACC, e.id, { amount: 1000000, method: 'Số dư' }); eq(R.by(db, 'students', e.studentId).balance, 0);
      R.voidPayment(db, ACC, q.id, 'Nhầm'); eq(R.by(db, 'students', e.studentId).balance, 1000000, 'Số dư được trả lại');
    }],
    ['RESCHED', 'Đổi một buổi học: lưu lịch sử; từ chối khi trùng giáo viên/học viên, buổi đã học, ngày quá khứ', () => {
      const db = fresh(), a = mkClass(db), b = mkClass(db, { course: 'co3', branch: 'br2', s: { roomId: 'br2r1', teacherId: 'gv3', start: '20:00', end: '21:30' } });
      db.students.push({ id: 'h', code: 'H', name: 'H', level: 'A1', balance: 0, status: 'Hoạt động' }); R.enroll(db, ENR, 'h', a.id); R.enroll(db, ENR, 'h', b.id);
      const s = R.sessions(db, a.id)[3], d = U.addDays(s.date, 1), ok = { date: d, start: '18:00', end: '19:30', roomId: 'br1r1', teacherId: 'gv1', reason: 'GV bận' };
      throws(() => R.rescheduleSession(db, S, s.id, { ...ok, reason: '' }), /lý do/);
      throws(() => R.rescheduleSession(db, S, s.id, { ...ok, date: '2020-01-01' }), /đã qua/);
      const day = R.sessions(db, b.id)[0].date;
      throws(() => R.rescheduleSession(db, S, s.id, { ...ok, date: day, start: '20:00', end: '21:30', roomId: 'br1r2', teacherId: 'gv3' }), /giáo viên/);
      throws(() => R.rescheduleSession(db, S, s.id, { ...ok, date: day, start: '20:30', end: '21:30', roomId: 'br1r2', teacherId: 'gv2' }), /trùng lịch/);
      R.rescheduleSession(db, S, s.id, ok); const cur = R.by(db, 'sessions', s.id); eq(cur.date, d, 'Ngày mới'); eq(cur.history.length, 1, 'Lịch sử đổi');
      cur.held = true; throws(() => R.rescheduleSession(db, S, s.id, ok), /đã diễn ra/);
    }],
    ['HOLD', 'Giữ chỗ hết hạn: đăng ký chưa đóng đủ ở lớp chưa khai giảng quá 7 ngày tự hủy; lớp đang học thì không', () => {
      const db = fresh(), c = mkClass(db); fill(db, c, 2, false);
      db.enrollments[0].createdAt = U.addDays(U.today(), -(CFG.holdDays + 1)); eq(R.expireHolds(db), 1, 'Số đăng ký hết hạn');
      eq(db.enrollments[0].status, 'Đã hủy'); eq(db.enrollments[1].status, 'Chờ đóng phí');
      const { db: d2, c: c2 } = active(); fill(d2, c2, 1, false, 300); d2.enrollments[d2.enrollments.length - 1].createdAt = U.addDays(U.today(), -30);
      eq(R.expireHolds(d2), 0, 'Lớp đang học không bị hủy giữ chỗ');
    }],
    ['ATT-EDIT', 'Sửa điểm danh cũ: giáo viên chỉ trong 7 ngày; quản lý sau đó phải ghi lý do; lưu lịch sử thay đổi', () => {
      const { db, c } = active(); db.enrollments.forEach((e) => { e.createdAt = U.addDays(U.today(), -90); });
      const sid = R.sessions(db, c.id)[0].id; R.by(db, 'sessions', sid).date = U.addDays(U.today(), -1);
      const all = (st) => R.attendees(db, sid).map((a) => ({ enrollmentId: a.e.id, status: st }));
      R.markAttendance(db, TCH, sid, all('Có mặt')); R.by(db, 'sessions', sid).date = U.addDays(U.today(), -(CFG.attendanceEditDays + 3));
      throws(() => R.markAttendance(db, TCH, sid, all('Vắng')), /quá \d+ ngày/);
      throws(() => R.markAttendance(db, S, sid, all('Vắng')), /lý do/);
      R.markAttendance(db, S, sid, all('Vắng'), 'Nhập nhầm ban đầu');
      const rec = db.attendance.find((x) => x.sessionId === sid); eq(rec.status, 'Vắng'); eq(rec.history.length, 1, 'Lịch sử sửa'); eq(rec.history[0].reason, 'Nhập nhầm ban đầu');
    }],
    ['TERM', 'Đợt đào tạo phải kéo dài đúng 3 tháng', () => {
      const db = fresh(), base = { code: 'Q9-30', name: 'Đợt thử', start: '2030-01-01' };
      throws(() => R.saveMaster(db, S, 'terms', null, { ...base, end: '2030-04-01' }), /đúng 3 tháng/);
      R.saveMaster(db, S, 'terms', null, { ...base, end: '2030-03-31' }); eq(db.terms.length, 3, 'Số đợt');
    }],
    ['AUDIT', 'Nhật ký thao tác ghi ai đã đổi gì (giá trị trước/sau)', () => {
      const db = fresh(), snap = () => JSON.parse(JSON.stringify(db));
      let b = snap(); R.createClass(db, S, { courseId: 'co2', branchId: 'br1', termId: db.terms[1].id });
      const e1 = recordAudit(db, b, S, 'Tạo lớp'); eq(e1.summary.some((x) => x.includes('Lớp: +1')), true, 'Tóm tắt thêm lớp'); eq(e1.by, S.name);
      b = snap(); R.by(db, 'students', 'hv1').name = 'Tên mới';
      const e2 = recordAudit(db, b, S, 'Sửa học viên'); eq(e2.details[0].fields.name[1], 'Tên mới', 'Giá trị sau'); eq(e2.details[0].fields.name[0] !== 'Tên mới', true, 'Giá trị trước');
      eq(recordAudit(db, snap(), S, 'Không đổi gì'), null, 'Không ghi khi không có thay đổi'); eq(db.audit.length, 2, 'Số mục nhật ký');
    }],
    ['PWD', 'Tự đổi mật khẩu: phải đúng mật khẩu cũ, mới ≥ 6 ký tự và khác mật khẩu cũ', () => {
      const db = fresh(), u = db.users.find((x) => x.role === 'teacher');
      throws(() => R.changePassword(db, u, { current: 'sai', next: 'abcdef' }), /hiện tại không đúng/);
      throws(() => R.changePassword(db, u, { current: u.password, next: '123' }), /tối thiểu 6/);
      throws(() => R.changePassword(db, u, { current: u.password, next: u.password }), /khác/);
      R.changePassword(db, u, { current: u.password, next: 'matkhau-moi' }); eq(R.by(db, 'users', u.id).password, 'matkhau-moi', 'Mật khẩu mới');
    }],
    ['PWD', 'Nhật ký không để lộ mật khẩu khi đổi mật khẩu', () => {
      const db = fresh(), u = db.users[0], b = JSON.parse(JSON.stringify(db));
      R.changePassword(db, u, { current: u.password, next: 'BiMat-12345' });
      const e = recordAudit(db, b, u, 'Đổi mật khẩu'); eq(JSON.stringify(e).includes('BiMat-12345'), false, 'Lộ mật khẩu mới'); eq(JSON.stringify(e).includes(b.users[0].password), false, 'Lộ mật khẩu cũ');
    }],
    ['VN', 'Đọc số tiền thành chữ', () => {
      eq(vnWords(3600000), 'Ba triệu sáu trăm nghìn đồng'); eq(vnWords(119600000), 'Một trăm mười chín triệu sáu trăm nghìn đồng');
      eq(vnWords(1050000), 'Một triệu không trăm năm mươi nghìn đồng'); eq(vnWords(1005000), 'Một triệu không trăm lẻ năm nghìn đồng');
      eq(vnWords(25000), 'Hai mươi lăm nghìn đồng'); eq(vnWords(21000), 'Hai mươi mốt nghìn đồng'); eq(vnWords(15), 'Mười lăm đồng'); eq(vnWords(0), 'Không đồng');
      eq(vnWords(2500000000), 'Hai tỷ năm trăm triệu đồng');
    }],
    ['HW', 'Giáo viên nhập điểm BTVN 0–10; sai thang điểm bị từ chối; để trống = xóa điểm', () => {
      const { db, c } = active(), ss = past(db, c, 1)[0], ens = R.attendees(db, ss.id);
      const mark = (hw, who = TCH) => R.markAttendance(db, who, ss.id, ens.map(({ e }, i) => ({ enrollmentId: e.id, status: 'Có mặt', hw: i === 0 ? hw : undefined })));
      throws(() => mark('11'), /từ 0 đến 10/); throws(() => mark('-1'), /từ 0 đến 10/); throws(() => mark('abc'), /từ 0 đến 10/);
      mark('8,5'); const rec = () => db.attendance.find((x) => x.sessionId === ss.id && x.enrollmentId === ens[0].e.id);
      eq(rec().hw, 8.5, 'Điểm nhập'); mark(undefined); eq(rec().hw, 8.5, 'Không đụng tới điểm khi không gửi'); mark(''); eq(rec().hw, null, 'Xóa điểm');
    }],
    ['HW', 'Giáo viên chỉ nhập điểm cho buổi mình dạy', () => {
      const { db, c } = active(), ss = past(db, c, 1)[0], ens = R.attendees(db, ss.id);
      throws(() => R.markAttendance(db, { ...TCH, teacherId: 'gv2' }, ss.id, ens.map(({ e }) => ({ enrollmentId: e.id, status: 'Có mặt', hw: 9 }))), /phụ trách/);
    }],
    ['HW', 'Thống kê ca dạy: chỉ tính buổi đã điểm danh; buổi đã qua chưa điểm danh báo là chưa nhập', () => {
      const { db, c } = active(), list = past(db, c, 3);
      const before = R.teacherStats(db, 'gv1'); eq(before.taught, 0, 'Chưa dạy ca nào'); eq(before.pending, list.length, 'Buổi đã qua chưa điểm danh');
      const s0 = list[0]; R.markAttendance(db, TCH, s0.id, R.attendees(db, s0.id).map(({ e }) => ({ enrollmentId: e.id, status: 'Có mặt' })));
      const st = R.teacherStats(db, 'gv1'); eq(st.taught, 1, 'Đã dạy 1 ca'); eq(st.pending, list.length - 1, 'Còn chưa điểm danh'); eq(st.byClass[0].taught, 1, 'Theo lớp');
      eq(R.teacherStats(db, 'gv2').taught, 0, 'Giáo viên khác không bị tính');
    }],
    ['HW', 'Bảng điểm: trung bình BTVN, chuyên cần; giáo viên chỉ xem lớp mình', () => {
      const { db, c } = active(), ss = past(db, c, 2);
      ss.forEach((s, i) => R.markAttendance(db, TCH, s.id, R.attendees(db, s.id).map(({ e }, j) => ({ enrollmentId: e.id, status: j === 0 && i === 1 ? 'Vắng' : 'Có mặt', hw: j === 0 ? [6, 9][i] : undefined }))));
      const sh = R.scoreSheet(db, TCH, c.id), r0 = sh.rows.find((r) => r.graded === 2);
      eq(r0.avg, 7.5, 'Điểm TB'); eq(sh.heldCount, 2, 'Số buổi đã dạy'); eq(r0.present + r0.absent, 2, 'Có mặt + vắng'); eq(typeof sh.classRate, 'number', 'Chuyên cần lớp');
      throws(() => R.scoreSheet(db, { ...TCH, teacherId: 'gv2' }, c.id), /không có quyền/); throws(() => R.scoreSheet(db, ACC, c.id), /quyền/);
    }],
    ['CC', 'Chấm công giáo viên: chỉ Quản lý xác nhận; phải đã điểm danh; từ chối cần lý do', () => {
      const { db, c } = active(), l = past(db, c, 2), mark = (s) => R.markAttendance(db, TCH, s.id, R.attendees(db, s.id).map(({ e }) => ({ enrollmentId: e.id, status: 'Có mặt' })));
      throws(() => R.confirmSessions(db, S, [l[0].id], 'Đã xác nhận'), /chưa được điểm danh/);
      mark(l[0]); mark(l[1]);
      throws(() => R.confirmSessions(db, TCH, [l[0].id], 'Đã xác nhận'), /quyền/); throws(() => R.confirmSessions(db, ACC, [l[0].id], 'Đã xác nhận'), /quyền/);
      throws(() => R.confirmSessions(db, S, [l[0].id], 'Từ chối', ' '), /lý do/); throws(() => R.confirmSessions(db, S, [], 'Đã xác nhận'), /Chưa chọn/);
      R.confirmSessions(db, S, [l[0].id], 'Đã xác nhận'); R.confirmSessions(db, S, [l[1].id], 'Từ chối', 'Không có mặt tại trung tâm');
      const st = R.teacherStats(db, 'gv1'); eq(st.taught, 2, 'Đã dạy'); eq(st.confirmed, 1, 'Đã xác nhận'); eq(st.rejected, 1, 'Bị từ chối'); eq(st.awaiting, 0, 'Chờ');
      eq(R.by(db, 'sessions', l[0].id).confirm.by, S.name, 'Người xác nhận');
    }],
    ['CC', 'Giáo viên sửa điểm danh sau khi đã xác nhận thì ca quay về trạng thái chờ xác nhận; sửa điểm BTVN thì không', () => {
      const { db, c } = active(), l = past(db, c, 1)[0], ents = (st, hw) => R.attendees(db, l.id).map(({ e }) => ({ enrollmentId: e.id, status: st, hw }));
      R.markAttendance(db, TCH, l.id, ents('Có mặt')); R.confirmSessions(db, S, [l.id], 'Đã xác nhận');
      R.markAttendance(db, TCH, l.id, ents('Có mặt', 9)); eq(R.by(db, 'sessions', l.id).confirm.status, 'Đã xác nhận', 'Sửa điểm BTVN không hủy xác nhận');
      R.markAttendance(db, TCH, l.id, ents('Vắng')); eq(R.by(db, 'sessions', l.id).confirm, undefined, 'Sửa điểm danh hủy xác nhận'); eq(R.teacherStats(db, 'gv1').awaiting, 1, 'Quay về chờ');
    }],
    ['CC', 'Bảng chấm công theo tháng thống kê đúng từng giáo viên', () => {
      const { db, c } = active(), l = past(db, c, 3), m = U.addDays(U.today(), -1).slice(0, 7); l.forEach((x) => { x.date = U.addDays(U.today(), -1); });
      R.markAttendance(db, TCH, l[0].id, R.attendees(db, l[0].id).map(({ e }) => ({ enrollmentId: e.id, status: 'Có mặt' }))); R.confirmSessions(db, S, [l[0].id], 'Đã xác nhận');
      const r = R.timekeeping(db, { month: m }).rows.find((x) => x.teacher.id === 'gv1');
      eq(r.taught, 1, 'Đã dạy'); eq(r.confirmed, 1, 'Đã xác nhận'); eq(r.missing, 2, 'Chưa điểm danh'); eq(R.timekeeping(db, { month: m }).rows.some((x) => x.teacher.id === 'gv2'), false, 'GV không có ca bị ẩn');
    }],
    ['IMP', 'Nhập học viên hàng loạt: nhận cột không dấu, đổi ngày, thêm số 0 đầu, báo lỗi từng dòng, bỏ qua dòng lỗi', () => {
      const db = fresh(), n0 = db.students.length;
      const rows = [['ho ten', 'ngay sinh', 'sdt', 'email', 'trinh do'],
        ['Nguyễn Mới Một', '17/05/2010', '912345670', 'a@b.vn', 'a2'], ['Lê Mới Hai', 40315, '0912345671', '', ''], ['', '', '0912345672'], ['Trần Mới Ba', '2011-02-30', '0912345673'], ['Phạm Mới Bốn', '', '12'], [], ['Vũ Mới Năm', '', '0912345674', 'khong-hop-le']];
      const plan = R.studentImportPlan(db, rows); eq(plan.map((p) => p.state).join(), 'ok,ok,error,error,error,error', 'Trạng thái từng dòng');
      eq(plan[0].raw.dob, '2010-05-17', 'Đổi dd/mm/yyyy'); eq(plan[0].raw.phone, '0912345670', 'Thêm số 0 đầu'); eq(plan[0].raw.level, 'A2', 'Trình độ in hoa'); eq(plan[1].raw.dob, '2010-05-17', 'Ngày kiểu số của Excel'); eq(plan[1].raw.level, 'A1', 'Mặc định A1');
      eq(plan[2].line, 4, 'Số dòng đúng với Excel'); eq(db.students.length, n0, 'Xem trước không ghi dữ liệu');
      eq(R.importStudents(db, S, rows), 'Đã nhập 2 học viên, bỏ qua 4 dòng lỗi'); eq(db.students.length, n0 + 2, 'Đã thêm 2'); eq(new Set(db.students.map((x) => x.code)).size, db.students.length, 'Mã không trùng');
    }],
    ['IMP', 'Nhập học viên: trùng số điện thoại chỉ cảnh báo; thiếu cột/không đúng quyền/rỗng bị từ chối', () => {
      const db = fresh(), ph = db.students[0].phone;
      const plan = R.studentImportPlan(db, [['Họ tên', 'Ngày sinh', 'Điện thoại'], ['Em Của An', '2012-01-01', ph], ['Em Hai', '2013-01-01', ph]]); eq(plan[0].state, 'warn', 'Trùng điện thoại'); eq(plan[1].state, 'warn', 'Trùng trong tệp');
      throws(() => R.studentImportPlan(db, [['Tên lạ', 'SDT'], ['x', '1']]), /Họ tên/); throws(() => R.studentImportPlan(db, [['Họ tên']]), /không có dòng/);
      throws(() => R.importStudents(db, TCH, [['Họ tên', 'Điện thoại'], ['A B', '0912345679']]), /quyền/); throws(() => R.importStudents(db, S, [['Họ tên', 'Điện thoại'], ['', '']]), /không có dòng/);
      throws(() => R.importStudents(db, S, [['Họ tên', 'Điện thoại'], ['', '0912345679']]), /Không có dòng nào hợp lệ/);
    }],
    ['TODO', 'Việc cần làm: buổi chưa điểm danh, ca chờ xác nhận – giáo viên chỉ thấy việc của mình; quản lý thấy ca chờ xác nhận', () => {
      const { db, c } = active(), l = past(db, c, 3), get = (u, k) => R.todo(db, u).find((x) => x.key === k);
      eq(get(TCH, 'att').count, 3, 'GV: 3 buổi chưa điểm danh'); eq(get({ ...TCH, teacherId: 'gv2' }, 'att'), undefined, 'GV khác không có việc này'); eq(get(S, 'att').count, 3, 'QL thấy cả'); eq(get(ACC, 'att'), undefined, 'Kế toán không có');
      eq(get(TCH, 'att').tone, 'rose', 'Buổi đã qua là mức đỏ');
      R.markAttendance(db, TCH, l[0].id, R.attendees(db, l[0].id).map(({ e }) => ({ enrollmentId: e.id, status: 'Có mặt' })));
      eq(get(TCH, 'att').count, 2, 'Giảm sau khi điểm danh'); eq(get(S, 'conf').count, 1, 'QL: 1 ca chờ xác nhận'); eq(get(TCH, 'conf'), undefined, 'GV không thấy mục xác nhận');
      R.confirmSessions(db, S, [l[0].id], 'Đã xác nhận'); eq(get(S, 'conf'), undefined, 'Hết sau khi xác nhận');
    }],
    ['TODO', 'Việc cần làm: học viên vắng liên tiếp từ 3 buổi; có mặt xen kẽ thì không tính', () => {
      const { db, c } = active(), l = past(db, c, 4), ens = R.attendees(db, l[0].id), target = ens[0].e.id;
      const mark = (s, st) => R.markAttendance(db, TCH, s.id, R.attendees(db, s.id).map(({ e }) => ({ enrollmentId: e.id, status: e.id === target ? st : 'Có mặt' })));
      ['Vắng', 'Vắng'].forEach((st, i) => mark(l[i], st)); eq(R.absentStreak(db, ens[0].e), 2, 'Mới vắng 2'); eq(R.todo(db, S).find((x) => x.key === 'abs'), undefined, 'Chưa đủ ngưỡng');
      mark(l[2], 'Vắng'); eq(R.absentStreak(db, ens[0].e), 3, 'Vắng 3'); const it = R.todo(db, S).find((x) => x.key === 'abs'); eq(it.count, 1, 'Cảnh báo 1 học viên'); eq(it.items[0].text.includes('vắng 3 buổi'), true, 'Nội dung');
      eq(R.todo(db, TCH).some((x) => x.key === 'abs'), true, 'GV của lớp thấy'); eq(R.todo(db, { ...TCH, teacherId: 'gv2' }).some((x) => x.key === 'abs'), false, 'GV lớp khác không thấy');
      mark(l[3], 'Có mặt'); eq(R.absentStreak(db, ens[0].e), 0, 'Có mặt thì hết chuỗi'); eq(R.todo(db, S).find((x) => x.key === 'abs'), undefined, 'Hết cảnh báo');
    }],
    ['TODO', 'Việc cần làm: nợ học phí cho kế toán; lớp thiếu sĩ số sắp khai giảng; khách mới chưa liên hệ cho ghi danh; đã xử lý thì mất', () => {
      const db = Seed.build(); const open = db.classes.find((c) => c.status === 'Mở đăng ký');
      const lowCls = db.classes.filter((c) => c.status === 'Mở đăng ký'); lowCls.forEach((c) => { c.startDate = U.addDays(U.today(), 5); });
      const low = R.todo(db, ENR).find((x) => x.key === 'low'); eq(!!open, true, 'Có lớp mở đăng ký trong dữ liệu mẫu'); eq(!!low && low.count > 0, true, 'Có lớp thiếu sĩ số');
      eq(low.tone, 'rose', 'Khai giảng ≤ 7 ngày là mức đỏ'); eq(R.todo(db, ACC).find((x) => x.key === 'low'), undefined, 'Kế toán không có mục lớp');
      eq(R.todo(db, ENR).find((x) => x.key === 'lead').count, db.leads.filter((l) => l.status === 'Mới').length, 'Khách mới'); eq(R.todo(db, ACC).find((x) => x.key === 'lead'), undefined, 'Kế toán không thấy khách');
      const dueE = db.enrollments.find((e) => e.status === 'Đã xác nhận' && R.due(db, e) > 0 && ['Đang học', 'Kết thúc'].includes(R.by(db, 'classes', e.classId).status));
      if (dueE) { const d = R.todo(db, ACC).find((x) => x.key === 'debt'); eq(d.count > 0, true, 'Kế toán thấy nợ'); R.addPayment(db, ACC, dueE.id, { amount: R.due(db, dueE), method: 'Tiền mặt', note: '' }); const d2 = R.todo(db, ACC).find((x) => x.key === 'debt'); eq((d2 ? d2.count : 0) < d.count, true, 'Giảm sau khi thu đủ'); }
      eq(R.todo(db, null).length, 0, 'Chưa đăng nhập thì rỗng');
    }],
    ['REM', 'Nhận xét: giáo viên chỉ nhận xét học viên lớp mình; tối đa 600 ký tự; để trống = xóa', () => {
      const { db, c } = active(), e = R.confirmed(db, c.id)[0], gv2 = { ...TCH, teacherId: 'gv2' };
      eq(typeof R.saveRemark(db, TCH, e.id, '  Chăm chỉ, cần luyện nghe thêm  '), 'string', 'Lưu được'); eq(e.remark.text, 'Chăm chỉ, cần luyện nghe thêm', 'Cắt khoảng trắng'); eq(e.remark.by, TCH.name, 'Ghi người nhận xét');
      throws(() => R.saveRemark(db, gv2, e.id, 'x'), /lớp mình phụ trách/); throws(() => R.saveRemark(db, ACC, e.id, 'x'), /quyền/); throws(() => R.saveRemark(db, ENR, e.id, 'x'), /quyền/);
      throws(() => R.saveRemark(db, TCH, e.id, 'a'.repeat(601)), /tối đa 600/); eq(R.by(db, 'enrollments', e.id).remark.text, 'Chăm chỉ, cần luyện nghe thêm', 'Lỗi thì giữ nguyên');
      R.saveRemark(db, S, e.id, ''); eq(R.by(db, 'enrollments', e.id).remark, undefined, 'Xóa nhận xét');
      R.by(db, 'enrollments', e.id).status = 'Đã hủy'; throws(() => R.saveRemark(db, TCH, e.id, 'x'), /đang theo học/);
    }],
    ['REM', 'Phiếu kết quả: đúng số liệu chuyên cần/BTVN/nhận xét; giáo viên lớp khác không in được', () => {
      const { db, c } = active(), l = past(db, c, 2), e = R.attendees(db, l[0].id)[0].e;
      l.forEach((s, i) => R.markAttendance(db, TCH, s.id, R.attendees(db, s.id).map(({ e: x }) => ({ enrollmentId: x.id, status: x.id === e.id && i === 1 ? 'Vắng' : 'Có mặt', hw: x.id === e.id ? [7, 9][i] : undefined }))));
      R.saveRemark(db, TCH, e.id, 'Tiến bộ tốt'); const d = R.resultSlip(db, TCH, e.id);
      eq(d.row.present, 1, 'Có mặt'); eq(d.row.absent, 1, 'Vắng'); eq(d.row.rate, 50, 'Chuyên cần'); eq(d.row.avg, 8, 'Điểm TB'); eq(d.remark.text, 'Tiến bộ tốt', 'Nhận xét'); eq(d.cert.ok, false, 'Lớp đang học chưa có chứng nhận');
      throws(() => R.resultSlip(db, { ...TCH, teacherId: 'gv2' }, e.id), /không có quyền/); throws(() => R.resultSlip(db, ACC, e.id), /quyền/);
    }],
    ['REM', 'Giấy chứng nhận: chỉ quản lý; lớp phải kết thúc, học viên Hoàn thành, chuyên cần ≥ 80%', () => {
      const { db, c } = active(), l = past(db, c, 5), ens = R.attendees(db, l[0].id).map((x) => x.e), good = ens[0], bad = ens[1];
      l.forEach((s, i) => R.markAttendance(db, TCH, s.id, R.attendees(db, s.id).map(({ e }) => ({ enrollmentId: e.id, status: e.id === bad.id && i < 3 ? 'Vắng' : 'Có mặt' }))));
      throws(() => R.certificate(db, S, good.id), /Lớp chưa kết thúc/); throws(() => R.certificate(db, TCH, good.id), /quyền/);
      R.finishClass(db, S, c.id, 'Kết thúc sớm để kiểm thử');
      const cert = R.certificate(db, S, good.id); eq(cert.no, `CN-${c.code}-${R.by(db, 'students', good.studentId).code}`, 'Số chứng nhận'); eq(cert.row.rate, 100, 'Chuyên cần 100%');
      throws(() => R.certificate(db, S, bad.id), /Chuyên cần 40%/); throws(() => R.certificate(db, ACC, good.id), /quyền/);
    }],
    ['DISC', 'Giảm học phí: theo % hoặc số tiền, chỉ Quản lý, cần lý do, không vượt giá, không thấp hơn số đã đóng', () => {
      const db = fresh(), c = mkClass(db); fill(db, c, 1, false); const id = db.enrollments[0].id, E = () => R.by(db, 'enrollments', id), list = E().fee;
      throws(() => R.setDiscount(db, ACC, id, { kind: 'pct', value: 10, reason: 'x y z' }), /quyền/); throws(() => R.setDiscount(db, ENR, id, { kind: 'pct', value: 10, reason: 'x y z' }), /quyền/);
      throws(() => R.setDiscount(db, S, id, { kind: 'pct', value: 10, reason: '' }), /lý do/); throws(() => R.setDiscount(db, S, id, { kind: 'pct', value: 101, reason: 'học bổng' }), /tối đa 100/);
      throws(() => R.setDiscount(db, S, id, { kind: 'pct', value: 12.5, reason: 'học bổng' }), /số nguyên/); throws(() => R.setDiscount(db, S, id, { kind: 'amt', value: list + 1, reason: 'học bổng' }), /vượt học phí niêm yết/);
      throws(() => R.setDiscount(db, S, id, { kind: 'amt', value: -5, reason: 'học bổng' }), /không âm/); throws(() => R.setDiscount(db, S, id, { kind: 'xx', value: 5, reason: 'học bổng' }), /hình thức/);
      R.setDiscount(db, S, id, { kind: 'pct', value: 20, reason: 'Học bổng đầu vào' }); eq(E().fee, list * 0.8, 'Học phí sau giảm 20%'); eq(E().listFee, list, 'Giữ giá niêm yết'); eq(E().discount.by, S.name, 'Ghi người duyệt');
      R.setDiscount(db, S, id, { kind: 'amt', value: 500000, reason: 'Anh em ruột' }); eq(E().fee, list - 500000, 'Đổi sang giảm theo số tiền tính từ giá niêm yết');
      R.addPayment(db, ACC, id, { amount: E().fee, method: 'Tiền mặt' }); eq(R.due(db, E()), 0, 'Đóng đủ theo giá đã giảm'); eq(E().status, 'Đã xác nhận', 'Được xác nhận chỗ');
      throws(() => R.setDiscount(db, S, id, { kind: 'pct', value: 90, reason: 'thử' }), /đã đóng .* nhiều hơn học phí sau giảm/);
      R.setDiscount(db, S, id, { kind: 'amt', value: 0 }); eq(E().fee, list, 'Bỏ giảm giá về giá niêm yết'); eq(E().discount, undefined, 'Xóa thông tin giảm'); throws(() => R.setDiscount(db, S, id, { kind: 'amt', value: 0 }), /chưa có giảm/);
    }],
    ['DISC', 'Giảm học phí giúp đủ 50% để được xác nhận chỗ; bỏ giảm thì quay lại Chờ đóng phí nếu lớp chưa mở', () => {
      const db = fresh(), c = mkClass(db); fill(db, c, 1, false); const id = db.enrollments[0].id, E = () => R.by(db, 'enrollments', id), list = E().fee;
      R.addPayment(db, ACC, id, { amount: Math.round(list * 0.4), method: 'Tiền mặt' }); eq(E().status, 'Chờ đóng phí', 'Mới đóng 40%');
      R.setDiscount(db, S, id, { kind: 'pct', value: 20, reason: 'Khuyến mãi' }); eq(E().status, 'Đã xác nhận', '40% giá gốc = 50% giá đã giảm');
      R.setDiscount(db, S, id, { kind: 'amt', value: 0 }); eq(E().status, 'Chờ đóng phí', 'Bỏ giảm: lại dưới 50%');
    }],
    ['DISC', 'Chuyển lớp giữ nguyên tỷ lệ giảm; xóa kế hoạch chia đợt khi đổi học phí', () => {
      const db = fresh(), a = mkClass(db, { course: 'co5' }), b = mkClass(db, { course: 'co6', s: { roomId: 'br1r2', teacherId: 'gv3' } });
      fill(db, a, 1, false); const e = db.enrollments[0]; R.setDiscount(db, S, e.id, { kind: 'pct', value: 10, reason: 'Học bổng' });
      R.setPlan(db, ACC, e.id, [{ due: U.addDays(U.today(), 5), amount: R.by(db, 'enrollments', e.id).fee }]); eq(R.by(db, 'enrollments', e.id).plan.length, 1, 'Có kế hoạch');
      R.setDiscount(db, S, e.id, { kind: 'pct', value: 20, reason: 'Đổi mức' }); eq(R.by(db, 'enrollments', e.id).plan, undefined, 'Đổi học phí thì xóa kế hoạch cũ');
      R.addPayment(db, ACC, e.id, { amount: R.by(db, 'enrollments', e.id).fee, method: 'Tiền mặt' });
      R.approve(db, S, R.createRequest(db, ENR, 'transfer', { enrollmentId: e.id, toClassId: b.id }, 'nâng cấp').id);
      const n = db.enrollments.find((x) => x.transferredFrom === e.id); eq(n.fee, Math.round(6200000 * 0.8), 'Học phí lớp mới vẫn giảm 20%'); eq(n.listFee, 6200000, 'Giá niêm yết lớp mới'); eq(n.discount.amount, 6200000 - n.fee, 'Số tiền giảm tính lại');
      eq(R.due(db, n), n.fee - Math.round(4900000 * 0.8), 'Còn phải đóng = chênh lệch sau giảm');
    }],
    ['INST', 'Chia đợt: tổng phải đúng bằng học phí, hạn tăng dần, tối đa 12 đợt; chỉ Kế toán/Quản lý', () => {
      const db = fresh(), c = mkClass(db); fill(db, c, 1, false); const e = db.enrollments[0], d = (n) => U.addDays(U.today(), n), fee = e.fee;
      throws(() => R.setPlan(db, ENR, e.id, [{ due: d(5), amount: fee }]), /quyền/); throws(() => R.setPlan(db, TCH, e.id, [{ due: d(5), amount: fee }]), /quyền/);
      throws(() => R.setPlan(db, ACC, e.id, [{ due: d(5), amount: fee - 1 }]), /thiếu 1 ₫/); throws(() => R.setPlan(db, ACC, e.id, [{ due: d(5), amount: fee + 100 }]), /thừa/);
      throws(() => R.setPlan(db, ACC, e.id, [{ due: '2026-02-30', amount: fee }]), /ngày hạn/); throws(() => R.setPlan(db, ACC, e.id, [{ due: d(5), amount: 0 }, { due: d(9), amount: fee }]), /lớn hơn 0/);
      throws(() => R.setPlan(db, ACC, e.id, [{ due: d(9), amount: fee / 2 }, { due: d(5), amount: fee / 2 }]), /sau hoặc cùng ngày/);
      throws(() => R.setPlan(db, ACC, e.id, Array.from({ length: 13 }, (_, i) => ({ due: d(i), amount: 1 }))), /Tối đa 12/); throws(() => R.setPlan(db, ACC, e.id, []), /chưa có kế hoạch/);
      R.setPlan(db, ACC, e.id, [{ due: d(5), amount: fee / 2 }, { due: d(30), amount: fee / 2 }]); eq(R.planStatus(db, R.by(db, 'enrollments', e.id)).length, 2, 'Lập được 2 đợt');
      R.setPlan(db, S, e.id, []); eq(R.by(db, 'enrollments', e.id).plan, undefined, 'Xóa kế hoạch');
    }],
    ['INST', 'Chia đợt: trạng thái từng đợt theo tổng tiền đã đóng; quá hạn/sắp đến hạn vào việc cần làm và biến mất khi đóng đủ', () => {
      const db = fresh(), c = mkClass(db); fill(db, c, 1, false); const e = db.enrollments[0], d = (n) => U.addDays(U.today(), n), fee = e.fee, third = Math.round(fee / 3);
      R.setPlan(db, ACC, e.id, [{ due: d(-10), amount: third }, { due: d(2), amount: third }, { due: d(40), amount: fee - 2 * third }]);
      let ps = R.planStatus(db, e).map((x) => x.state).join(); eq(ps, 'Quá hạn,Sắp đến hạn,Chưa đến hạn', 'Trạng thái ban đầu');
      const todo = (k) => R.todo(db, ACC).find((x) => x.key === k); eq(todo('inst').count, 2, 'Nhắc 2 đợt'); eq(todo('inst').tone, 'rose', 'Có đợt quá hạn là mức đỏ'); eq(R.todo(db, TCH).find((x) => x.key === 'inst'), undefined, 'GV không thấy');
      R.addPayment(db, ACC, e.id, { amount: third, method: 'Tiền mặt' }); ps = R.planStatus(db, e).map((x) => x.state).join(); eq(ps, 'Đã đóng,Sắp đến hạn,Chưa đến hạn', 'Đóng xong đợt 1'); eq(todo('inst').count, 1, 'Còn 1 đợt cần nhắc'); eq(todo('inst').tone, 'amber', 'Hết quá hạn');
      R.addPayment(db, ACC, e.id, { amount: third, method: 'Chuyển khoản' }); eq(todo('inst'), undefined, 'Đợt 2 đã đóng đủ thì hết nhắc');
      eq(R.planStatus(db, e)[2].short, fee - 2 * third, 'Đợt 3 còn thiếu đúng số tiền');
    }],
    ['SHIFT', 'Dời lịch hàng loạt: các buổi trong kỳ nghỉ chuyển sang cuối khóa, đúng thứ, số buổi giữ nguyên, đánh số lại, ghi lịch sử', () => {
      const db = fresh(), c = mkClass(db), before = R.sessions(db, c.id).length, last0 = R.sessions(db, c.id).map((x) => x.date).sort().pop(), from = '2027-02-01', to = '2027-02-14';
      const inR = R.sessions(db, c.id).filter((x) => x.date >= from && x.date <= to).length; eq(inR > 0, true, 'Có buổi trong kỳ nghỉ');
      const prev = R.bulkShiftPlan(db, S, { from, to, reason: 'Nghỉ Tết' }); eq(prev.plan.length, inR, 'Xem trước đúng số buổi'); eq(prev.classes, 1, 'Xem trước 1 lớp');
      const snap = JSON.stringify(db); R.bulkShiftPlan(db, S, { from, to, reason: 'Nghỉ Tết' }); eq(JSON.stringify(db), snap, 'Xem trước không đổi dữ liệu');
      throws(() => R.bulkShift(db, ENR, { from, to, reason: 'x' }), /quyền/); throws(() => R.bulkShift(db, TCH, { from, to, reason: 'x' }), /quyền/);
      const msg = R.bulkShift(db, S, { from, to, reason: 'Nghỉ Tết' }); eq(msg.startsWith(`Đã dời ${inR} buổi của 1 lớp`), true, 'Thông báo: ' + msg);
      const ss = R.sessions(db, c.id); eq(ss.length, before, 'Số buổi giữ nguyên'); eq(ss.some((x) => x.date >= from && x.date <= to), false, 'Không còn buổi trong kỳ nghỉ');
      eq(ss.every((x) => [2, 4].includes(U.dow(x.date))), true, 'Vẫn đúng thứ 3, thứ 5'); eq(ss.map((x) => x.date).slice().sort().join() === ss.map((x) => x.date).join(), true, 'Đánh số lại theo thứ tự ngày'); eq(ss.map((x) => x.no).join(), ss.map((_, i) => i + 1).join(), 'Số buổi liên tục');
      eq(R.by(db, 'classes', c.id).endDate > last0, true, 'Lớp kết thúc muộn hơn'); eq(ss.filter((x) => x.history && x.history.length).length, inR, 'Ghi lịch sử'); eq(ss.find((x) => x.history).history[0].reason.includes('Nghỉ Tết'), true, 'Lý do trong lịch sử');
      throws(() => R.bulkShift(db, S, { from, to, reason: 'Nghỉ Tết' }), /Không có buổi học nào/);
    }],
    ['SHIFT', 'Dời lịch hàng loạt: kiểm tra đầu vào; lọc theo chi nhánh/lớp; tránh trùng phòng–giáo viên với lớp khác', () => {
      const db = fresh(), a = mkClass(db), b = mkClass(db, { branch: 'br2', s: { roomId: 'br2r1', teacherId: 'gv3' } }), from = '2027-02-01', to = '2027-02-14';
      throws(() => R.bulkShift(db, S, { from: 'abc', to, reason: 'x' }), /không hợp lệ/); throws(() => R.bulkShift(db, S, { from: to, to: from, reason: 'x' }), /sau hoặc cùng ngày/);
      throws(() => R.bulkShift(db, S, { from: U.addDays(U.today(), -1), to, reason: 'x' }), /quá khứ/); throws(() => R.bulkShift(db, S, { from, to: '2027-06-01', reason: 'x' }), /tối đa 60/); throws(() => R.bulkShift(db, S, { from, to, reason: '  ' }), /lý do/);
      throws(() => R.bulkShift(db, S, { from, to, reason: 'x', branchId: 'zzz' }), /chi nhánh/);
      const bBefore = JSON.stringify(R.sessions(db, b.id).map((x) => x.date)); R.bulkShift(db, S, { from, to, reason: 'Nghỉ lễ', branchId: 'br1' });
      eq(JSON.stringify(R.sessions(db, b.id).map((x) => x.date)), bBefore, 'Lớp chi nhánh khác không bị dời'); eq(R.sessions(db, a.id).some((x) => x.date >= from && x.date <= to), false, 'Lớp chi nhánh 1 đã dời');
      // lớp thứ ba cùng phòng + giáo viên, bắt đầu ngay sau khi lớp a kết thúc: các buổi dời của a phải né lịch của lớp này
      const db2 = fresh(), a2 = mkClass(db2, { open: false }); const L = R.sessions(db2, a2.id).map((x) => x.date).sort().pop();
      const startB = U.addDays(L, 1); if (startB <= db2.terms[1].end) {
        const b2 = R.createClass(db2, S, { courseId: 'co2', branchId: 'br1', termId: db2.terms[1].id }); R.setSchedule(db2, S, b2.id, sched(db2, { startDate: startB })); R.openRegistration(db2, S, b2.id); R.openRegistration(db2, S, a2.id);
        R.bulkShift(db2, S, { from, to, reason: 'Nghỉ Tết', classId: a2.id });
        const moved = R.sessions(db2, a2.id); eq(moved.every((x) => R.resourceConflicts(db2, [x], x.roomId, x.teacherId, null, x.id).length === 0), true, 'Không trùng phòng/giáo viên với lớp khác');
      }
    }],
    ['LOCK', 'Khóa đăng nhập: sai 5 lần thì khóa 5 phút, hết giờ tự mở, đăng nhập đúng xóa bộ đếm', () => {
      const mem = {}, st = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } }, L = makeLockout(st), t0 = 1_000_000;
      eq(L.status('quanly', t0).locked, false, 'Ban đầu không khóa');
      for (let i = 1; i < MAX_USER; i++) { const r = L.fail('QuanLy ', t0 + i); eq(r.locked, false, `Lần ${i} chưa khóa`); eq(r.left, MAX_USER - i, 'Số lần còn lại'); }
      const r = L.fail('quanly', t0 + 10); eq(r.locked, true, 'Lần 5 bị khóa'); eq(r.secs, LOCK_MS / 1000, 'Khóa 5 phút'); eq(L.status('  QUANLY', t0 + 20).locked, true, 'Không phân biệt hoa thường/khoảng trắng');
      eq(L.status('ghidanh', t0 + 20).locked, false, 'Tài khoản khác không bị ảnh hưởng'); eq(L.status('quanly', t0 + 10 + LOCK_MS - 1000).locked, true, 'Gần hết giờ vẫn khóa'); eq(L.status('quanly', t0 + 10 + LOCK_MS + 1).locked, false, 'Hết giờ tự mở');
      const r2 = L.fail('quanly', t0 + 10 + LOCK_MS + 5); eq(r2.locked, false, 'Sau khi mở, đếm lại từ đầu'); eq(r2.left, MAX_USER - 1, 'Còn 4 lần');
      L.ok('quanly'); eq(L.fail('quanly', t0 + 20 + LOCK_MS).left, MAX_USER - 1, 'Đăng nhập đúng xóa bộ đếm');
    }],
    ['LOCK', 'Khóa đăng nhập: đổi tên liên tục để né vẫn bị khóa toàn trình duyệt; dữ liệu hỏng không làm lỗi', () => {
      const mem = {}, st = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } }, L = makeLockout(st), t0 = 5_000_000;
      let last; for (let i = 0; i < MAX_ALL; i++) last = L.fail('user' + i, t0 + i * 1000); eq(last.locked, true, 'Sai 15 lần với tên khác nhau là bị khóa'); eq(L.status('chua-tung-sai', t0 + 20_000).locked, true, 'Khóa áp dụng cho mọi tên');
      eq(L.status('abc', t0 + WINDOW_MS + LOCK_MS + 1).locked, false, 'Hết hạn thì mở');
      mem.abc_center_login_fail_react = '{hỏng'; eq(L.status('abc', t0).locked, false, 'Dữ liệu hỏng thì coi như chưa khóa'); eq(typeof L.fail('abc', t0).left, 'number', 'Vẫn ghi nhận được lần sai');
      eq(makeLockout(null).status('abc').locked, false, 'Không có bộ nhớ thì không khóa nhưng không lỗi'); eq(makeLockout(null).fail('abc').locked, false, 'Không có bộ nhớ: fail không ném lỗi');
    }],
    ['OPS', 'Thu chi & lãi lỗ: chỉ tính phiếu "Thu" chưa hủy, trừ hoàn tiền và khoản chi; kiểm tra dữ liệu chi', () => {
      const { db } = active(); R.migrate(db);
      const revenue = db.payments.filter((p) => p.type === 'Thu' && !p.voided).reduce((t, p) => t + p.amount, 0);
      R.addExpense(db, ACC, { date: U.today(), category: 'Thuê mặt bằng', amount: 20000000, branchId: 'br1', note: 'Tiền nhà' });
      R.addExpense(db, S, { date: U.today(), category: 'Marketing, quảng cáo', amount: 5000000 });
      throws(() => R.addExpense(db, ENR, { date: U.today(), category: 'Khác', amount: 1, note: 'x' }), /quyền/);
      throws(() => R.addExpense(db, ACC, { date: U.addDays(U.today(), 1), category: 'Khác', amount: 1, note: 'x' }), /tương lai/);
      throws(() => R.addExpense(db, ACC, { date: U.today(), category: 'Khác', amount: 100 }), /nội dung/);
      throws(() => R.addExpense(db, ACC, { date: U.today(), category: 'Thuê mặt bằng', amount: -5 }), /lớn hơn 0/);
      let r = R.pnl(db, {}); eq(r.revenue, revenue, 'Doanh thu'); eq(r.spent, 25000000, 'Tổng chi'); eq(r.profit, revenue - 25000000, 'Lãi');
      eq(R.pnl(db, { branchId: 'br1' }).spent, 20000000, 'Lọc chi nhánh không gồm chi chung');
      eq(R.pnl(db, { branchId: 'br2' }).revenue, 0, 'Chi nhánh khác không có thu');
      throws(() => R.deleteExpense(db, ACC, db.expenses[0].id, ''), /lý do/);
      R.deleteExpense(db, ACC, db.expenses[0].id, 'Ghi trùng'); eq(R.pnl(db, {}).spent, 5000000, 'Khoản chi đã hủy không tính');
    }],
    ['OPS', 'Chủ trung tâm chỉ xem: không có quyền ghi nào, nhưng xem được các trang', () => {
      const db = fresh(), O = { id: 'o', name: 'Chủ', role: 'owner' };
      ['master', 'klass', 'approve', 'student', 'enroll', 'request', 'lead', 'discount', 'pay', 'attend', 'finance', 'remind'].forEach((a) => eq(R.can(O, a), false, 'Không có quyền ' + a));
      eq(R.canView(O, 'finance'), true, 'Xem được thu chi'); eq(R.readOnly(O), true, 'Là tài khoản chỉ xem'); eq(R.readOnly(S), false, 'Quản lý không phải chỉ xem');
      throws(() => R.addExpense(db, O, { date: U.today(), category: 'Thuê mặt bằng', amount: 1 }), /quyền/);
      throws(() => R.saveMaster(db, O, 'branches', null, { code: 'XX', name: 'X', address: 'X', phone: '0912345678' }), /quyền/);
      R.saveUser(db, S, null, { name: 'Chủ TT', username: 'chutt', role: 'owner', password: '123456' }); eq(db.users.some((u) => u.role === 'owner'), true, 'Tạo được tài khoản chủ trung tâm');
    }],
    ['OPS', 'Điểm thi đầu vào / cuối kỳ: kiểm tra giá trị, quyền theo lớp, tính tiến bộ', () => {
      const { db, c } = active(), id = R.live(db, c.id)[0].id, E = () => R.by(db, 'enrollments', id), e = { id }; // lỗi → CSDL được khôi phục thành đối tượng mới, nên luôn đọc lại
      R.saveExamScores(db, S, e.id, { entry: '5,5', final: '6.5' }); eq(E().entryScore, 5.5, 'Dấu phẩy thập phân'); eq(R.examGain(E()), 1, 'Tiến bộ');
      throws(() => R.saveExamScores(db, S, e.id, { entry: 'abc', final: '' }), /không hợp lệ/); eq(E().entryScore, 5.5, 'Lỗi thì giữ nguyên');
      throws(() => R.saveExamScores(db, S, e.id, { entry: '101', final: '' }), /không hợp lệ/);
      R.saveExamScores(db, S, e.id, { entry: '', final: '7' }); eq(E().entryScore, null, 'Xóa được điểm'); eq(R.examGain(E()), null, 'Thiếu điểm thì chưa tính tiến bộ');
      throws(() => R.saveExamScores(db, { ...TCH, teacherId: 'gv5' }, e.id, { entry: '5', final: '' }), /quyền/);
      throws(() => R.saveExamScores(db, ACC, e.id, { entry: '5', final: '' }), /quyền/);
    }],
    ['OPS', 'Nhắc phụ huynh: nợ học phí, vắng liên tiếp; ưu tiên số phụ huynh; đánh dấu đã nhắc', () => {
      const { db, c } = active(), list0 = R.reminders(db); eq(list0.length, 0, 'Lớp đóng đủ, chưa vắng thì không có gì để nhắc');
      const e = R.live(db, c.id)[0], st = R.by(db, 'students', e.studentId); st.parentName = 'Lan'; st.parentPhone = '0988000111';
      db.payments.filter((p) => p.enrollmentId === e.id).forEach((p) => { p.amount = Math.round(e.fee / 2); });
      const fee = R.reminders(db, { center: 'ABC', hotline: '0900' }).find((x) => x.type === 'fee' && x.e.id === e.id);
      eq(!!fee, true, 'Có nhắc học phí'); eq(fee.phone, '0988000111', 'Gửi số phụ huynh'); eq(/anh\/chị Lan/.test(fee.text) && /0900/.test(fee.text), true, 'Tin có tên phụ huynh và hotline');
      past(db, c, CFG.absentAlert); R.sessions(db, c.id).slice(0, CFG.absentAlert).forEach((x) => { x.held = true; db.attendance.push({ id: U.id('at'), sessionId: x.id, enrollmentId: e.id, studentId: e.studentId, status: 'Vắng' }); });
      eq(R.reminders(db).some((x) => x.type === 'absent' && x.e.id === e.id), true, 'Có nhắc vắng liên tiếp');
      throws(() => R.markReminded(db, TCH, fee.key, 'Zalo'), /quyền/);
      R.markReminded(db, ENR, fee.key, 'Zalo'); const again = R.reminders(db).find((x) => x.key === fee.key);
      eq(again.done.channel, 'Zalo', 'Đã đánh dấu'); eq(R.reminders(db).at(-1).key === fee.key || R.reminders(db).filter((x) => !x.done).every((x) => x.key !== fee.key), true, 'Tin đã nhắc xếp sau');
    }],
    ['WEB', 'Dữ liệu website chỉ có thông tin công khai; ẩn số 0; nhập khách từ Google Sheets không trùng', () => {
      const db = Seed.build(), d = publicData(db), txt = JSON.stringify(d);
      eq(d.classes.every((c) => c.seats >= 0 && c.seats <= CFG.maxStudents), true, 'Số chỗ trống hợp lệ');
      eq(/password|123456|enrollmentId|studentId/.test(txt) || db.students.some((x) => txt.includes(x.name) || txt.includes(x.phone)), false, 'Không lộ mật khẩu, học viên');
      eq(d.teachers.some((t) => 'phone' in t || 'email' in t), false, 'Không lộ điện thoại/email giáo viên');
      const rows = [['Thời gian', 'Họ tên', 'Điện thoại', 'Nhu cầu', 'Khóa học', 'Cơ sở', 'Lớp quan tâm', 'Ghi chú'],
        ['11/12/2026 09:00:00', 'Nguyễn A', '+84 912 345 678', 'Học thử miễn phí', 'IELTS Foundation 5.0', 'ABC Cầu Giấy', '', 'gọi sau 18h'],
        ['2026-12-11', 'Trần B', '0987654321', '', '', '', 'A1-CG', ''], ['', 'Sai', '123', '', '', '', '', ''], ['', '', '', '', '', '', '', '']];
      const r1 = parseLeadRows(rows, db); eq(r1.add.length, 2, 'Nhập 2 khách'); eq(r1.errors.length, 1, '1 dòng lỗi'); eq(r1.add[0].phone, '0912345678', 'Chuẩn hóa +84'); eq(r1.add[0].createdAt, '2026-12-11', 'Đọc ngày dd/mm/yyyy');
      eq(/A1-CG/.test(r1.add[1].note), true, 'Ghi lớp quan tâm'); db.leads.push(...r1.add);
      const r2 = parseLeadRows(rows, db); eq(r2.add.length, 0, 'Nhập lại không trùng'); eq(r2.dup, 2, 'Báo số dòng đã có');
      let bad = false; try { parseLeadRows([['A', 'B']], db); } catch { bad = true; } eq(bad, true, 'Thiếu cột điện thoại thì báo lỗi');
    }],
  ];

  function run() {
    return cases.map(([ref, name, fn]) => {
      try { fn(); return { ref, name, ok: true }; } catch (e) { return { ref, name, ok: false, err: e.message }; }
    });
  }
  return { run, cases };
})();
export { Tests };
