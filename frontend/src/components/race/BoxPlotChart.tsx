// src/components/race/BoxPlotChart.tsx
import React, { useRef, useEffect, useState } from 'react';
import { Box, Typography } from '@mui/material';
import { getDriverColor, getTextColor } from '../utils/driverColors';

// Единый шрифт для всего графика
const CHART_FONT_FAMILY = "'Formula1-Bold_web_0'";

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

const getDriverCode = (driverName: string): string => {
  const nameParts = driverName.split(' ');
  const lastName = nameParts[nameParts.length - 1];
  return lastName.slice(0, 3).toUpperCase();
};

// Функция для определения, нужна ли обводка для светлых цветов
const needsBorderOutline = (color: string): boolean => {
  const lightColors = ['#FFFFFF', '#FFF', '#F0F0F0', '#FAFAFA', '#FFFFF0', '#F5F5DC', '#FFFAFA', '#F0FFF0', '#F0FFFF', '#FFF0F5'];
  return lightColors.includes(color.toUpperCase()) || getTextColor(color) === '#000';
};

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

    const lowerWhisker = min;
    const upperWhisker = Math.min(max, q3 + 0.5 * iqr);

    const valuesInWhiskers = times.filter(t => t >= lowerWhisker && t <= upperWhisker);
    valuesInWhiskers.sort((a, b) => a - b);

    let median = medianAll;
    if (valuesInWhiskers.length > 0) {
      median = valuesInWhiskers[Math.floor(valuesInWhiskers.length * 0.5)];
    }

    return { min, max, q1, median, q3, lowerWhisker, upperWhisker };
  };

  // Подготавливаем данные с цветами гонщиков
  const boxData: BoxPlotData[] = [];
  selectedDrivers.forEach((driver) => {
    const times = data[driver]?.filter((t: number | null) => t !== null) as number[];
    if (times?.length) {
      const driverCode = getDriverCode(driver);
      const color = getDriverColor(driverCode, '2026');
      const stats = calculateStats(times);
      boxData.push({ driver, ...stats, color });
    }
  });
  boxData.sort((a, b) => a.median - b.median);

  useEffect(() => {
    if (!containerRef.current) return;
    const resizeObserver = new ResizeObserver(entries => {
      for (const entry of entries) {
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
    ctx.fillStyle = '#cfcfcf';  // ← задай нужный цвет
ctx.fillRect(0, 0, width, height);

    const margin = { top: 50, right: 80, bottom: 30, left: 90 };
    const plotWidth = width - margin.left - margin.right;
    const plotHeight = height - margin.top - margin.bottom;
    if (plotWidth <= 0 || plotHeight <= 0) return;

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
    ctx.font = `13px ${CHART_FONT_FAMILY}`;

    // Ось Y и сетка
    ctx.beginPath();
    ctx.moveTo(margin.left + 30, margin.top);
    ctx.lineTo(margin.left + 30, margin.top + plotHeight);
    ctx.lineTo(margin.left + plotWidth, margin.top + plotHeight);
    ctx.stroke();

    const yTickCount = 6;
    for (let i = 0; i <= yTickCount; i++) {
      const value = yStart + (i / yTickCount) * (yEnd - yStart);
      const y = getY(value);
      ctx.fillStyle = '#222';
      ctx.fillText(formatTime(value), margin.left - 50, y+ 4);
      ctx.beginPath();
      ctx.moveTo(margin.left + 30, y);
      ctx.lineTo(margin.left + plotWidth, y);
      ctx.stroke();
      ctx.strokeStyle = '#aaa';
    }

    ctx.fillStyle = '#222';
    ctx.font = `bold 14px ${CHART_FONT_FAMILY}`;
    ctx.fillText('LAP TIME', margin.left - 55, margin.top - 30);

    // Подписи гонщиков
    ctx.font = `bold 13px ${CHART_FONT_FAMILY}`;
    boxData.forEach((d, i) => {
      const x = xPositions[i];
      ctx.save();
      ctx.translate(x, margin.top + plotHeight + 8);
      ctx.rotate(-0.5);
      ctx.fillStyle = d.color;
      ctx.fillText(d.driver, 0, 0);
      ctx.restore();
    });

    ctx.font = `bold 14px ${CHART_FONT_FAMILY}`;
    ctx.fillStyle = '#222';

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
      ctx.fillStyle = `${d.color}40`;
      ctx.fillRect(centerX - halfWidth, boxTop, barWidth, boxHeight);
      ctx.strokeStyle = d.color;
      ctx.lineWidth = 2;
      ctx.strokeRect(centerX - halfWidth, boxTop, barWidth, boxHeight);

      // Медиана
      ctx.beginPath();
      ctx.moveTo(centerX - halfWidth, yMed);
      ctx.lineTo(centerX + halfWidth, yMed);
      ctx.lineWidth = 4;
      ctx.stroke();
    });

    ctx.restore();
  }, [boxData, dimensions, formatTime]);

  if (!boxData.length) return <Box sx={{ p: 4, textAlign: 'center' }}>No data available</Box>;

  return (
    <Box ref={containerRef} sx={{ width: '100%', minHeight: 650, overflowX: 'auto' }}>
      <canvas ref={canvasRef} style={{ width: '100%', height: 'auto', background: '#fff', display: 'block' }} />
      <Box sx={{ display: 'flex', justifyContent: 'center', gap: 6, mt: 0, pt: 2   , flexWrap: 'wrap' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box width={35} height={4} bgcolor="#333" />
          <Typography variant="caption" sx={{ fontFamily: CHART_FONT_FAMILY, fontSize: '0.7rem' }}>MEDIAN</Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box width={35} height={28} bgcolor="#88888840" border="2px solid #888" borderRadius={1} />
          <Typography variant="caption" sx={{ fontFamily: CHART_FONT_FAMILY, fontSize: '0.7rem' }}>Q1–Q3 (50% of laps)</Typography>
        </Box>
      </Box>
    </Box>
  );
};

export default BoxPlotChart;