import { U } from './rules.js';

export const by = (db, col, id) => db[col].find((x) => x.id === id) || {};
export const vnd = U.vnd;
export const dmy = U.dmy;
export const ROLE = { manager: 'Quản lý đào tạo', enroll: 'Nhân viên ghi danh', accountant: 'Kế toán', teacher: 'Giáo viên' };
export const TYPE = { reserve: 'Bảo lưu', transfer: 'Chuyển lớp', makeup: 'Học bù', cancel: 'Hủy đăng ký' };
export const canViewClass = (user) => !!user && ['manager', 'enroll'].includes(user.role); // vai trò có trang Lớp học
export const cx = (...a) => a.filter(Boolean).join(' ');

export const reqDesc = (db, r) => {
  const d = r.data, e = by(db, 'enrollments', d.enrollmentId), c = by(db, 'classes', e.classId);
  if (r.type === 'reserve') return `Bảo lưu lớp ${c.code}`;
  if (r.type === 'transfer') return `${c.code} → ${by(db, 'classes', d.toClassId).code}`;
  if (r.type === 'cancel') return `Hủy đăng ký lớp ${c.code}`;
  const m = by(db, 'sessions', d.missedSessionId), t = by(db, 'sessions', d.targetSessionId);
  return `Vắng buổi ${m.no} (${dmy(m.date)}) → học bù lớp ${by(db, 'classes', t.classId).code} ngày ${dmy(t.date)}`;
};
export const enLabel = (db, e) => `${by(db, 'students', e.studentId).name} – ${by(db, 'classes', e.classId).code}`;

/* Đọc số tiền thành chữ tiếng Việt: 3600000 -> "Ba triệu sáu trăm nghìn đồng" */
export const vnWords = (n) => {
  n = Math.round(Number(n) || 0);
  if (n === 0) return 'Không đồng';
  const D = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'], UNIT = ['', ' nghìn', ' triệu', ' tỷ'];
  const three = (x, full) => {
    const h = Math.floor(x / 100), t = Math.floor((x % 100) / 10), u = x % 10, o = [];
    if (h > 0 || full) o.push(D[h] + ' trăm');
    if (t > 1) { o.push(D[t] + ' mươi'); o.push(u === 1 ? 'mốt' : u === 5 ? 'lăm' : u ? D[u] : ''); }
    else if (t === 1) { o.push('mười'); o.push(u === 5 ? 'lăm' : u ? D[u] : ''); }
    else if (u > 0) { if (h > 0 || full) o.push('lẻ'); o.push(D[u]); }
    return o.filter(Boolean).join(' ');
  };
  const g = []; for (let x = n; x > 0; x = Math.floor(x / 1000)) g.push(x % 1000);
  const parts = [];
  for (let i = g.length - 1; i >= 0; i--) {
    if (!g[i]) continue;
    parts.push(three(g[i], i < g.length - 1) + (UNIT[i] ?? ''));
  }
  const t = parts.join(' ').replace(/\s+/g, ' ').trim();
  return t.charAt(0).toUpperCase() + t.slice(1) + ' đồng';
};

/* Tải bảng dữ liệu thành tệp CSV (mở được bằng Excel, giữ tiếng Việt) */
export const downloadCsv = (name, rows) => {
  const csv = '\ufeff' + rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = name; a.click(); URL.revokeObjectURL(a.href);
};

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* Mở cửa sổ in biên lai thu học phí (khổ A5) */
export const printReceipt = (db, p) => {
  const st = by(db, 'students', p.studentId), en = by(db, 'enrollments', p.enrollmentId), cl = by(db, 'classes', en.classId), co = by(db, 'courses', cl.courseId);
  const w = window.open('', '_blank', 'width=720,height=900'); if (!w) return false;
  w.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Biên lai ${esc(p.no)}</title><style>
    @page{size:A5;margin:12mm} body{font-family:Arial,Helvetica,sans-serif;color:#102a43;margin:0;padding:8px}
    h1{font-size:20px;margin:0}.c{text-align:center}.sub{color:#486581;font-size:12px}
    h2{text-align:center;font-size:18px;margin:18px 0 2px;letter-spacing:.5px}table{width:100%;border-collapse:collapse;margin-top:12px;font-size:14px}
    td{padding:7px 4px;border-bottom:1px dashed #bcccdc;vertical-align:top}td:first-child{color:#486581;width:34%}
    .amt{font-size:20px;font-weight:bold}.sig{display:flex;justify-content:space-between;margin-top:34px;text-align:center;font-size:13px}.sig div{width:44%}
    .void{color:#c0392b;text-align:center;font-weight:bold;border:2px solid #c0392b;padding:4px;margin-top:10px}
  </style></head><body>
    <div class="c"><h1>ABC English Center</h1><div class="sub">Trung tâm tiếng Anh ABC</div></div>
    <h2>BIÊN LAI THU HỌC PHÍ</h2><div class="c sub">Số: <b>${esc(p.no)}</b> · Ngày ${esc(dmy(p.date))}</div>
    ${p.voided ? `<div class="void">PHIẾU ĐÃ HỦY – ${esc(p.voidReason)}</div>` : ''}
    <table>
      <tr><td>Học viên</td><td><b>${esc(st.name)}</b> (${esc(st.code)})</td></tr>
      <tr><td>Lớp</td><td>${esc(cl.code)}${co.name ? ' – ' + esc(co.name) : ''}</td></tr>
      <tr><td>Hình thức</td><td>${esc(p.method)}</td></tr>
      <tr><td>Số tiền</td><td class="amt">${esc(vnd(p.amount))}</td></tr>
      <tr><td>Bằng chữ</td><td><i>${esc(vnWords(p.amount))}</i></td></tr>
      ${p.note ? `<tr><td>Ghi chú</td><td>${esc(p.note)}</td></tr>` : ''}
    </table>
    <div class="sig"><div>Người nộp tiền<br><span class="sub">(Ký, ghi rõ họ tên)</span></div><div>Người thu<br><b style="display:block;margin-top:44px">${esc(p.by)}</b></div></div>
    <script>addEventListener('load',()=>setTimeout(()=>print(),200))<\/script></body></html>`);
  w.document.close(); return true;
};
