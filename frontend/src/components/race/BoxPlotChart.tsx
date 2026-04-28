// src/components/race/BoxPlotChart.tsx
import React, { useRef, useEffect, useState } from 'react';
import { Box, Typography } from '@mui/material';

interface BoxPlotChartProps {
  data: any;
  selectedDrivers: string[];
  colorPalette: string[];
  formatTime: (seconds: number) => string;
}

interface BoxPlotData {
  driver: string;
  q1: number;
  median: number;
  q3: number;
  min: number;
  max: number;
  color: string;
  lowerWhisker: number;
  upperWhisker: number;
}

const BoxPlotChart: React.FC<BoxPlotChartProps> = ({ data, selectedDrivers, colorPalette, formatTime }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 1000, height: 600 });

  const calculateStats = (times: number[]) => {
    const sorted = [...times].sort((a, b) => a - b);
    const min = sorted[0];
    const max = sorted[sorted.length - 1];
    const q1 = sorted[Math.floor(sorted.length * 0.25)];
    const medianAll = sorted[Math.floor(sorted.length * 0.5)];
    const q3 = sorted[Math.floor(sorted.length * 0.75)];
    const iqr = q3 - q1;

    // Усы ограничиваются реальными min/max
    const lowerWhisker = min;
    const upperWhisker = Math.min(max, q3 + 0.5 * iqr);

    // Находим значения, которые попадают в усы (исключаем выбросы)
    const valuesInWhiskers = times.filter(t => t >= lowerWhisker && t <= upperWhisker);
    valuesInWhiskers.sort((a, b) => a - b);

    // Медиана только среди значений в усах
    let median = medianAll; // fallback
    if (valuesInWhiskers.length > 0) {
      median = valuesInWhiskers[Math.floor(valuesInWhiskers.length * 0.5)];
    }

    return { min, max, q1, median, q3, lowerWhisker, upperWhisker };
  };

  const boxData: BoxPlotData[] = [];
  selectedDrivers.forEach((driver, idx) => {
    const times = data[driver]?.filter((t: number | null) => t !== null) as number[];
    if (times?.length) {
      const stats = calculateStats(times);
      boxData.push({ driver, ...stats, color: colorPalette[idx % colorPalette.length] });
    }
  });
  boxData.sort((a, b) => a.median - b.median);

  useEffect(() => {
    if (!containerRef.current) return;
    const resizeObserver = new ResizeObserver(entries => {
      for (let entry of entries) {
        const { width } = entry.contentRect;
        setDimensions({ width: width - 40, height: 600 });
      }
    });
    resizeObserver.observe(containerRef.current);
    return () => resizeObserver.disconnect();
  }, []);

  useEffect(() => {
    if (!canvasRef.current || boxData.length === 0) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = dimensions;
    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);

    const margin = { top: 50, right: 80, bottom: 100, left: 90 };
    const plotWidth = width - margin.left - margin.right;
    const plotHeight = height - margin.top - margin.bottom;
    if (plotWidth <= 0 || plotHeight <= 0) return;

    // Диапазон оси Y по усам
    const allLower = boxData.map(d => d.lowerWhisker);
    const allUpper = boxData.map(d => d.upperWhisker);
    const yMin = Math.min(...allLower);
    const yMax = Math.max(...allUpper);
    const yRange = yMax - yMin;
    const yPadding = yRange * 0.05;
    const yStart = yMin - yPadding;
    const yEnd = yMax + yPadding;

    const getY = (value: number) => {
      let clamped = value;
      if (clamped < yStart) clamped = yStart;
      if (clamped > yEnd) clamped = yEnd;
      return margin.top + plotHeight - ((clamped - yStart) / (yEnd - yStart)) * plotHeight;
    };

    const barWidth = Math.min(80, plotWidth / boxData.length * 0.7);
    const barSpacing = (plotWidth - barWidth * boxData.length) / (boxData.length + 1);
    const xPositions = boxData.map((_, i) => margin.left + barSpacing + i * (barWidth + barSpacing) + barWidth / 2);

    ctx.save();
    ctx.strokeStyle = '#aaa';
    ctx.fillStyle = '#222';
    ctx.font = '13px Arial';

    // Ось Y и сетка
    ctx.beginPath();
    ctx.moveTo(margin.left, margin.top);
    ctx.lineTo(margin.left, margin.top + plotHeight);
    ctx.lineTo(margin.left + plotWidth, margin.top + plotHeight);
    ctx.stroke();

    const yTickCount = 6;
    for (let i = 0; i <= yTickCount; i++) {
      const value = yStart + (i / yTickCount) * (yEnd - yStart);
      const y = getY(value);
      ctx.fillStyle = '#222';
      ctx.fillText(formatTime(value), margin.left - 50, y + 4);
      ctx.beginPath();
      ctx.moveTo(margin.left - 6, y);
      ctx.lineTo(margin.left, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(margin.left, y);
      ctx.lineTo(margin.left + plotWidth, y);
      ctx.strokeStyle = '#e0e0e0';
      ctx.stroke();
      ctx.strokeStyle = '#aaa';
    }
    ctx.fillStyle = '#222';
    ctx.font = 'bold 14px Arial';
    ctx.fillText('Время круга (секунды)', margin.left - 70, margin.top - 10);

    // Подписи гонщиков
    ctx.font = 'bold 13px Arial';
    boxData.forEach((d, i) => {
      const x = xPositions[i];
      ctx.save();
      ctx.translate(x, margin.top + plotHeight + 8);
      ctx.rotate(-0.5);
      ctx.fillStyle = d.color;
      ctx.fillText(d.driver, 0, 0);
      ctx.restore();
    });
    ctx.font = 'bold 14px Arial';
    ctx.fillStyle = '#222';
    ctx.fillText('Гонщик', margin.left + plotWidth / 2 - 30, margin.top + plotHeight + 60);

    // Рисуем боксплоты
    boxData.forEach((d, i) => {
      const centerX = xPositions[i];
      const yLowerWhisker = getY(d.lowerWhisker);
      const yQ1 = getY(d.q1);
      const yMed = getY(d.median);
      const yQ3 = getY(d.q3);
      const yUpperWhisker = getY(d.upperWhisker);

      const halfWidth = barWidth / 2;

      // Усы
      ctx.beginPath();
      ctx.moveTo(centerX, yLowerWhisker);
      ctx.lineTo(centerX, yQ1);
      ctx.moveTo(centerX, yQ3);
      ctx.lineTo(centerX, yUpperWhisker);
      ctx.strokeStyle = d.color;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Концевые чёрточки
      ctx.beginPath();
      ctx.moveTo(centerX - 8, yLowerWhisker);
      ctx.lineTo(centerX + 8, yLowerWhisker);
      ctx.moveTo(centerX - 8, yUpperWhisker);
      ctx.lineTo(centerX + 8, yUpperWhisker);
      ctx.stroke();

      // Ящик
      const boxTop = Math.min(yQ1, yQ3);
      const boxHeight = Math.abs(yQ3 - yQ1);
      ctx.fillStyle = d.color + '40';
      ctx.fillRect(centerX - halfWidth, boxTop, barWidth, boxHeight);
      ctx.strokeStyle = d.color;
      ctx.lineWidth = 2;
      ctx.strokeRect(centerX - halfWidth, boxTop, barWidth, boxHeight);

      // Медиана (теперь считается только по значениям в усах)
      ctx.beginPath();
      ctx.moveTo(centerX - halfWidth, yMed);
      ctx.lineTo(centerX + halfWidth, yMed);
      ctx.lineWidth = 4;
      ctx.stroke();
    });

    ctx.restore();
  }, [boxData, dimensions, formatTime]);

  if (!boxData.length) return <Box sx={{ p: 4, textAlign: 'center' }}>Нет данных</Box>;

  return (
    <Box ref={containerRef} sx={{ width: '100%', minHeight: 650, overflowX: 'auto' }}>
      <canvas ref={canvasRef} style={{ width: '100%', height: 'auto', background: '#fff', display: 'block' }} />
      <Box sx={{ display: 'flex', justifyContent: 'center', gap: 4, mt: 3, pt: 2, borderTop: '1px solid #ddd', flexWrap: 'wrap' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Box width={35} height={4} bgcolor="#333" /> Медиана </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Box width={35} height={28} bgcolor="#88888840" border="2px solid #888" borderRadius={1} /> Q1–Q3 (50% кругов)</Box>
      </Box>
    </Box>
  );
};

export default BoxPlotChart;