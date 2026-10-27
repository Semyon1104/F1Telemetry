import React from 'react';
import {
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceArea,
  ReferenceDot,
  ResponsiveContainer,
} from 'recharts';
import { Box, Typography } from '@mui/material';
import { getDriverColor, getTextColor } from '../utils/driverColors';
import type { ChartPoint, ChartTooltipProps } from '../../types/charts';
import type { PitStop, RaceControlInterval } from '../../services/api';

// Единый шрифт для всего графика
const CHART_FONT_FAMILY = "'Formula1-Bold_web_0'";

interface PaceChartProps {
  data: ChartPoint[];
  selectedDrivers: string[];
  colorPalette: string[];
  formatTime: (seconds: number) => string;
  yDomain: [number, number];
  raceControlIntervals?: RaceControlInterval[];
  pitStops?: PitStop[];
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

const LineChartTooltip = ({ active, payload, label, formatTime }: ChartTooltipProps & { formatTime: (value: number) => string }) => {
  if (active && payload && payload.length) {
    return (
      <Box sx={{ bgcolor: 'white', p: 1.5, border: '1px solid #ccc', borderRadius: 1, boxShadow: 1 }}>
        <Typography variant="body2" fontWeight="bold" sx={{ fontFamily: CHART_FONT_FAMILY, mb: 0.5 }}>
          LAP {label}
        </Typography>
        {payload.map((entry, index) => (
          <Typography key={index} variant="body2" sx={{ color: entry.color, fontFamily: CHART_FONT_FAMILY }}>
            {entry.name}: {formatTime(Number(entry.value ?? 0))}
          </Typography>
        ))}
      </Box>
    );
  }
  return null;
};

const PaceChart: React.FC<PaceChartProps> = ({
  data,
  selectedDrivers,
  formatTime,
  yDomain,
  raceControlIntervals = [],
  pitStops = [],
}) => {
  // Подготавливаем данные с цветами гонщиков
  const driversWithColors = selectedDrivers.map((driver) => {
    const driverCode = getDriverCode(driver);
    const color = getDriverColor(driverCode, '2026');
    return { driver, color };
  });

  // Сортируем гонщиков
  driversWithColors.sort((a, b) => a.driver.localeCompare(b.driver));

  // Подсчитываем количество вхождений каждого цвета
  const colorCount: { [key: string]: number } = {};
  driversWithColors.forEach(({ color }) => {
    colorCount[color] = (colorCount[color] || 0) + 1;
  });

  // Для каждого гонщика определяем, является ли его цвет дублирующимся
  const colorOccurrence: { [key: string]: number } = {};
  const driversWithDash = driversWithColors.map(({ driver, color }) => {
    if (!colorOccurrence[color]) {
      colorOccurrence[color] = 0;
    }
    colorOccurrence[color]++;
    const isDash = colorOccurrence[color] > 1;
    return { driver, color, isDash };
  });

  const lapNumbers = data
    .map((point) => point.lap)
    .filter((lap): lap is number => Number.isFinite(lap));
  const firstLap = lapNumbers.length ? Math.min(...lapNumbers) : 0;
  const lastLap = lapNumbers.length ? Math.max(...lapNumbers) : 0;
  const chartDomain: [number, number] = [Math.max(0, firstLap - 0.5), lastLap + 0.5];
  const tickStep = Math.max(1, Math.ceil((lastLap - firstLap + 1) / 15));
  const lapTicks: number[] = [];
  for (let lap = firstLap; lap <= lastLap; lap += tickStep) lapTicks.push(lap);
  if (lapTicks.length === 0 || lapTicks[lapTicks.length - 1] !== lastLap) lapTicks.push(lastLap);
  const visibleRaceControlIntervals = raceControlIntervals
    .map((interval) => ({
      ...interval,
      start: Math.max(interval.start_lap - 0.5, chartDomain[0]),
      end: Math.min(interval.end_lap + 0.5, chartDomain[1]),
    }))
    .filter((interval) => interval.end >= interval.start);
  const pitMarkers = pitStops.flatMap((stop) => {
    if (!selectedDrivers.includes(stop.driver_code)) return [];
    const point = data.find((item) => item.lap === stop.lap);
    const value = point?.[stop.driver_code];
    if (typeof value !== 'number' || !Number.isFinite(value)) return [];
    return [{
      ...stop,
      value,
      color: getDriverColor(stop.driver_code, '2026'),
    }];
  });

  return (
    <>
      <ResponsiveContainer width="100%" height={600}>
        <ComposedChart data={data} margin={{ top: 20, right: 40, left: 30, bottom: 40 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#666" strokeWidth={0.0}  />
          <XAxis
            dataKey="lap"
            type="number"
            domain={chartDomain}
            allowDecimals={false}
            ticks={lapTicks}
            label={{
              value: 'LAP NUMBER',
              position: 'insideBottom',
              offset: -15,
              fontSize: 12,
              fontFamily: CHART_FONT_FAMILY,
              fontWeight: 600,
              fill: '#333'
            }}
            tick={{
              fontSize: 11,
              fontFamily: CHART_FONT_FAMILY,
              fontWeight: 500,
              fill: '#333'
            }}
            interval={0}
          />
          <YAxis
            tickFormatter={formatTime}
            domain={yDomain}
            label={{
              value: 'LAP TIME',
              angle: -90,
              position: 'insideLeft',
              offset: -15,
              fontSize: 12,
              fontFamily: CHART_FONT_FAMILY,
              fill: '#333'
            }}
            tick={{
              fontSize: 11,
              fontFamily: CHART_FONT_FAMILY,
              fontWeight: 500,
              fill: '#333'
            }}
          />
          <Tooltip content={<LineChartTooltip formatTime={formatTime} />} />
          {visibleRaceControlIntervals.map((interval, index) => (
            <ReferenceArea
              key={`${interval.type}-${interval.start_lap}-${interval.end_lap}-${index}`}
              x1={interval.start}
              x2={interval.end}
              fill="#FFD54F"
              fillOpacity={0.35}
              stroke="#D4B106"
              strokeOpacity={0.65}
              ifOverflow="hidden"
              label={{
                value: interval.type,
                position: 'insideTop',
                fill: '#6D5200',
                fontSize: 11,
                fontFamily: CHART_FONT_FAMILY,
                fontWeight: 700,
              }}
            />
          ))}
          {driversWithDash.map(({ driver, color, isDash }) => {
            const needsOutline = needsBorderOutline(color);
            return (
              <Line
                key={driver}
                type="monotone"
                dataKey={driver}
                stroke={color}
                strokeWidth={2}
                strokeDasharray={isDash ? '5 5' : 'none'}
                dot={false}
                activeDot={{ r: 7, fill: color, stroke: needsOutline ? '#333' : 'white', strokeWidth: 2 }}
                connectNulls={false}
              />
            );
          })}
          {pitMarkers.map((stop) => {
            const outline = needsBorderOutline(stop.color) ? '#333' : '#FFFFFF';
            return (
              <ReferenceDot
                key={`pit-${stop.lap}-${stop.driver_no}`}
                x={stop.lap}
                y={stop.value}
                r={8}
                fill={stop.color}
                stroke={outline}
                strokeWidth={2}
                ifOverflow="hidden"
                label={{
                  value: 'P',
                  position: 'center',
                  fill: getTextColor(stop.color),
                  fontSize: 9,
                  fontFamily: CHART_FONT_FAMILY,
                  fontWeight: 700,
                }}
              />
            );
          })}
        </ComposedChart>
      </ResponsiveContainer>

      <Box
        sx={{
          width: '100%',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          alignItems: 'center',
          gap: 1,
          mt: -1,
          pt: 1,
          borderColor: 'divider',
        }}
      >
        {driversWithDash.map(({ driver, color, isDash }) => {
          const textColor = getTextColor(color);
          const needsOutline = needsBorderOutline(color);

          // Приоритет: пунктирная обводка (для дубликатов) важнее, чем обводка для светлых цветов
          let borderStyle = 'none';
if (isDash) {
  borderStyle = `4px dashed #333`;  // всегда чёрный для пунктира
} else if (needsOutline) {
  borderStyle = '1px solid #333';
}

          return (
            <Box
              key={driver}
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 1,
                px: 1,
                py: 0.5,
                borderRadius: 1,
                bgcolor: color,
                border: borderStyle,
                boxShadow: '0 1px 2px rgba(0,0,0,0.1)',
              }}
            >
              <Box
                sx={{
                  width: 10,
                  height: 10,
                  borderRadius: '2px',
                  flex: '0',
                  backgroundColor: 'transparent',
                }}
              />
              <Typography variant="caption" sx={{ fontFamily: CHART_FONT_FAMILY, fontSize: '0.8rem', color: textColor }}>
                {driver}
              </Typography>
            </Box>
          );
        })}
        {pitMarkers.length > 0 && (
          <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, px: 1, py: 0.5 }}>
            <Box
              sx={{
                width: 16,
                height: 16,
                borderRadius: '50%',
                bgcolor: '#333',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 9,
                fontFamily: CHART_FONT_FAMILY,
                fontWeight: 700,
              }}
            >
              P
            </Box>
            <Typography variant="caption" sx={{ fontFamily: CHART_FONT_FAMILY, fontSize: '0.75rem', color: '#333' }}>
              PIT STOP
            </Typography>
          </Box>
        )}
      </Box>
    </>
  );
};

export default PaceChart;
