'use client';

import React, { useEffect, useRef } from 'react';

interface LightingColorWheelProps {
  hex: string;
  onChange: (hex: string, autoName: string) => void;
  size?: number;
}

export function normalizeHex(input: string): string | null {
  const cleaned = input.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toLowerCase()}`;
  }
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split('')
      .map((c) => c + c)
      .join('');
    return `#${expanded.toLowerCase()}`;
  }
  return null;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const norm = normalizeHex(hex) || '#f59e0b';
  const n = parseInt(norm.slice(1), 16);
  return {
    r: (n >> 16) & 255,
    g: (n >> 8) & 255,
    b: n & 255,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function hsvToRgb(h: number, s: number, v: number): { r: number; g: number; b: number } {
  const c = v * s;
  const hh = ((h % 360) + 360) % 360 / 60;
  const x = c * (1 - Math.abs((hh % 2) - 1));
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (hh >= 0 && hh < 1) {
    r1 = c;
    g1 = x;
  } else if (hh >= 1 && hh < 2) {
    r1 = x;
    g1 = c;
  } else if (hh >= 2 && hh < 3) {
    g1 = c;
    b1 = x;
  } else if (hh >= 3 && hh < 4) {
    g1 = x;
    b1 = c;
  } else if (hh >= 4 && hh < 5) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }

  const m = v - c;
  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}

export function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === rn) {
      h = 60 * (((gn - bn) / d) % 6);
    } else if (max === gn) {
      h = 60 * ((bn - rn) / d + 2);
    } else {
      h = 60 * ((rn - gn) / d + 4);
    }
  }
  if (h < 0) h += 360;

  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

export function describeLightColorName(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  const { h, s, v } = rgbToHsv(r, g, b);

  if (v < 0.12) return 'Dim Shadow';
  if (s < 0.12) return 'Pure White';
  if (s < 0.28) {
    if (h >= 20 && h <= 65) return 'Warm Candle White';
    if (h >= 180 && h <= 245) return 'Cool Moonlight White';
    return 'Soft Pastel Glow';
  }

  if (h < 15 || h >= 345) return 'Crimson Glow';
  if (h < 35) return 'Ember Orange';
  if (h < 52) return 'Warm Amber';
  if (h < 72) return 'Sunlit Gold';
  if (h < 105) return 'Chartreuse Mist';
  if (h < 150) return 'Forest Green';
  if (h < 175) return 'Emerald Canopy';
  if (h < 200) return 'Arcane Cyan';
  if (h < 230) return 'Azure Sky';
  if (h < 260) return 'Deep Sapphire';
  if (h < 292) return 'Mystic Violet';
  if (h < 325) return 'Fey Magenta';
  return 'Rose Flame';
}

export function LightingColorWheel({ hex, onChange, size = 152 }: LightingColorWheelProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDraggingRef = useRef(false);

  // Draw full HSV spectrum wheel once per size change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const pixelSize = Math.round(size * dpr);
    canvas.width = pixelSize;
    canvas.height = pixelSize;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const imgData = ctx.createImageData(pixelSize, pixelSize);
    const data = imgData.data;
    const radius = pixelSize / 2;

    for (let y = 0; y < pixelSize; y++) {
      for (let x = 0; x < pixelSize; x++) {
        const dx = x - radius;
        const dy = y - radius;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const idx = (y * pixelSize + x) * 4;

        if (dist <= radius) {
          const sat = Math.min(1, dist / radius);
          let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
          if (angle < 0) angle += 360;
          const { r, g, b } = hsvToRgb(angle, sat, 1);

          // Subtle anti-aliasing on outer rim
          const edgeAlpha = dist > radius - 1.5 ? Math.max(0, (radius - dist) / 1.5) : 1;
          data[idx] = r;
          data[idx + 1] = g;
          data[idx + 2] = b;
          data[idx + 3] = Math.round(edgeAlpha * 255);
        } else {
          data[idx + 3] = 0;
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }, [size]);

  const pickColorAtPointer = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const radius = rect.width / 2;
    const dx = clientX - (rect.left + radius);
    const dy = clientY - (rect.top + radius);

    const dist = Math.min(radius, Math.sqrt(dx * dx + dy * dy));
    const sat = radius > 0 ? dist / radius : 0;
    let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (angle < 0) angle += 360;

    const { r, g, b } = hsvToRgb(angle, sat, 1);
    const nextHex = rgbToHex(r, g, b);
    onChange(nextHex, describeLightColorName(nextHex));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    isDraggingRef.current = true;
    pickColorAtPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    pickColorAtPointer(e.clientX, e.clientY);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    isDraggingRef.current = false;
  };

  // Compute crosshair marker position for current hex
  const { r, g, b } = hexToRgb(hex);
  const { h, s } = rgbToHsv(r, g, b);
  const rad = (h * Math.PI) / 180;
  const radius = size / 2;
  const markerX = radius + Math.cos(rad) * s * (radius - 4);
  const markerY = radius + Math.sin(rad) * s * (radius - 4);

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      style={{ width: size, height: size }}
      className="relative rounded-full cursor-crosshair select-none touch-none shrink-0 shadow-md ring-2 ring-stone-300/80"
      title="Click or drag anywhere on the color wheel to pick a light color"
      role="slider"
      aria-label="Chamber light color wheel"
      aria-valuemin={0}
      aria-valuemax={360}
      aria-valuenow={Math.round(h)}
      aria-valuetext={hex}
    >
      <canvas
        ref={canvasRef}
        style={{ width: size, height: size }}
        className="block rounded-full pointer-events-none"
      />
      {/* Selection Reticle */}
      <div
        style={{
          left: markerX,
          top: markerY,
          backgroundColor: hex,
        }}
        className="absolute w-4.5 h-4.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1.5px_rgba(0,0,0,0.45),0_2px_6px_rgba(0,0,0,0.35)] pointer-events-none"
      />
    </div>
  );
}
