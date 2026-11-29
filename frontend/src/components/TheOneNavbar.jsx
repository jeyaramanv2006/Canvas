import React, { useEffect, useLayoutEffect, useRef } from 'react';
import './theone-navbar.css';

export default React.memo(function TheOneNavbar({
  sections = [],
  activeSectionId,
  activeSubId,
  onSelect,
  user,
  rightActions = null
}) {
  const shellRef = useRef(null);
  const canvasRef = useRef(null);
  const itemRefs = useRef([]);
  const subBtnRefs = useRef({});
  const pillRefs = useRef({});
  const itemBoxesRef = useRef([]);
  const simRef = useRef({ mode: 'idle', t0: 0, fromBox: null, toIdx: -1 });
  const prevIndexRef = useRef(-1);
  const prevSectionIdRef = useRef(null);
  const wakeAnimRef = useRef(null);

  const activeIndex = sections.findIndex(s => s.id === activeSectionId);

  const initials = (user?.name || 'JR')
    .split(/\s+/)
    .map(w => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const positionSubPill = (secId, subId) => {
    const pill = pillRefs.current[secId];
    const btn = subBtnRefs.current[`${secId}:${subId}`];
    if (!pill || !btn) return;
    pill.style.width = `${btn.offsetWidth}px`;
    pill.style.transform = `translateX(${btn.offsetLeft}px)`;
  };

  const measureAllBoxes = () => {
    const shell = shellRef.current;
    if (!shell) return [];
    const shellRect = shell.getBoundingClientRect();
    const boxes = sections.map((_, idx) => {
      const el = itemRefs.current[idx];
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        x0: r.left - shellRect.left,
        x1: r.right - shellRect.left,
        y0: r.top - shellRect.top,
        y1: r.bottom - shellRect.top,
        cx: (r.left + r.right) / 2 - shellRect.left,
        cy: (r.top + r.bottom) / 2 - shellRect.top,
        h: r.height
      };
    });
    itemBoxesRef.current = boxes;
    return boxes;
  };

  // Position sub-pill immediately on sub-tab switch; re-sync after drawer expands on section switch
  useLayoutEffect(() => {
    const prevSec = prevSectionIdRef.current;
    prevSectionIdRef.current = activeSectionId;

    if (activeIndex >= 0 && sections[activeIndex]) {
      const sec = sections[activeIndex];
      const targetSub = activeSubId || sec.subs?.[0]?.id;
      positionSubPill(sec.id, targetSub);
      if (prevSec !== activeSectionId) {
        const rafId = requestAnimationFrame(() => positionSubPill(sec.id, targetSub));
        const t1 = setTimeout(() => {
          measureAllBoxes();
          positionSubPill(sec.id, targetSub);
        }, 250);
        const t2 = setTimeout(() => {
          measureAllBoxes();
          positionSubPill(sec.id, targetSub);
        }, 430);
        return () => {
          cancelAnimationFrame(rafId);
          clearTimeout(t1);
          clearTimeout(t2);
        };
      }
    }
  }, [activeSectionId, activeIndex, activeSubId, sections]);

  // Trigger symbiote transition whenever activeIndex changes
  useEffect(() => {
    const shell = shellRef.current;
    if (!shell) return;

    const getBox = (idx) => {
      const el = itemRefs.current[idx];
      if (!el) return null;
      const shellRect = shell.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      const box = {
        x0: r.left - shellRect.left,
        x1: r.right - shellRect.left,
        y0: r.top - shellRect.top,
        y1: r.bottom - shellRect.top,
        cx: (r.left + r.right) / 2 - shellRect.left,
        cy: (r.top + r.bottom) / 2 - shellRect.top,
        h: r.height
      };
      itemBoxesRef.current[idx] = box;
      return box;
    };

    const prevIdx = prevIndexRef.current;
    const now = performance.now();

    if (activeIndex >= 0 && prevIdx !== activeIndex) {
      const prevBox = prevIdx >= 0 ? (itemBoxesRef.current[prevIdx] || getBox(prevIdx)) : getBox(activeIndex);
      const isAdjacent = prevIdx >= 0 && Math.abs(activeIndex - prevIdx) === 1;
      simRef.current = {
        mode: prevIdx < 0 ? 'erupt' : (isAdjacent ? 'migrate' : 'jump'),
        t0: now,
        fromBox: prevBox,
        toIdx: activeIndex
      };
      if (wakeAnimRef.current) wakeAnimRef.current();
    } else if (activeIndex < 0 && prevIdx >= 0) {
      simRef.current = {
        mode: 'retract',
        t0: now,
        fromBox: itemBoxesRef.current[prevIdx] || getBox(prevIdx),
        toIdx: -1
      };
      if (wakeAnimRef.current) wakeAnimRef.current();
    }

    prevIndexRef.current = activeIndex;
  }, [activeIndex, sections]);

  // Symbiote Liquid Canvas Physics Loop
  useEffect(() => {
    const shell = shellRef.current;
    const canvas = canvasRef.current;
    if (!shell || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const PAD = 36;
    const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
    const lerp = (a, b, t) => a + (b - a) * t;
    const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
    const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let animId = 0;
    let lastActiveDraw = 0;

    const resizeCanvas = () => {
      const rect = shell.getBoundingClientRect();
      const cw = rect.width + PAD * 2;
      const ch = rect.height + PAD * 2;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
      canvas.style.width = `${cw}px`;
      canvas.style.height = `${ch}px`;
      measureAllBoxes();
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    let ro = null;
    if (window.ResizeObserver) {
      ro = new ResizeObserver(() => resizeCanvas());
      ro.observe(shell);
    }

    const getItemBox = (idx) => {
      const el = itemRefs.current[idx];
      if (!el) return itemBoxesRef.current[idx] || null;
      const shellRect = shell.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      const box = {
        x0: r.left - shellRect.left,
        x1: r.right - shellRect.left,
        y0: r.top - shellRect.top,
        y1: r.bottom - shellRect.top,
        cx: (r.left + r.right) / 2 - shellRect.left,
        cy: (r.top + r.bottom) / 2 - shellRect.top,
        h: r.height
      };
      itemBoxesRef.current[idx] = box;
      return box;
    };

    const drawCircle = (x, y, r) => {
      if (r <= 0.25) return;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawPill = (x0, x1, cy, hh) => {
      if (hh <= 0.5) return;
      const left = Math.min(x0, x1);
      const right = Math.max(x0, x1);
      const w = Math.max(hh * 2, right - left);
      const cx = (left + right) / 2;
      ctx.beginPath();
      ctx.roundRect(cx - w / 2, cy - hh, w, hh * 2, hh);
      ctx.fill();
    };

    const drawTendril = (x0, y0, x1, y1, bulge, w0, w1, reach, t, seed) => {
      if (reach <= 0.01) return;
      const c1x = x0 + (x1 - x0) * 0.32;
      const c1y = y0 + bulge;
      const c2x = x0 + (x1 - x0) * 0.72;
      const c2y = y1 + bulge * 0.55;
      const dist = Math.hypot(x1 - x0, y1 - y0) + Math.abs(bulge);
      const steps = Math.max(8, Math.ceil((dist * reach) / 3));

      let px = x0, py = y0;
      for (let i = 0; i <= steps; i++) {
        const s = (i / steps) * reach;
        const u = 1 - s;
        const x = u * u * u * x0 + 3 * u * u * s * c1x + 3 * u * s * s * c2x + s * s * s * x1;
        const y = u * u * u * y0 + 3 * u * u * s * c1y + 3 * u * s * s * c2y + s * s * s * y1;
        const dx = x - px, dy = y - py;
        const dl = Math.hypot(dx, dy) || 1;
        const wave = Math.sin(s * 11 + t * 0.012 + seed) * 4.2 * s * (1 - s * 0.5);
        drawCircle(x - (dy / dl) * wave, y + (dx / dl) * wave, lerp(w0, w1, s) * 0.5);
        px = x;
        py = y;
      }
    };

    const drawLivingCapsule = (box, t, intensity = 1) => {
      if (!box) return;
      const hh = (box.h * 0.5) + 2 + 1.1 * Math.sin(t * 0.0024) * intensity;
      drawPill(box.x0, box.x1, box.cy, hh);

      const span = Math.max(40, box.x1 - box.x0 - 36);
      const count = Math.max(5, Math.floor(span / 38));

      for (let i = 0; i < count; i++) {
        const frac = (i + 0.5) / count;
        const bx = lerp(box.x0 + 20, box.x1 - 20, frac);
        const ph = t * 0.0025 + i * 1.8;
        const rTop = (3.4 + 2.1 * Math.sin(ph)) * intensity;
        const rBot = (3.4 + 2.1 * Math.cos(ph * 1.15)) * intensity;

        drawCircle(bx + Math.sin(t * 0.0015 + i) * 5, box.cy - hh + 2.5 - rTop * 0.25, rTop);
        drawCircle(bx + Math.cos(t * 0.0013 + i * 1.4) * 5, box.cy + hh - 2.5 + rBot * 0.25, rBot);
      }

      if (intensity > 0.3) {
        const dripX = lerp(box.x0, box.x1, 0.28);
        const sag = 0.5 + 0.5 * Math.sin(t * 0.0018);
        drawCircle(dripX, box.cy + hh - 1, 5.5 * intensity);
        drawCircle(dripX + 0.6, box.cy + hh + 3.5 + 3.5 * sag, (3.8 + 1.1 * sag) * intensity);
      }

      if (intensity > 0.4) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(box.x0, box.cy - hh, box.x1 - box.x0, hh * 2, hh);
        ctx.clip();
        ctx.lineCap = 'round';

        for (let v = 0; v < 4; v++) {
          const pulse = 0.5 + 0.5 * Math.sin(t * 0.004 + v * 1.7);
          const tVal = intensity * (0.4 + 0.6 * pulse);
          const r = Math.round(lerp(255, 45, tVal));
          const g = Math.round(lerp(255, 25, tVal));
          const b = Math.round(lerp(255, 0, tVal));
          ctx.strokeStyle = `rgb(${r},${g},${b})`;
          ctx.lineWidth = 2.2;
          const vx0 = lerp(box.x0 + 18, box.x1 - 18, v / 4);
          const vx1 = lerp(box.x0 + 18, box.x1 - 18, (v + 1.2) / 4);
          ctx.beginPath();
          ctx.moveTo(vx0, box.cy - 10 + (v % 2) * 20);
          ctx.quadraticCurveTo(
            (vx0 + vx1) * 0.5,
            box.cy + Math.sin(t * 0.002 + v) * 14,
            vx1,
            box.cy + 8 - (v % 2) * 16
          );
          ctx.stroke();
        }
        ctx.restore();
        ctx.fillStyle = '#fff';
      }
    };

    const renderLoop = (t) => {
      animId = 0;
      const sim = simRef.current;
      const curIdx = prevIndexRef.current;

      // Idle resting state: keep canvas cleared and pause RAF until next click (0% idle overhead)
      if (curIdx < 0 && sim.mode === 'idle') {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }

      if (document.hidden) {
        animId = requestAnimationFrame(renderLoop);
        return;
      }

      // When settled in 'active' breathing mode, cap redraws to ~24fps using cached box geometry to prevent layout/filter lag
      const isTransitioning = sim.mode === 'erupt' || sim.mode === 'jump' || sim.mode === 'migrate' || sim.mode === 'retract';
      if (!isTransitioning && t - lastActiveDraw < 42) {
        animId = requestAnimationFrame(renderLoop);
        return;
      }
      lastActiveDraw = t;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, PAD * dpr, PAD * dpr);
      ctx.fillStyle = '#fff';

      if (sim.mode === 'erupt' && curIdx >= 0) {
        const elapsed = t - sim.t0;
        const p = easeOutCubic(clamp(elapsed / 380));
        const box = getItemBox(curIdx);
        if (box) {
          drawLivingCapsule(box, t, p);
          const burst = Math.sin(Math.PI * clamp(elapsed / 340));
          if (burst > 0.01 && sim.fromBox) {
            for (let i = 0; i < 6; i++) {
              const ang = (i / 6) * Math.PI * 2 + 0.35;
              const dist = 18 + 26 * burst;
              drawCircle(
                sim.fromBox.cx + Math.cos(ang) * dist,
                box.cy + Math.sin(ang) * dist * 0.55,
                5.5 * burst
              );
            }
            drawTendril(sim.fromBox.cx, box.cy - 8, box.x1 - 14, box.cy - 14, -18, 12, 4, p, t, 1.1);
            drawTendril(sim.fromBox.cx, box.cy + 8, box.x1 - 14, box.cy + 14, 18, 12, 4, p, t, 2.7);
          }
        }
        if (elapsed >= 400) sim.mode = 'active';
      } else if (sim.mode === 'jump' && curIdx >= 0) {
        const elapsed = t - sim.t0;
        const p = easeOutCubic(clamp(elapsed / 360));
        const targetBox = getItemBox(curIdx);
        if (targetBox && sim.fromBox) {
          const shrink = 1 - easeOutCubic(clamp(elapsed / 240));
          if (shrink > 0.02) {
            const oldW = lerp(24, sim.fromBox.x1 - sim.fromBox.x0, shrink);
            const oldH = (targetBox.h * 0.5) * shrink;
            drawPill(sim.fromBox.cx - oldW / 2, sim.fromBox.cx + oldW / 2, sim.fromBox.cy, oldH);
          }
          drawLivingCapsule(targetBox, t, p);
          const burst = Math.sin(Math.PI * clamp(elapsed / 320));
          if (burst > 0.01) {
            for (let i = 0; i < 6; i++) {
              const ang = (i / 6) * Math.PI * 2 + 0.35;
              const dist = 16 + 22 * burst;
              drawCircle(
                targetBox.x0 + 20 + Math.cos(ang) * dist,
                targetBox.cy + Math.sin(ang) * dist * 0.55,
                5 * burst
              );
            }
            drawTendril(targetBox.x0 + 20, targetBox.cy - 8, targetBox.x1 - 14, targetBox.cy - 14, -16, 11, 4, p, t, 1.1);
            drawTendril(targetBox.x0 + 20, targetBox.cy + 8, targetBox.x1 - 14, targetBox.cy + 14, 16, 11, 4, p, t, 2.7);
          }
        }
        if (elapsed >= 380) sim.mode = 'active';
      } else if (sim.mode === 'migrate' && curIdx >= 0) {
        const elapsed = t - sim.t0;
        const dur = 390;
        const u = clamp(elapsed / dur);
        const m = easeInOutCubic(u);
        const targetBox = getItemBox(curIdx);
        if (targetBox && sim.fromBox) {
          drawLivingCapsule(targetBox, t, easeOutCubic(clamp(u * 1.25)));
          const shrink = 1 - easeOutCubic(clamp(u * 1.35));
          if (shrink > 0.02) {
            const oldW = lerp(34, sim.fromBox.x1 - sim.fromBox.x0, shrink);
            const hh = targetBox.h * (0.75 + 0.25 * shrink) * 0.5;
            drawPill(sim.fromBox.cx - oldW / 2, sim.fromBox.cx + oldW / 2, sim.fromBox.cy, hh);
          }
          const bridgeX = lerp(sim.fromBox.cx, targetBox.cx, m);
          const bridgeW = lerp(64, 96, Math.sin(Math.PI * u));
          const bridgeH = lerp(18, 11, Math.sin(Math.PI * u));
          drawPill(bridgeX - bridgeW / 2, bridgeX + bridgeW / 2, targetBox.cy, bridgeH);

          const tendrilFade = Math.sin(Math.PI * u);
          if (tendrilFade > 0.02) {
            const reach = easeOutCubic(clamp(u * 1.45));
            [-24, -10, 10, 24].forEach((b, i) => {
              drawTendril(
                sim.fromBox.cx,
                targetBox.cy + b * 0.25,
                targetBox.cx,
                targetBox.cy + b * 0.25,
                b,
                11 * tendrilFade,
                7 * tendrilFade,
                reach,
                t,
                i * 1.9
              );
            });
          }
        }
        if (elapsed >= dur) sim.mode = 'active';
      } else if (sim.mode === 'retract' && sim.fromBox) {
        const elapsed = t - sim.t0;
        const dur = 340;
        const u = clamp(elapsed / dur);
        const shrink = 1 - easeOutCubic(u);
        if (shrink > 0.02) {
          const w = lerp(24, sim.fromBox.x1 - sim.fromBox.x0, shrink);
          const hh = (sim.fromBox.h * 0.5) * shrink;
          drawPill(sim.fromBox.cx - w / 2, sim.fromBox.cx + w / 2, sim.fromBox.cy, hh);
        }
        if (elapsed >= dur) {
          sim.mode = 'idle';
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          return; // pause RAF cleanly
        }
      } else if (curIdx >= 0) {
        const cachedBox = itemBoxesRef.current[curIdx] || getItemBox(curIdx);
        drawLivingCapsule(cachedBox, t, 1);
      } else {
        sim.mode = 'idle';
        return;
      }

      animId = requestAnimationFrame(renderLoop);
    };

    const wakeAnim = () => {
      if (!animId) {
        animId = requestAnimationFrame(renderLoop);
      }
    };

    wakeAnimRef.current = wakeAnim;
    if (prevIndexRef.current >= 0) {
      wakeAnim();
    }

    return () => {
      wakeAnimRef.current = null;
      if (animId) cancelAnimationFrame(animId);
      window.removeEventListener('resize', resizeCanvas);
      if (ro) ro.disconnect();
    };
  }, []);

  return (
    <div className="theone-navbar-wrap">
      {/* Symbiote Metaball + Iridescent Oil Specular Filter (restored from prototype) */}
      <svg className="sym-defs" aria-hidden="true">
        <filter id="sym-goo" x="-10%" y="-30%" width="120%" height="160%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceAlpha" stdDeviation="4.2" result="b" />
          <feColorMatrix in="b" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 19 -7.5" result="goo" />
          <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -0.65 0 0 1 0" result="vein" />
          <feComposite in="vein" in2="goo" operator="in" result="veinIn" />
          <feComponentTransfer in="goo" result="gooLow">
            <feFuncA type="linear" slope="0.45" />
          </feComponentTransfer>
          <feMerge result="h">
            <feMergeNode in="gooLow" />
            <feMergeNode in="veinIn" />
          </feMerge>
          <feGaussianBlur in="h" stdDeviation="2" result="hb" />
          <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -1 0 0 1 0" result="troughMask" />
          <feComposite in="troughMask" in2="goo" operator="in" result="troughIn" />
          <feGaussianBlur in="troughIn" stdDeviation="1.2" result="troughBlur" />
          <feFlood floodColor="#4a1d00" floodOpacity="0.42" result="troughColor" />
          <feComposite in="troughColor" in2="troughBlur" operator="in" result="trough" />
          <feSpecularLighting in="hb" surfaceScale="10" specularConstant="1.75" specularExponent="48" lightingColor="#ffffff" result="spec">
            <feDistantLight azimuth="235" elevation="26" />
          </feSpecularLighting>
          <feComposite in="spec" in2="goo" operator="in" result="specIn" />
          <feSpecularLighting in="hb" surfaceScale="9" specularConstant="1.1" specularExponent="64" lightingColor="#fff6d6" result="sheen">
            <fePointLight x="180" y="25" z="110" />
          </feSpecularLighting>
          <feComposite in="sheen" in2="goo" operator="in" result="sheenIn" />
          <feSpecularLighting in="hb" surfaceScale="8" specularConstant="1.15" specularExponent="20" lightingColor="#d94612" result="oil1">
            <feDistantLight azimuth="40" elevation="16" />
          </feSpecularLighting>
          <feComposite in="oil1" in2="goo" operator="in" result="oil1In" />
          <feSpecularLighting in="hb" surfaceScale="8" specularConstant="0.9" specularExponent="26" lightingColor="#ffe875" result="oil2">
            <feDistantLight azimuth="135" elevation="14" />
          </feSpecularLighting>
          <feComposite in="oil2" in2="goo" operator="in" result="oil2In" />
          <feGaussianBlur in="goo" stdDeviation="4.5" result="sb" />
          <feOffset in="sb" dy="4" result="so" />
          <feFlood floodColor="#000000" floodOpacity="0.65" />
          <feComposite in2="so" operator="in" result="shadow" />
          <feFlood floodColor="#f2a900" />
          <feComposite in2="goo" operator="in" result="ink" />
          <feMerge>
            <feMergeNode in="shadow" />
            <feMergeNode in="ink" />
            <feMergeNode in="trough" />
            <feMergeNode in="oil1In" />
            <feMergeNode in="oil2In" />
            <feMergeNode in="sheenIn" />
            <feMergeNode in="specIn" />
          </feMerge>
        </filter>
      </svg>

      <nav className="navbar-shell" ref={shellRef} aria-label="Primary Navigation">
        {/* Animated Orbital Rings Inside Navbar (spaced clear of branding and each other) */}
        <div className="nav-bg-art" aria-hidden="true">
          <svg viewBox="0 0 1180 68" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
            <g className="art-orbit" style={{ transformOrigin: '965px 14px' }}>
              <circle cx="965" cy="14" r="90" fill="none" stroke="var(--art-ring)" strokeWidth="1" />
              <circle cx="965" cy="14" r="134" fill="none" stroke="var(--art-ring)" strokeWidth="1" />
              <circle cx="965" cy="14" r="178" fill="none" stroke="var(--art-diamond)" strokeWidth="0.9" strokeDasharray="6 8" />
            </g>
            <g className="art-orbit" style={{ transformOrigin: '370px 54px' }}>
              <circle cx="370" cy="54" r="76" fill="none" stroke="var(--art-ring)" strokeWidth="1" />
              <circle cx="370" cy="54" r="114" fill="none" stroke="var(--art-ring)" strokeWidth="1" />
              <circle cx="370" cy="54" r="152" fill="none" stroke="var(--art-diamond)" strokeWidth="0.9" strokeDasharray="6 8" />
            </g>
          </svg>
        </div>

        <canvas id="symbiote-canvas" ref={canvasRef} />

        {/* TheOne Workspace Branding */}
        <div className="nav-brand">
          <div className="brand-wordmark">
            <div className="brand-title">The<span>One</span></div>
            <div className="brand-sub">Workspace</div>
          </div>
        </div>

        {/* Kinetic Section Rail */}
        <div className={`nav-track ${activeIndex >= 0 ? 'has-active' : ''}`}>
          {sections.map((sec, idx) => {
            const Icon = sec.icon;
            const isActive = sec.id === activeSectionId;
            const isShrunk = activeIndex >= 0 && !isActive;
            const currentSub = isActive ? (activeSubId || sec.subs?.[0]?.id) : sec.subs?.[0]?.id;

            return (
              <div
                key={sec.id}
                ref={el => { itemRefs.current[idx] = el; }}
                data-title={sec.label}
                className={`nav-item ${isActive ? 'is-active' : ''} ${isShrunk ? 'is-shrunk' : ''}`}
              >
                <button
                  type="button"
                  className="nav-trigger"
                  aria-label={sec.label}
                  onClick={() => {
                    if (isActive) {
                      onSelect && onSelect(null, null);
                    } else {
                      const nextSub = sec.subs?.[0]?.id;
                      onSelect && onSelect(sec.id, nextSub);
                    }
                  }}
                >
                  <span className="nav-symbol">
                    {Icon && <Icon size={16} strokeWidth={2} />}
                  </span>
                  <span className="nav-label">{sec.label}</span>
                </button>

                <div className="sub-drawer">
                  <div className="sub-drawer-inner">
                    <span className="sub-pill" ref={el => { pillRefs.current[sec.id] = el; }} />
                    <span className="sub-divider" />
                    {(sec.subs || []).map(sub => {
                      const isSel = currentSub === sub.id;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          ref={el => { subBtnRefs.current[`${sec.id}:${sub.id}`] = el; }}
                          className={`sub-link ${isSel ? 'is-selected' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelect && onSelect(sec.id, sub.id);
                          }}
                        >
                          {sub.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Cluster: User Badge + Governance/Logout Actions */}
        <div className="nav-right">
          <span className="nav-right-sep" aria-hidden="true" />
          <div className="user-badge" title={`${user?.name || 'User'} — ${user?.role || ''}`}>
            <span className="user-avatar">{initials}</span>
            <div className="user-meta">
              <span className="user-name">{user?.name || 'Executive'}</span>
              <span className="user-role">{(user?.role || 'CEO').toUpperCase()}</span>
            </div>
          </div>
          {rightActions}
        </div>
      </nav>
    </div>
  );
});
