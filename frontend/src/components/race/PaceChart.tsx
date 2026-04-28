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

interface PaceChartProps {
  data: any[];
  selectedDrivers: string[];
  colorPalette: string[];
  formatTime: (seconds: number) => string;
  yDomain: [number, number];
}

const LineChartTooltip = ({ active, payload, label, formatTime }: any) => {
  if (active && payload && payload.length) {
    return (
      <Box sx={{ bgcolor: 'white', p: 1.5, border: '1px solid #ccc', borderRadius: 1, boxShadow: 1 }}>
        <Typography variant="body2" fontWeight="bold" mb={0.5}>
          Круг {label}
        </Typography>
        {payload.map((entry: any, index: number) => (
          <Typography key={index} variant="body2" sx={{ color: entry.color }}>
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
  return (
    <>
      <ResponsiveContainer width="100%" height={600}>
        <ComposedChart data={data} margin={{ top: 20, right: 40, left: 30, bottom: 40 }}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis
            dataKey="lap"
            label={{ value: 'Номер круга', position: 'insideBottom', offset: -15, fontSize: 12 }}
            tick={{ fontSize: 11 }}
            interval={Math.floor(data.length / 15)}
          />
          <YAxis
            tickFormatter={formatTime}
            domain={yDomain}
            label={{ value: 'Время круга', angle: -90, position: 'insideLeft', offset: -15, fontSize: 12 }}
            tick={{ fontSize: 11 }}
          />
          <Tooltip content={<LineChartTooltip formatTime={formatTime} />} />
          {selectedDrivers.map((driver, index) => (
            <Line
              key={driver}
              type="monotone"
              dataKey={driver}
              stroke={colorPalette[index % colorPalette.length]}
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 7, fill: colorPalette[index % colorPalette.length], stroke: 'white', strokeWidth: 2 }}
              connectNulls={false}
            />
          ))}
        </ComposedChart>
      </ResponsiveContainer>

      <Box
        sx={{
          width: '100%',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          alignItems: 'center',
          gap: 1.5,
          mt: 3,
          pt: 1,
          borderTop: '1px solid',
          borderColor: 'divider',
        }}
      >
        {selectedDrivers.map((driver, index) => {
          const color = colorPalette[index % colorPalette.length];
          return (
            <Box
              key={driver}
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 1,
                px: 1.5,
                py: 0.5,
                borderRadius: 1,
                bgcolor: `${color}10`,
                border: `1px solid ${color}30`,
              }}
            >
              <Box
                sx={{
                  width: 12,
                  height: 12,
                  backgroundColor: color,
                  borderRadius: '2px',
                  flex: '0 0 auto',
                }}
              />
              <Typography variant="caption" sx={{ fontWeight: 'medium', fontSize: '0.75rem' }}>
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