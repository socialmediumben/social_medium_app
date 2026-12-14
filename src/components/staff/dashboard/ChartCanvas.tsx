'use client';

import React, { useEffect, useRef } from 'react';
import Chart, { ChartConfiguration } from 'chart.js/auto';

interface ChartCanvasProps {
  config: ChartConfiguration | null;
  heightClass?: string;
  emptyMessage?: string;
  isLoading?: boolean;
  error?: string | null;
}

export function ChartCanvas({
  config,
  heightClass = 'h-[320px] sm:h-[340px]',
  emptyMessage = 'No data available for the selected range.',
  isLoading = false,
  error = null,
}: ChartCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }

    if (!config || !canvasRef.current || isLoading || error) {
      return;
    }

    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;

    chartRef.current = new Chart(ctx, config);

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [config, isLoading, error]);

  if (isLoading) {
    return (
      <div className={`${heightClass} w-full flex flex-col items-center justify-center gap-2 rounded-xl bg-stone-50/70 border border-dashed border-stone-200 text-stone-500 text-xs font-medium`}>
        <div className="w-5 h-5 rounded-full border-2 border-indigo-200 border-t-indigo-600 animate-spin" />
        <span>Loading chart data...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`${heightClass} w-full flex items-center justify-center rounded-xl bg-rose-50/70 border border-rose-200 px-4 text-center text-rose-700 text-xs font-medium`}>
        {error}
      </div>
    );
  }

  if (!config) {
    return (
      <div className={`${heightClass} w-full flex items-center justify-center rounded-xl bg-stone-50/70 border border-dashed border-stone-200 px-4 text-center text-stone-400 text-xs italic`}>
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className={`relative w-full ${heightClass}`}>
      <canvas ref={canvasRef} />
    </div>
  );
}
