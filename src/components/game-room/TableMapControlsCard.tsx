'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  Move,
  RotateCcw,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Square,
  Maximize2,
  Minimize2,
  Map as MapIcon,
  Crosshair,
} from 'lucide-react';

export interface TableMapViewportState {
  zoom: number; // 0.5 to 4.0
  panX: number; // -150 to 150 (%)
  panY: number; // -150 to 150 (%)
  fit: 'cover' | 'contain';
  borderEnabled: boolean;
  borderSize: number; // 4 to 26 (vmin)
}

interface TableMapControlsCardProps {
  viewport: TableMapViewportState;
  mapTitle: string;
  mapPreviewUrl?: string | null;
  isConnected: boolean;
  onUpdateViewport: (next: TableMapViewportState, options?: { persist?: boolean }) => void;
  compact?: boolean;
}

const ZOOM_PRESETS = [
  { label: '75%', value: 0.75 },
  { label: '100%', value: 1.0 },
  { label: '150%', value: 1.5 },
  { label: '200%', value: 2.0 },
  { label: '250%', value: 2.5 },
];

const BORDER_SIZE_PRESETS = [
  { label: 'Slim', value: 6 },
  { label: 'Standard', value: 12 },
  { label: 'Wide', value: 18 },
  { label: 'Extra Wide', value: 24 },
];

function clamp(val: number, min: number, max: number) {
  return Math.max(min, Math.min(max, val));
}

