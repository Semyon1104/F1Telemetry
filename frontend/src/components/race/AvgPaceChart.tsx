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

interface AvgPaceData {
  driver: string;
  avgTime: number;
  avgTimeFormatted: string;
  color: string;
}

interface AvgPaceChartProps {
  data: AvgPaceData[];
  colorPalette: string[];
  formatTime: (seconds: number) => string;
  domain: [number, number] | 'auto';
}

const AvgPaceChart: React.FC<AvgPaceChartProps> = ({ data, colorPalette, formatTime, domain }) => {
  return (
    <>
      <ResponsiveContainer width="100%" height={500}>
        <ComposedChart
          data={data}
          layout="vertical"
          margin={{ top: 20, right: 80, left: 80, bottom: 70 }}
        >
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis
            type="number"
            tickFormatter={formatTime}
            label={{
              value: 'Средний темп',
              position: 'bottom',
              offset: 25,
              fontSize: 12,
            }}
            tickCount={6}
            minTickGap={30}
            domain={domain}
          />
          <YAxis
            type="category"
            dataKey="driver"
            tick={{ fontSize: 12, fontWeight: 'bold' }}
            width={70}
            interval={0}
            minTickGap={0}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (active && payload && payload.length) {
                const d = payload[0].payload as AvgPaceData;
                return (
                  <Box sx={{ bgcolor: 'white', p: 1.5, border: '1px solid #ccc', borderRadius: 1, boxShadow: 1 }}>
                    <Typography variant="body2" fontWeight="bold">
                      {d.driver}
                    </Typography>
                    <Typography variant="body2">
                      Среднее время: {d.avgTimeFormatted}
                    </Typography>
                  </Box>
                );
              }
              return null;
            }}
          />
          <Bar dataKey="avgTime" name="Средний темп" barSize={40}>
            {data.map((entry, index) => (
              <Cell key={`avg-cell-${entry.driver}`} fill={entry.color} />
            ))}
          </Bar>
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
        {data.map((item) => (
          <Box
            key={item.driver}
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 1,
              px: 1.5,
              py: 0.5,
              borderRadius: 1,
              bgcolor: `${item.color}10`,
              border: `1px solid ${item.color}30`,
            }}
          >
            <Box
              sx={{
                width: 12,
                height: 12,
                backgroundColor: item.color,
                borderRadius: '2px',
                flex: '0 0 auto',
              }}
            />
            <Typography variant="caption" sx={{ fontWeight: 'medium', fontSize: '0.75rem' }}>
              {item.driver}
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.7rem' }}>
              ({item.avgTimeFormatted})
            </Typography>
          </Box>
        ))}
      </Box>
    </>
  );
};

export default AvgPaceChart;