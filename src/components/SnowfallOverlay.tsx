"use client";

import { useEffect, useRef } from "react";

interface Flake {
  x: number;
  y: number;
  r: number;
  speedY: number;
  driftAmp: number;
  driftPhase: number;
  driftSpeed: number;
  opacity: number;
}

export default function SnowfallOverlay({ enabled = true }: { enabled?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!enabled) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Respect OS accessibility setting
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let animId = 0;

    const setupSize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    setupSize();

    const flakeCount = width < 640 ? 28 : 48;
    const flakes: Flake[] = Array.from({ length: flakeCount }, () => {
      const depth = Math.random(); // 0 = far/tiny, 1 = closer/softer
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.9 + depth * 2.1,
        speedY: 0.35 + depth * 0.75,
        driftAmp: 0.25 + depth * 0.45,
        driftPhase: Math.random() * Math.PI * 2,
        driftSpeed: 0.008 + Math.random() * 0.012,
        opacity: 0.22 + depth * 0.45,
      };
    });

    const render = () => {
      if (!document.hidden) {
        ctx.clearRect(0, 0, width, height);

        for (const f of flakes) {
          f.y += f.speedY;
          f.driftPhase += f.driftSpeed;
          f.x += Math.sin(f.driftPhase) * f.driftAmp;

          if (f.y > height + 8) {
            f.y = -8;
            f.x = Math.random() * width;
          }
          if (f.x > width + 8) f.x = -8;
          if (f.x < -8) f.x = width + 8;

          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${f.opacity})`;
          ctx.fill();
        }
      }
      animId = window.requestAnimationFrame(render);
    };

    animId = window.requestAnimationFrame(render);
    window.addEventListener("resize", setupSize);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener("resize", setupSize);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
