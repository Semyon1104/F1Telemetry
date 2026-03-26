import React, { useRef } from 'react';
import {
  ComposedChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { Box, Typography, Button } from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import html2canvas from 'html2canvas';

interface LapTimeChartProps {
  data: any;
  selectedDrivers: string[];
  chartMode: ChartMode;
}

interface BestLapData {
  driver: string;
  lap: number;
  time: number;
  timeFormatted: string;
  color: string;
}

type ChartMode = 'pace' | 'bestLaps';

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

const LineChartTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <Box sx={{ bgcolor: 'white', p: 1.5, border: '1px solid #ccc', borderRadius: 1, boxShadow: 1 }}>
        <Typography variant="body2" fontWeight="bold" mb={0.5}>
          Круг {label}
        </Typography>
        {payload.map((entry: any, index: number) => (
          <Typography key={index} variant="body2" sx={{ color: entry.color }}>
            {entry.name11}: {formatTime(entry.value)}
          </Typography>
        ))}
      </Box>
    );
  }
  return null;
};

const LapTimeChart: React.FC<LapTimeChartProps> = ({ data, selectedDrivers, chartMode }) => {
  const chartRef = useRef<HTMLDivElement>(null);

  const handleExportPNG = async () => {
    if (!chartRef.current) return;

    try {
      const button = document.getElementById('export-btn');
      if (button) {
        button.textContent = 'Сохранение...';
        button.setAttribute('disabled', 'true');
      }

      const canvas = await html2canvas(chartRef.current, {
        scale: 2,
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

  // Находим лучшие круги для выбранных гонщиков
  const bestLapsData: BestLapData[] = [];

  selectedDrivers.forEach((driver, index) => {
    if (data[driver]) {
      let bestTime = Infinity;
      let bestLapNum = -1;
      data[driver].forEach((time: number | null, idx: number) => {
        if (time !== null && time < bestTime) {
          bestTime = time;
          bestLapNum = idx + 1;
        }
      });
      if (bestTime !== Infinity && bestLapNum > 0) {
        bestLapsData.push({
          driver,
          lap: bestLapNum,
          time: bestTime,
          timeFormatted: formatTime(bestTime),
          color: colorPalette[index % colorPalette.length]
        });
      }
    }
  });

  // Сортируем по времени (от лучшего к худшему)
  bestLapsData.sort((a, b) => a.time - b.time);

  // Подготовка данных для линейного графика
  const chartData = data.laps.map((lap: number, index: number) => {
    const point: any = { lap };
    selectedDrivers.forEach((driver) => {
      if (data[driver] && data[driver][index] !== null) {
        point[driver] = data[driver][index];
      }
    });
    return point;
  });

  // Находим минимальное и максимальное время для настройки оси Y линейного графика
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

  const range = maxTime - minTime;
  const padding = range * 0.05;
  const yDomain = [minTime - padding, maxTime + padding];

  const bestLapsTickDrivers = bestLapsData.map((lap) => lap.driver);
  const bestLapsUniqueTimes = Array.from(new Set(bestLapsData.map((lap) => lap.time))).sort(
    (a, b) => a - b
  );
  // Не выводим все времена на X-ось, иначе подписи легко налезают друг на друга.
  // Y-ось (пилоты) оставляем полностью, а по времени ограничиваем тики.
  const bestLapsTickTimes = bestLapsUniqueTimes.length <= 8 ? bestLapsUniqueTimes : undefined;

  return (
    <Box>
      <Box sx={{ mb: 2, display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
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

      <Box ref={chartRef} sx={{ width: '100%', bgcolor: 'white', p: 2, borderRadius: 1 }}>
        {chartMode === 'pace' ? (
          // Линейный график темпов
          <>
            <Typography variant="h6" gutterBottom sx={{ mb: 2, textAlign: 'center' }}>
              Темп гонщиков по кругам
            </Typography>
            <ResponsiveContainer width="100%" height={600}>
              <ComposedChart data={chartData} margin={{ top: 20, right: 40, left: 30, bottom: 40 }}>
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
                <Tooltip content={<LineChartTooltip />} />
                <Legend
                  verticalAlign="bottom"
                  height={60}
                  wrapperStyle={{
                    paddingTop: '10px',
                    fontSize: '12px'
                  }}
                  formatter={(value) => {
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
              </ComposedChart>
            </ResponsiveContainer>
          </>
        ) : (
          // Гистограмма лучших кругов
          <>
            <Typography variant="h6" gutterBottom sx={{ mb: 2, textAlign: 'center' }}>
              Лучшие круги
            </Typography>

            {bestLapsData.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height={500}>
                  <ComposedChart
                    data={bestLapsData}
                    layout="vertical"
                    margin={{ top: 20, right: 80, left: 80, bottom: 70 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      type="number"
                      tickFormatter={formatTime}
                      label={{
                        value: 'Время круга',
                        position: 'bottom',
                        offset: 25,
                        fontSize: 12
                      }}
                      interval="preserveStartEnd"
                      minTickGap={30}
                      ticks={bestLapsTickTimes}
                      tickCount={bestLapsTickTimes ? undefined : Math.min(6, bestLapsUniqueTimes.length)}
                      domain={['auto', 'auto']}
                    />
                    <YAxis
                      type="category"
                      dataKey="driver"
                      tick={{ fontSize: 12, fontWeight: 'bold' }}
                      width={70}
                      interval={0}
                      minTickGap={0}
                      ticks={bestLapsTickDrivers}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const data = payload[0].payload;
                          return (
                            <Box sx={{ bgcolor: 'white', p: 1.5, border: '1px solid #ccc', borderRadius: 1, boxShadow: 1 }}>
                              <Typography variant="body2" fontWeight="bold">
                                {data.driver}
                              </Typography>
                              <Typography variant="body2">
                                Круг: {data.lap}
                              </Typography>
                              <Typography variant="body2" sx={{ color: data.color, fontWeight: 'bold' }}>
                                Время: {data.timeFormatted}
                              </Typography>
                            </Box>
                          );
                        }
                        return null;
                      }}
                    />
                    <Bar
                      dataKey="time"
                      name="Лучший круг"
                      barSize={40}
                    >
                      {bestLapsData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </ComposedChart>
                </ResponsiveContainer>

                {/* Отдельная легенда под графиком */}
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
                  {bestLapsData.map((lap) => (
                    <Box
                      key={lap.driver}
                      sx={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 1,
                        px: 1.5,
                        py: 0.5,
                        borderRadius: 1,
                        bgcolor: `${lap.color}10`,
                        border: `1px solid ${lap.color}30`,
                      }}
                    >
                      <Box
                        sx={{
                          width: 12,
                          height: 12,
                          backgroundColor: lap.color,
                          borderRadius: '2px',
                          flex: '0 0 auto',
                        }}
                      />
                      <Typography variant="caption" sx={{ fontWeight: 'medium', fontSize: '0.75rem' }}>
                        {lap.driver}
                      </Typography>
                      <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.7rem' }}>
                        ({lap.timeFormatted})
                      </Typography>
                    </Box>
                  ))}
                </Box>
              </>
            ) : (
              <Box sx={{ textAlign: 'center', py: 8 }}>
                <Typography color="text.secondary">
                  Нет данных о лучших кругах для выбранных гонщиков
                </Typography>
              </Box>
            )}
          </>
        )}
      </Box>
    </Box>
  );
};

export default LapTimeChart;