export function TableMapControlsCard({
  viewport,
  mapTitle,
  mapPreviewUrl,
  isConnected,
  onUpdateViewport,
  compact = false,
}: TableMapControlsCardProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<{
    pointerId: number;
    clientX: number;
    clientY: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);
  const latestViewportRef = useRef<TableMapViewportState>(viewport);
  useEffect(() => {
    latestViewportRef.current = viewport;
  }, [viewport]);

  const [isDragging, setIsDragging] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [lastPreviewUrl, setLastPreviewUrl] = useState<string | null | undefined>(mapPreviewUrl);

  if (mapPreviewUrl !== lastPreviewUrl) {
    setLastPreviewUrl(mapPreviewUrl);
    setImgFailed(false);
  }

  const updatePartial = (patch: Partial<TableMapViewportState>, persist: boolean = true) => {
    const next: TableMapViewportState = {
      ...latestViewportRef.current,
      ...patch,
    };
    next.zoom = Number(clamp(next.zoom, 0.5, 4.0).toFixed(2));
    next.panX = Number(clamp(next.panX, -150, 150).toFixed(1));
    next.panY = Number(clamp(next.panY, -150, 150).toFixed(1));
    next.borderSize = Math.round(clamp(next.borderSize, 4, 26));
    latestViewportRef.current = next;
    onUpdateViewport(next, { persist });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      pointerId: e.pointerId,
      clientX: e.clientX,
      clientY: e.clientY,
      startPanX: viewport.panX,
      startPanY: viewport.panY,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStartRef.current;
    if (!drag || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dxPct = ((e.clientX - drag.clientX) / rect.width) * 100;
    const dyPct = ((e.clientY - drag.clientY) / rect.height) * 100;

    updatePartial(
      {
        panX: drag.startPanX + dxPct,
        panY: drag.startPanY + dyPct,
      },
      false
    );
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    try {
      e.currentTarget.releasePointerCapture(dragStartRef.current.pointerId);
    } catch {
      // ignore
    }
    dragStartRef.current = null;
    setIsDragging(false);
    // Persist final pan position
    onUpdateViewport(latestViewportRef.current, { persist: true });
  };

  const handleNudge = (dx: number, dy: number) => {
    updatePartial(
      {
        panX: viewport.panX + dx,
        panY: viewport.panY + dy,
      },
      true
    );
  };

  const handleResetZoomPan = () => {
    updatePartial({ zoom: 1.0, panX: 0, panY: 0 }, true);
  };

  const zoomPercent = Math.round(viewport.zoom * 100);
  const isModifiedView = viewport.zoom !== 1.0 || viewport.panX !== 0 || viewport.panY !== 0;

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-white border border-stone-200 shadow-xs space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <Move className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-fredoka text-sm sm:text-base font-bold text-stone-900 flex items-center gap-2 flex-wrap">
              <span>Tabletop Map Zoom, Pan &amp; White Border</span>
              {viewport.borderEnabled && (
                <span className="text-[10px] font-sans font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-stone-900 text-white">
                  White Border ON
                </span>
              )}
            </h3>
            <p className="text-[11px] text-stone-500">
              Active map: <strong className="text-stone-700">{mapTitle}</strong>
              {!isConnected && ' • Simulator preview (connect to Wi-Fi to project live)'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleResetZoomPan}
          disabled={!isModifiedView}
          className="self-start sm:self-auto px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 disabled:opacity-45 text-stone-700 font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:cursor-default"
          title="Reset zoom to 100% and recenter map"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Zoom &amp; Pan</span>
        </button>
      </div>

      {/* Main 2-Column Layout */}
      <div className={`grid grid-cols-1 ${compact ? 'md:grid-cols-2' : 'lg:grid-cols-12'} gap-4 items-start`}>
        {/* Left: Interactive Tabletop Touchpad Preview + D-Pad */}
        <div className={`${compact ? '' : 'lg:col-span-6'} space-y-3`}>
          {/* 16:9 Mini Table Preview */}
          <div
            className={`relative w-full aspect-video rounded-2xl overflow-hidden border-2 transition-colors select-none touch-none ${
              viewport.borderEnabled
                ? 'bg-white border-stone-300 shadow-inner'
                : 'bg-stone-950 border-stone-800'
            }`}
          >
            {/* Subtle helper labels visible on the white border area in preview */}
            {viewport.borderEnabled && (
              <>
                <div className="absolute top-1 left-1/2 -translate-x-1/2 text-[9px] font-bold uppercase tracking-widest text-stone-400 pointer-events-none select-none z-10 whitespace-nowrap">
                  Character Sheets &amp; Snacks Margin
                </div>
                <div className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[9px] font-bold uppercase tracking-widest text-stone-400 pointer-events-none select-none z-10 whitespace-nowrap">
                  White Table Border ({viewport.borderSize}%)
                </div>
              </>
            )}

            {/* Inner Map Stage (inset proportionally when White Border is ON) */}
            <div
              ref={stageRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerEnd}
              onPointerCancel={handlePointerEnd}
              style={{
                top: viewport.borderEnabled ? `${viewport.borderSize}%` : '0%',
                bottom: viewport.borderEnabled ? `${viewport.borderSize}%` : '0%',
                left: viewport.borderEnabled ? `${(viewport.borderSize * 9) / 16}%` : '0%',
                right: viewport.borderEnabled ? `${(viewport.borderSize * 9) / 16}%` : '0%',
              }}
              className={`absolute overflow-hidden bg-stone-900 transition-[top,bottom,left,right] duration-150 ${
                isDragging ? 'cursor-grabbing' : 'cursor-grab'
              } ${viewport.borderEnabled ? 'ring-1 ring-stone-300 shadow-sm' : ''}`}
            >
              {/* Live Map Image or Stylized Grid Placeholder */}
              {mapPreviewUrl && !imgFailed ? (
                <img
                  src={mapPreviewUrl}
                  alt={mapTitle}
                  draggable={false}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  style={{
                    objectFit: viewport.fit,
                    transform: `translate(${viewport.panX}%, ${viewport.panY}%) scale(${viewport.zoom})`,
                    transformOrigin: 'center center',
                  }}
                  className="w-full h-full pointer-events-none select-none"
                />
              ) : (
                <div
                  style={{
                    transform: `translate(${viewport.panX}%, ${viewport.panY}%) scale(${viewport.zoom})`,
                    transformOrigin: 'center center',
                    backgroundImage:
                      'radial-gradient(circle at 35% 40%, rgba(16,185,129,0.28), transparent 45%), radial-gradient(circle at 70% 65%, rgba(245,158,11,0.22), transparent 45%), linear-gradient(135deg, #1c1917 0%, #292524 100%)',
                  }}
                  className="w-full h-full flex flex-col items-center justify-center text-stone-400 pointer-events-none select-none"
                >
                  <MapIcon className="w-7 h-7 text-emerald-400/70 mb-1" />
                  <span className="text-[11px] font-bold text-stone-200 px-3 truncate max-w-full">
                    {mapTitle}
                  </span>
                </div>
              )}

              {/* Fixed 1-inch Tactical Grid Preview Overlay (map moves underneath) */}
              <div
                className="absolute inset-0 pointer-events-none opacity-35"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(255,215,0,0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,215,0,0.45) 1px, transparent 1px)',
                  backgroundSize: '18px 18px',
                }}
              />

              {/* Drag Hint Badge */}
              <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-lg bg-black/65 text-white text-[10px] font-mono pointer-events-none flex items-center gap-1 backdrop-blur-2xs">
                <Move className="w-3 h-3 text-emerald-400" />
                <span>
                  {zoomPercent}% • {viewport.panX >= 0 ? '+' : ''}
                  {Math.round(viewport.panX)}%, {viewport.panY >= 0 ? '+' : ''}
                  {Math.round(viewport.panY)}%
                </span>
              </div>
            </div>
          </div>

          {/* Pan D-Pad & Drag Instructions */}
          <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-stone-50 border border-stone-200">
            <div className="text-[11px] text-stone-600 leading-snug">
              <strong className="text-stone-800 block">Drag preview to pan live</strong>
              <span>Or nudge the map with arrows (grid stays calibrated at 1&quot;).</span>
            </div>

            {/* Compact D-Pad */}
            <div className="grid grid-cols-3 gap-1 shrink-0">
              <div />
              <button
                type="button"
                onClick={() => handleNudge(0, -6)}
                className="w-7 h-7 rounded-lg bg-white hover:bg-stone-200 border border-stone-300 flex items-center justify-center text-stone-700 cursor-pointer transition-colors"
                title="Pan map up"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <div />
              <button
                type="button"
                onClick={() => handleNudge(-6, 0)}
                className="w-7 h-7 rounded-lg bg-white hover:bg-stone-200 border border-stone-300 flex items-center justify-center text-stone-700 cursor-pointer transition-colors"
                title="Pan map left"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => updatePartial({ panX: 0, panY: 0 }, true)}
                className="w-7 h-7 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center cursor-pointer transition-colors"
                title="Center map"
              >
                <Crosshair className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleNudge(6, 0)}
                className="w-7 h-7 rounded-lg bg-white hover:bg-stone-200 border border-stone-300 flex items-center justify-center text-stone-700 cursor-pointer transition-colors"
                title="Pan map right"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <div />
              <button
                type="button"
                onClick={() => handleNudge(0, 6)}
                className="w-7 h-7 rounded-lg bg-white hover:bg-stone-200 border border-stone-300 flex items-center justify-center text-stone-700 cursor-pointer transition-colors"
                title="Pan map down"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <div />
            </div>
          </div>
        </div>

        {/* Right: Zoom Controls + Fit Mode + Optional White Table Border */}
        <div className={`${compact ? '' : 'lg:col-span-6'} space-y-3.5`}>
          {/* 1. Zoom Controls */}
          <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                <ZoomIn className="w-4 h-4 text-[#344ea2]" />
                <span>Map Zoom</span>
              </span>
              <span className="text-xs font-mono font-bold text-[#344ea2] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-lg">
                {zoomPercent}%
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => updatePartial({ zoom: viewport.zoom - 0.15 }, true)}
                className="w-8 h-8 rounded-xl bg-white hover:bg-stone-200 border border-stone-300 flex items-center justify-center text-stone-700 shrink-0 cursor-pointer transition-colors"
                title="Zoom Out (-15%)"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <input
                type="range"
                min={50}
                max={350}
                step={5}
                value={zoomPercent}
                onChange={(e) => updatePartial({ zoom: Number(e.target.value) / 100 }, false)}
                onPointerUp={() => onUpdateViewport(latestViewportRef.current, { persist: true })}
                onMouseUp={() => onUpdateViewport(latestViewportRef.current, { persist: true })}
                onTouchEnd={() => onUpdateViewport(latestViewportRef.current, { persist: true })}
                className="flex-1 accent-[#344ea2] cursor-pointer"
              />
              <button
                type="button"
                onClick={() => updatePartial({ zoom: viewport.zoom + 0.15 }, true)}
                className="w-8 h-8 rounded-xl bg-white hover:bg-stone-200 border border-stone-300 flex items-center justify-center text-stone-700 shrink-0 cursor-pointer transition-colors"
                title="Zoom In (+15%)"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Zoom Pills + Fit Toggle */}
            <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
              <div className="flex items-center gap-1 flex-wrap">
                {ZOOM_PRESETS.map((zp) => {
                  const active = Math.abs(viewport.zoom - zp.value) < 0.03;
                  return (
                    <button
                      key={zp.label}
                      type="button"
                      onClick={() => updatePartial({ zoom: zp.value }, true)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#344ea2] text-white shadow-2xs'
                          : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-100'
                      }`}
                    >
                      {zp.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center rounded-lg bg-white border border-stone-200 p-0.5 text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => updatePartial({ fit: 'cover' }, true)}
                  className={`px-2 py-1 rounded-md flex items-center gap-1 cursor-pointer transition-colors ${
                    viewport.fit === 'cover' ? 'bg-stone-900 text-white' : 'text-stone-600 hover:text-stone-900'
                  }`}
                  title="Fill table stage edge-to-edge"
                >
                  <Maximize2 className="w-3 h-3" />
                  <span>Fill</span>
                </button>
                <button
                  type="button"
                  onClick={() => updatePartial({ fit: 'contain' }, true)}
                  className={`px-2 py-1 rounded-md flex items-center gap-1 cursor-pointer transition-colors ${
                    viewport.fit === 'contain' ? 'bg-stone-900 text-white' : 'text-stone-600 hover:text-stone-900'
                  }`}
                  title="Show entire map without cropping edges"
                >
                  <Minimize2 className="w-3 h-3" />
                  <span>Fit All</span>
                </button>
              </div>
            </div>
          </div>

          {/* 2. Optional White Table Border (Character Sheets & Food Space) */}
          <div
            className={`p-3.5 rounded-2xl border transition-colors space-y-3 ${
              viewport.borderEnabled
                ? 'bg-amber-50/70 border-amber-300'
                : 'bg-stone-50 border-stone-200'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
                  <Square className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>White Table Border</span>
                </div>
                <p className="text-[11px] text-stone-600 mt-0.5 leading-snug">
                  Projects a clean white frame around the map for character sheets, dice &amp; food.
                </p>
              </div>

              {/* Accessible Toggle Switch */}
              <button
                type="button"
                role="switch"
                aria-checked={viewport.borderEnabled}
                onClick={() => updatePartial({ borderEnabled: !viewport.borderEnabled }, true)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                  viewport.borderEnabled ? 'bg-emerald-600' : 'bg-stone-300'
                }`}
              >
                <span
                  className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-sm transition-transform ${
                    viewport.borderEnabled ? 'translate-x-5.5' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {viewport.borderEnabled && (
              <div className="space-y-2 pt-2 border-t border-amber-200/80">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-stone-700">Border Margin Width</span>
                  <span className="font-mono font-bold text-amber-900">{viewport.borderSize}%</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={26}
                  step={1}
                  value={viewport.borderSize}
                  onChange={(e) => updatePartial({ borderSize: Number(e.target.value) }, false)}
                  onPointerUp={() => onUpdateViewport(latestViewportRef.current, { persist: true })}
                  onMouseUp={() => onUpdateViewport(latestViewportRef.current, { persist: true })}
                  onTouchEnd={() => onUpdateViewport(latestViewportRef.current, { persist: true })}
                  className="w-full accent-amber-600 cursor-pointer"
                />
                <div className="grid grid-cols-4 gap-1.5">
                  {BORDER_SIZE_PRESETS.map((bp) => {
                    const active = viewport.borderSize === bp.value;
                    return (
                      <button
                        key={bp.label}
                        type="button"
                        onClick={() => updatePartial({ borderSize: bp.value }, true)}
                        className={`py-1 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                          active
                            ? 'bg-stone-900 text-white shadow-2xs'
                            : 'bg-white border border-amber-200 text-stone-700 hover:bg-amber-100/60'
                        }`}
                      >
                        {bp.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
