import { useEffect, useRef, useState } from 'react';

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Hiện dần khi cuộn tới */
export function Reveal({ children, delay = 0, className = '', as: Tag = 'div' }) {
  const ref = useRef(null), [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el || reduced() || !('IntersectionObserver' in window)) { setOn(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }, { threshold: 0.12 });
    io.observe(el); return () => io.disconnect();
  }, []);
  return <Tag ref={ref} style={{ transitionDelay: `${delay}ms` }} className={`transition duration-700 ease-out ${on ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'} ${className}`}>{children}</Tag>;
}

/* Số chạy từ 0 lên giá trị đích khi cuộn tới */
export function CountUp({ to = 0, format, ms = 1100 }) {
  const ref = useRef(null), [n, setN] = useState(reduced() ? to : 0), [seen, setSeen] = useState(reduced());
  useEffect(() => {
    const el = ref.current;
    if (seen || !el || !('IntersectionObserver' in window)) { setSeen(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { threshold: 0.3 });
    io.observe(el); return () => io.disconnect();
  }, [seen]);
  useEffect(() => {
    if (!seen) return;
    if (reduced()) { setN(to); return; }
    let raf, t0;
    const step = (t) => {
      t0 ??= t;
      const p = Math.min(1, (t - t0) / ms);
      setN(Math.round(to * (1 - (1 - p) ** 4)));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, ms, seen]);
  return <span ref={ref}>{format ? format(n) : n}</span>;
}

/* Thẻ nghiêng 3D theo con trỏ chuột */
export function Tilt({ children, className = '', max = 8 }) {
  const ref = useRef(null);
  const move = (e) => {
    const el = ref.current; if (!el || reduced()) return;
    const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(900px) rotateY(${x * max}deg) rotateX(${-y * max}deg)`;
  };
  const leave = () => { if (ref.current) ref.current.style.transform = ''; };
  return <div ref={ref} onPointerMove={move} onPointerLeave={leave} className={`transition-transform duration-300 ease-out will-change-transform ${className}`}>{children}</div>;
}

/* Vệt sáng đi theo con trỏ trên các thẻ .abc-spot */
export function useSpotlight() {
  useEffect(() => {
    if (reduced()) return;
    const f = (e) => {
      const el = e.target.closest?.('.abc-spot'); if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`); el.style.setProperty('--my', `${e.clientY - r.top}px`);
    };
    addEventListener('pointermove', f, { passive: true });
    return () => removeEventListener('pointermove', f);
  }, []);
}

/* Thanh tiến độ cuộn trang ở mép trên */
export function ScrollProgress() {
  const [p, setP] = useState(0);
  useEffect(() => {
    const f = () => { const h = document.documentElement.scrollHeight - innerHeight; setP(h > 0 ? scrollY / h : 0); };
    f(); addEventListener('scroll', f, { passive: true }); addEventListener('resize', f);
    return () => { removeEventListener('scroll', f); removeEventListener('resize', f); };
  }, []);
  return <div aria-hidden className="fixed inset-x-0 top-0 z-50 h-1 origin-left bg-gradient-to-r from-[#ff654f] via-[#f7b731] to-[#4fb3a8]" style={{ transform: `scaleX(${p})` }} />;
}

/* Nút lên đầu trang */
export function BackToTop() {
  const s = useScrolled(700);
  return <button type="button" aria-label="Lên đầu trang" onClick={() => scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' })} className={`fixed bottom-6 right-6 z-40 grid size-12 cursor-pointer place-items-center rounded-full bg-[#102a43] text-xl text-white shadow-xl shadow-[#102a43]/30 transition duration-300 hover:-translate-y-1 hover:bg-[#ff654f] ${s ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0'}`}>↑</button>;
}

/* Dải chữ chạy ngang */
export function Marquee({ items }) {
  const row = items.concat(items);
  return <div className="abc-marquee" aria-hidden><div className="abc-marquee-track">{row.concat(row).map((t, i) => <span key={i} className="abc-marquee-item"><i />{t}</span>)}</div></div>;
}

export function useScrolled(px = 12) {
  const [s, setS] = useState(false);
  useEffect(() => {
    const f = () => setS(scrollY > px);
    f();
    addEventListener('scroll', f, { passive: true });
    return () => removeEventListener('scroll', f);
  }, [px]);
  return s;
}

/* Ánh sáng nền bay bổng nhẹ nhàng tạo cảm giác tươi mới, hiện đại */
export function AmbientAura() {
  if (reduced()) return null;
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute -top-32 -left-32 size-96 rounded-full bg-blue-400/10 blur-3xl animate-float" />
      <div className="absolute top-1/3 -right-32 size-80 rounded-full bg-amber-400/10 blur-3xl animate-float" style={{ animationDelay: '2s' }} />
      <div className="absolute -bottom-32 left-1/3 size-96 rounded-full bg-teal-400/10 blur-3xl animate-float" style={{ animationDelay: '1s' }} />
    </div>
  );
}

/* Pháo giấy rực rỡ khi hoàn tất thao tác quan trọng */
export function confetti() {
  if (reduced()) return;
  const colors = ['#ff654f', '#f7b731', '#4fb3a8', '#102a43', '#ff8671', '#fad06a'], box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:120;overflow:hidden';
  for (let i = 0; i < 48; i++) {
    const p = document.createElement('i'),
      x = 50 + (Math.random() - 0.5) * 35,
      dx = (Math.random() - 0.5) * 600,
      dy = 180 + Math.random() * 420;
    p.style.cssText = `position:absolute;left:${x}%;top:50%;width:${6 + Math.random() * 4}px;height:${10 + Math.random() * 6}px;background:${colors[i % colors.length]};border-radius:2px`;
    p.animate(
      [
        { transform: 'translate(0,0) rotate(0)', opacity: 1 },
        { transform: `translate(${dx}px,${-dy * 0.7}px) rotate(${Math.random() * 400}deg)`, opacity: 1, offset: 0.35 },
        { transform: `translate(${dx * 1.3}px,${dy}px) rotate(${Math.random() * 800}deg)`, opacity: 0 }
      ],
      { duration: 1400 + Math.random() * 700, easing: 'cubic-bezier(.2,.8,.3,1)' }
    );
    box.appendChild(p);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 2200);
}
