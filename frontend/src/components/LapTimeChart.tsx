import React, { useRef } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { Box, Typography, Button } from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import html2canvas from 'html2canvas';

interface LapTimeChartProps {
  data: any;
  selectedDrivers: string[];
}

// Базовая цветовая схема для порядка выбора
const colorPalette = [
  '#E3002C', // 1 - Красный
  '#1E41B0', // 2 - Синий
  '#00C853', // 3 - Зеленый
  '#FFD700', // 4 - Желтый
  '#FF8000', // 5 - Оранжевый
  '#9C27B0', // 6 - Фиолетовый
  '#00BCD4', // 7 - Голубой
  '#FF69B4', // 8 - Розовый
  '#795548', // 9 - Коричневый
  '#607D8B', // 10 - Серо-синий
  '#FF5722', // 11 - Оранжево-красный
  '#4CAF50', // 12 - Светло-зеленый
  '#FFC107', // 13 - Янтарный
  '#E91E63', // 14 - Малиновый
  '#3F51B5', // 15 - Индиго
  '#009688', // 16 - Бирюзовый
  '#CDDC39', // 17 - Лайм
  '#FF4081', // 18 - Розовый
];

const formatTime = (seconds: number): string => {
  if (!seconds || isNaN(seconds)) return 'N/A';
  const minutes = Math.floor(seconds / 60);
  const secs = (seconds % 60).toFixed(3);
  return `${minutes}:${secs.padStart(6, '0')}`;
};

const CustomTooltip = ({ active, payload, label }: any) => {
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

const LapTimeChart: React.FC<LapTimeChartProps> = ({ data, selectedDrivers }) => {
  const chartRef = useRef<HTMLDivElement>(null);

  const handleExportPNG = async () => {
    if (!chartRef.current) return;

    try {
      // Показываем индикатор загрузки
      const button = document.getElementById('export-btn');
      if (button) {
        button.textContent = 'Сохранение...';
        button.setAttribute('disabled', 'true');
      }

      const canvas = await html2canvas(chartRef.current, {
        scale: 2, // Высокое разрешение
        backgroundColor: '#ffffff',
        logging: false,
        useCORS: true
      });

      const link = document.createElement('a');
      const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
      link.download = `race_pace_${timestamp}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();

    } catch (error) {
      console.error('Ошибка при сохранении графика:', error);
      alert('Ошибка при сохранении графика');
    } finally {
      // Восстанавливаем кнопку
      const button = document.getElementById('export-btn');
      if (button) {
        button.textContent = 'Сохранить график как PNG';
        button.removeAttribute('disabled');
      }
    }
  };

  if (!data || !data.laps) {
    return (
      <Box sx={{ textAlign: 'center', py: 4 }}>
        <Typography>Нет данных для отображения</Typography>
      </Box>
    );
  }

  // Подготовка данных для графика
  const chartData = data.laps.map((lap: number, index: number) => {
    const point: any = { lap };
    selectedDrivers.forEach((driver) => {
      if (data[driver] && data[driver][index] !== null) {
        point[driver] = data[driver][index];
      }
    });
    return point;
  });

  // Находим минимальное и максимальное время для настройки оси Y
  let minTime = Infinity;
  let maxTime = -Infinity;
  selectedDrivers.forEach((driver) => {
    if (data[driver]) {
      const validTimes = data[driver].filter((t: number | null) => t !== null);
      if (validTimes.length > 0) {
        minTime = Math.min(minTime, Math.min(...validTimes));
        maxTime = Math.max(maxTime, Math.max(...validTimes));
      }
    }
  });

  // Уменьшаем отступы, чтобы изменения были заметнее
  const range = maxTime - minTime;
const padding = range * 0.05; // 5% от диапазона
const yDomain = [minTime - padding, maxTime + padding];

  return (
    <Box>
      <Box ref={chartRef} sx={{ width: '100%', bgcolor: 'white', p: 2, borderRadius: 1 }}>
        <Typography variant="h6" gutterBottom sx={{ mb: 2, textAlign: 'center' }}>
          Темп гонщиков по кругам
        </Typography>
        <Typography variant="body2" gutterBottom sx={{ mb: 2, textAlign: 'center', color: 'text.secondary' }}>
          Гран-при Китай
        </Typography>
        <ResponsiveContainer width="100%" height={600}>
          <LineChart data={chartData} margin={{ top: 20, right: 40, left: 30, bottom: 40 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis
              dataKey="lap"
              label={{ value: 'Номер круга', position: 'insideBottom', offset: -15, fontSize: 12 }}
              tick={{ fontSize: 11 }}
              interval={Math.floor(data.laps.length / 15)}
            />
            <YAxis
              tickFormatter={formatTime}
              domain={yDomain}
              label={{ value: 'Время круга', angle: -90, position: 'insideLeft', offset: -15, fontSize: 12 }}
              tick={{ fontSize: 11 }}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend
              verticalAlign="bottom"
              height={50}
              wrapperStyle={{
                paddingTop: '20px',
                fontSize: '12px'
              }}
              formatter={(value, entry) => {
                const index = selectedDrivers.indexOf(value);
                const color = colorPalette[index % colorPalette.length];
                return (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{
                      display: 'inline-block',
                      width: '12px',
                      height: '12px',
                      backgroundColor: color,
                      borderRadius: '2px'
                    }} />
                    {value}
                  </span>
                );
              }}
            />
            {selectedDrivers.map((driver, index) => (
              <Line
                key={driver}
                type="monotone"
                dataKey={driver}
                stroke={colorPalette[index % colorPalette.length]}
                strokeWidth={2.5}
                dot={{ r: 3.5, fill: colorPalette[index % colorPalette.length] }}
                activeDot={{ r: 7, fill: colorPalette[index % colorPalette.length], stroke: 'white', strokeWidth: 2 }}
                connectNulls={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </Box>

      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
        <Button
          id="export-btn"
          variant="contained"
          startIcon={<DownloadIcon />}
          onClick={handleExportPNG}
          sx={{ textTransform: 'none' }}
        >
          Сохранить график как PNG
        </Button>
      </Box>
    </Box>
  );
};

export default LapTimeChart;