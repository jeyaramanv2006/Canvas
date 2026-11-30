import React, { useEffect, useRef } from 'react';

/**
 * TopographicBackground (Particle Wave Background)
 * - Used for all logged-in screens across all roles
 */
export default function TopographicBackground({ dimmed = false }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const x = c.getContext('2d', { alpha: false });
    if (!x) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let w = 0;
    let h = 0;
    let dpr = 1;
    let raf = 0;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = window.innerWidth;
      h = window.innerHeight;
      c.width = w * dpr;
      c.height = h * dpr;
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function draw(ms = 0) {
      const t = reduce.matches ? 0 : ms * 0.00022;
      x.fillStyle = '#111315';
      x.fillRect(0, 0, w, h);

      const spacing = Math.max(12, Math.min(17, w / 85));
      const cols = Math.ceil(w / spacing);
      const rows = Math.ceil(h / spacing);

      for (let j = -2; j <= rows + 2; j++) {
        for (let i = -2; i <= cols + 2; i++) {
          const px = i * spacing;
          const py = j * spacing;
          const a = Math.sin(px * 0.006 + t + py * 0.002);
          const b = Math.cos(px * 0.003 - py * 0.008 - t * 0.8);
          const ridge = Math.exp(
            -Math.pow(
              (py - h * (0.43 + 0.13 * Math.sin(px * 0.004 + t))) /
                Math.max(35, h * 0.12),
              2
            )
          );
          const wave = Math.sin(py * 0.014 + px * 0.006 + 3 * a + 2 * b + t * 2);
          const lift = Math.pow(Math.max(0, wave), 5) * 0.65 + ridge * 0.45;
          const alpha = Math.min(0.42, 0.035 + lift * 0.3);
          const r = 1.05 + lift * 1.05;
          const gold = Math.max(0, Math.sin(px * 0.002 + py * 0.001 + t));
          x.fillStyle =
            gold > 0.72
              ? `rgba(220,166,67,${alpha * 0.8})`
              : `rgba(156,165,168,${alpha})`;
          x.beginPath();
          x.arc(px, py + wave * 7, r, 0, Math.PI * 2);
          x.fill();
        }
      }

      if (!reduce.matches) {
        raf = requestAnimationFrame(draw);
      }
    }

    const onReduceChange = () => {
      cancelAnimationFrame(raf);
      draw();
    };

    window.addEventListener('resize', resize, { passive: true });
    reduce.addEventListener?.('change', onReduceChange);
    resize();
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      reduce.removeEventListener?.('change', onReduceChange);
    };
  }, []);

  return (
    <div
      className="fixed inset-0 -z-10 pointer-events-none overflow-hidden bg-[#111315] transition-opacity duration-300"
      style={{ opacity: dimmed ? 0.65 : 1 }}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
}
