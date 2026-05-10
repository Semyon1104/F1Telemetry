import React from 'react';
import {
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Box, Typography } from '@mui/material';
import { getDriverColor, getTextColor } from '../utils/driverColors';

// Единый шрифт для всего графика
const CHART_FONT_FAMILY = "'Formula1-Bold_web_0'";

interface PaceChartProps {
  data: any[];
  selectedDrivers: string[];
  colorPalette: string[];
  formatTime: (seconds: number) => string;
  yDomain: [number, number];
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

const LineChartTooltip = ({ active, payload, label, formatTime }: any) => {
  if (active && payload && payload.length) {
    return (
      <Box sx={{ bgcolor: 'white', p: 1.5, border: '1px solid #ccc', borderRadius: 1, boxShadow: 1 }}>
        <Typography variant="body2" fontWeight="bold" sx={{ fontFamily: CHART_FONT_FAMILY, mb: 0.5 }}>
          LAP {label}
        </Typography>
        {payload.map((entry: any, index: number) => (
          <Typography key={index} variant="body2" sx={{ color: entry.color, fontFamily: CHART_FONT_FAMILY }}>
            {entry.name}: {formatTime(entry.value)}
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
  colorPalette,
  formatTime,
  yDomain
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

  return (
    <>
      <ResponsiveContainer width="100%" height={600}>
        <ComposedChart data={data} margin={{ top: 20, right: 40, left: 30, bottom: 40 }}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis
            dataKey="lap"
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
            interval={Math.floor(data.length / 15)}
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
            borderStyle = `2px dashed ${needsOutline ? '#333' : color}`;
          } else if (needsOutline) {
            borderStyle = `1px solid #333`;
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
      </Box>
    </>
  );
};

export default PaceChart;