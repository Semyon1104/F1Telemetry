import React from 'react';
import {
  ComposedChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { Box, Typography } from '@mui/material';
import { getDriverColor, getTextColor } from '../utils/driverColors';

// Единый шрифт для всего графика
const CHART_FONT_FAMILY = "'Formula1-Bold_web_0'";

interface AvgPaceData {
  driver: string;
  avgTime: number;
  avgTimeFormatted: string;
  color?: string;
}

interface AvgPaceChartProps {
  data: AvgPaceData[];
  colorPalette: string[];
  formatTime: (seconds: number) => string;
  domain: [number, number] | 'auto';
  marginTop?: number;      // отступ сверху (можно регулировать)
  marginBottom?: number;   // отступ снизу (для расстояния до легенды)
}

const getDriverCode = (driverName: string): string => {
  const nameParts = driverName.split(' ');
  const lastName = nameParts[nameParts.length - 1];
  return lastName.slice(0, 3).toUpperCase();
};

const AvgPaceChart: React.FC<AvgPaceChartProps> = ({
  data,
  formatTime,
  domain,
  marginTop = 20,
  marginBottom = 70
}) => {
  const colorUsage: { [key: string]: number } = {};

  const preparedData = data.map((item) => {
    const driverCode = getDriverCode(item.driver);
    const color = getDriverColor(driverCode, '2026');
    return {
      ...item,
      color: color
    };
  });

  preparedData.sort((a, b) => a.avgTime - b.avgTime);

  // Динамическая толщина полос в зависимости от количества гонщиков
  const getBarSize = () => {
    const count = preparedData.length;
    if (count <= 3) return 80;
    if (count <= 5) return 60;
    if (count <= 8) return 45;
    if (count <= 12) return 35;
    return 25;
  };

  const barSize = getBarSize();

  // Динамическая ширина YAxis в зависимости от количества гонщиков
  const getYAxisWidth = () => {
    const count = preparedData.length;
    if (count <= 3) return 100;
    if (count <= 5) return 90;
    if (count <= 8) return 85;
    return 80;
  };

  return (
    <>
      <ResponsiveContainer width="100%" height={500}>
        <ComposedChart
          data={preparedData}
          layout="vertical"
          margin={{ top: marginTop, right: 80, left: 80, bottom: marginBottom }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#666" strokeWidth={0.2}/>
          <XAxis
            type="number"
            tickFormatter={formatTime}
            tick={{
              fontSize: 11,
              fontFamily: CHART_FONT_FAMILY,
              fontWeight: 500
            }}
            tickCount={6}
            minTickGap={30}
            domain={domain}
          />
          <YAxis
            type="category"
            dataKey="driver"
            tick={{
              fontSize: 12,
              fontWeight: 'bold',
              fontFamily: CHART_FONT_FAMILY
            }}
            width={getYAxisWidth()}
            interval={0}
            minTickGap={0}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (active && payload && payload.length) {
                const d = payload[0].payload;
                return (
                  <Box sx={{ bgcolor: 'white', p: 1.5, border: '1px solid #ccc', borderRadius: 1, boxShadow: 1 }}>
                    <Typography variant="body2" fontWeight="bold" sx={{ color: d.color, fontFamily: CHART_FONT_FAMILY }}>
                      {d.driver}
                    </Typography>
                    <Typography variant="body2" sx={{ fontFamily: CHART_FONT_FAMILY }}>
                      Average Time: {d.avgTimeFormatted}
                    </Typography>
                  </Box>
                );
              }
              return null;
            }}
          />
          <Bar dataKey="avgTime" name="Average Pace" barSize={barSize}>
            {preparedData.map((entry, index) => {
              const colorCount = colorUsage[entry.color] || 0;
              colorUsage[entry.color] = colorCount + 1;
              const isDuplicate = colorCount > 0;

              return (
                <Cell
                  key={`avg-cell-${entry.driver}`}
                  fill={isDuplicate ? `${entry.color}aa` : entry.color}
                />
              );
            })}
          </Bar>
        </ComposedChart>
      </ResponsiveContainer>

      {/* Отступ между графиком и легендой регулируется через marginBottom в Chart */}
      <Box
        sx={{
          width: '100%',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          alignItems: 'center',
          gap: 1.0,
          mt: -6,
        }}
      >
        {preparedData.map((item) => {
          const textColor = getTextColor(item.color);
          return (
            <Box
              key={item.driver}
              sx={{
                display: 'inline-flex',
                alignItems: 'left',
                gap: 1,
                px: 2,
                py: 0.3,
                borderRadius: 1,
                bgcolor: item.color,
                boxShadow: '0 1px 2px rgba(0,0,0,0.3)',
              }}
            >
              <Box
                sx={{
                  width: 10,
                  height: 10,
                  borderRadius: '2x',
                  flex: '0 0 auto',
                  backgroundColor: 'transparent',
                }}
              />
              <Typography variant="caption" sx={{ fontFamily: CHART_FONT_FAMILY, fontSize: '0.8rem', color: textColor }}>
                {item.driver}
              </Typography>
              <Typography variant="caption" sx={{ fontFamily: CHART_FONT_FAMILY, fontSize: '0.8rem', color: textColor }}>
                ({item.avgTimeFormatted})
              </Typography>
            </Box>
          );
        })}
      </Box>
    </>
  );
};

export default AvgPaceChart;