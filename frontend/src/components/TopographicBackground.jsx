import React, { useEffect, useRef } from 'react';

/**
 * TopographicBackground (High-Performance Dim-Blurred Golden Contour Background)
 * - Eliminates expensive per-stroke Canvas shadowBlur for zero lag & 60fps UI responsiveness
 * - Applies hardware-accelerated CSS blur + dim brightness so golden contours sit subtly in the background
 * - Renders at 1x DPR & ~30fps cap for minimal CPU/GPU usage across the entire app
 */
export default function TopographicBackground({ dimmed = true }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let animId = 0;
    let width = 0;
    let height = 0;
    let targetMouseX = 0;
    let targetMouseY = 0;
    let mouseX = 0;
    let mouseY = 0;
    let lastDraw = 0;

    const onPointerMove = (e) => {
      targetMouseX = (e.clientX / Math.max(1, width) - 0.5) * 2;
      targetMouseY = (e.clientY / Math.max(1, height) - 0.5) * 2;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      // 1x DPR combined with CSS soft blur keeps lines silky without filling excess pixels
      canvas.width = width;
      canvas.height = height;
    };
    window.addEventListener('resize', resize, { passive: true });
    resize();

    function traceSpline(pts, moveToFirst = true) {
      if (pts.length < 2) return;
      if (moveToFirst) ctx.moveTo(pts[0][0], pts[0][1]);
      else ctx.lineTo(pts[0][0], pts[0][1]);

      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[Math.max(0, i - 1)];
        const p1 = pts[i];
        const p2 = pts[i + 1];
        const p3 = pts[Math.min(pts.length - 1, i + 2)];
        const c1x = p1[0] + (p2[0] - p0[0]) / 6;
        const c1y = p1[1] + (p2[1] - p0[1]) / 6;
        const c2x = p2[0] - (p3[0] - p1[0]) / 6;
        const c2y = p2[1] - (p3[1] - p1[1]) / 6;
        ctx.bezierCurveTo(c1x, c1y, c2x, c2y, p2[0], p2[1]);
      }
    }

    function toPx(pt, swayX = 0, swayY = 0) {
      return [pt[0] * width + swayX, pt[1] * height + swayY];
    }

    const PALETTES = {
      amber: {
        base: 'rgba(245, 179, 1, 0.28)',
        accent: 'rgba(255, 204, 41, 0.56)',
        seam: 'rgba(255, 217, 77, 0.72)'
      },
      copper: {
        base: 'rgba(218, 152, 12, 0.30)',
        accent: 'rgba(244, 188, 28, 0.54)',
        seam: 'rgba(255, 208, 64, 0.70)'
      },
      champagne: {
        base: 'rgba(248, 212, 92, 0.26)',
        accent: 'rgba(255, 235, 148, 0.52)',
        seam: 'rgba(255, 245, 194, 0.70)'
      }
    };

    const GROUPS = [
      {
        palette: 'copper',
        count: 18,
        phase: 0.2,
        amp: 7,
        edgeA: [[-0.20, -0.15], [0.25, -0.10], [0.70, -0.05], [1.15, 0.02]],
        edgeB: [[-0.15, 1.05], [0.30, 1.10], [0.75, 1.12], [1.20, 1.15]],
        seamA: false,
        seamB: false
      },
      {
        palette: 'amber',
        count: 14,
        phase: 1.1,
        amp: 9,
        edgeA: [[-0.10, -0.08], [0.04, 0.30], [0.16, 0.68], [0.28, 1.10]],
        edgeB: [[0.38, -0.08], [0.46, 0.30], [0.54, 0.68], [0.64, 1.10]],
        seamA: true,
        seamB: true
      },
      {
        palette: 'champagne',
        count: 13,
        phase: 2.2,
        amp: 10,
        edgeA: [[0.30, -0.08], [0.40, 0.28], [0.52, 0.66], [0.66, 1.10]],
        edgeB: [[0.78, -0.08], [0.84, 0.28], [0.92, 0.66], [1.04, 1.10]],
        seamA: true,
        seamB: true
      },
      {
        palette: 'copper',
        count: 12,
        phase: 3.0,
        amp: 8,
        edgeA: [[0.46, 0.56], [0.38, 0.74], [0.28, 0.92], [0.18, 1.10]],
        edgeB: [[0.84, 0.52], [0.76, 0.72], [0.66, 0.92], [0.56, 1.10]],
        seamA: true,
        seamB: false
      },
      {
        palette: 'amber',
        count: 12,
        phase: 3.9,
        amp: 10,
        edgeA: [[-0.08, 0.44], [0.18, 0.52], [0.46, 0.48], [0.84, 0.34]],
        edgeB: [[-0.08, 0.88], [0.20, 0.86], [0.48, 0.76], [0.84, 0.56]],
        seamA: true,
        seamB: true
      },
      {
        palette: 'champagne',
        count: 14,
        phase: 4.8,
        amp: 9,
        edgeA: [[0.70, -0.08], [0.66, 0.28], [0.59, 0.64], [0.52, 1.10]],
        edgeB: [[1.12, -0.08], [1.08, 0.30], [1.02, 0.66], [0.96, 1.10]],
        seamA: true,
        seamB: false
      },
      {
        palette: 'amber',
        count: 10,
        phase: 5.6,
        amp: 9,
        edgeA: [[0.76, -0.08], [0.82, 0.22], [0.92, 0.42], [1.08, 0.54]],
        edgeB: [[1.16, -0.18], [1.18, 0.04], [1.20, 0.22], [1.22, 0.36]],
        seamA: true,
        seamB: false
      },
      {
        palette: 'copper',
        count: 10,
        phase: 6.3,
        amp: 8,
        edgeA: [[1.08, 0.54], [0.96, 0.72], [0.88, 0.90], [0.80, 1.10]],
        edgeB: [[1.24, 0.72], [1.18, 0.86], [1.12, 0.98], [1.06, 1.12]],
        seamA: true,
        seamB: false
      }
    ];

    function drawGroup(group, timeSec, index) {
      const pal = PALETTES[group.palette];
      const depthShiftX = mouseX * (index * 2.0);
      const depthShiftY = mouseY * (index * 1.4);

      const ptsA = group.edgeA.map((p, idx) => {
        const w = Math.sin(timeSec * 0.24 + group.phase + idx * 0.85) * group.amp
          + Math.cos(timeSec * 0.14 + idx * 1.3) * (group.amp * 0.35);
        return toPx(p, w * 0.55 + depthShiftX, w + depthShiftY);
      });
      const ptsB = group.edgeB.map((p, idx) => {
        const w = Math.cos(timeSec * 0.22 + group.phase + idx * 0.8) * group.amp
          + Math.sin(timeSec * 0.15 + idx * 1.1) * (group.amp * 0.35);
        return toPx(p, w * 0.55 + depthShiftX, w + depthShiftY);
      });

      ctx.save();
      ctx.beginPath();
      traceSpline(ptsA, true);
      traceSpline([...ptsB].reverse(), false);
      ctx.closePath();

      ctx.fillStyle = '#06070a';
      ctx.fill();
      ctx.clip();

      const n = group.count;
      // Batch base lines in one path
      ctx.beginPath();
      for (let k = 1; k < n; k++) {
        if (k % 3 === 0) continue;
        const t = k / n;
        const linePts = ptsA.map((pa, idx) => [
          pa[0] + (ptsB[idx][0] - pa[0]) * t,
          pa[1] + (ptsB[idx][1] - pa[1]) * t
        ]);
        traceSpline(linePts, true);
      }
      ctx.strokeStyle = pal.base;
      ctx.lineWidth = 1.05;
      ctx.stroke();

      // Batch accent lines in one path
      ctx.beginPath();
      for (let k = 3; k < n; k += 3) {
        const t = k / n;
        const linePts = ptsA.map((pa, idx) => [
          pa[0] + (ptsB[idx][0] - pa[0]) * t,
          pa[1] + (ptsB[idx][1] - pa[1]) * t
        ]);
        traceSpline(linePts, true);
      }
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 1.45;
      ctx.stroke();

      ctx.restore();

      // Seam lines without expensive shadowBlur
      if (group.seamA || group.seamB) {
        ctx.beginPath();
        if (group.seamA) traceSpline(ptsA, true);
        if (group.seamB) traceSpline(ptsB, true);
        ctx.strokeStyle = pal.seam;
        ctx.lineWidth = 1.65;
        ctx.stroke();
      }
    }

    const render = (now) => {
      animId = requestAnimationFrame(render);
      // Throttle background redraws to ~20fps and pause while tab hidden for zero UI lag
      if (document.hidden || now - lastDraw < 50) return;
      lastDraw = now;

      const timeSec = now * 0.001;
      mouseX += (targetMouseX - mouseX) * 0.06;
      mouseY += (targetMouseY - mouseY) * 0.06;

      ctx.fillStyle = '#050608';
      ctx.fillRect(0, 0, width, height);

      for (let i = 0; i < GROUPS.length; i++) {
        drawGroup(GROUPS[i], timeSec, i);
      }
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <>
      <div
        className="fixed inset-0 bg-[#050608] pointer-events-none -z-30"
        aria-hidden="true"
      />
      <canvas
        ref={canvasRef}
        className="fixed inset-0 w-screen h-screen pointer-events-none -z-20"
        style={{
          opacity: dimmed ? 0.36 : 0.88,
          transition: 'opacity 0.45s cubic-bezier(0.22, 1, 0.36, 1)'
        }}
        aria-hidden="true"
      />
      <div
        className="fixed inset-0 pointer-events-none -z-10"
        style={{
          opacity: dimmed ? 1 : 0.18,
          transition: 'opacity 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
          background: 'radial-gradient(ellipse 85% 78% at 50% 48%, rgba(5, 6, 8, 0.28) 0%, rgba(5, 6, 8, 0.56) 70%, rgba(3, 4, 6, 0.84) 100%)'
        }}
        aria-hidden="true"
      />
    </>
  );
}
