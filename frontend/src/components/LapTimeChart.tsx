import React, { useRef, useState, useEffect } from 'react';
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

interface AvgPaceData {
  driver: string;
  avgTime: number;
  avgTimeFormatted: string;
  color: string;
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

const LineChartTooltip = ({ active, payload, label }: any) => {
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

const LapTimeChart: React.FC<LapTimeChartProps> = ({ data, selectedDrivers, chartMode }) => {
  const chartRef = useRef<HTMLDivElement>(null);
  const [paceSubMode, setPaceSubMode] = useState<'line' | 'avg'>('line');
  const [bestLapsSubMode, setBestLapsSubMode] = useState<'bars' | 'stars'>('stars');

  // При переключении основного типа графика возвращаемся к линейному темпу.
  useEffect(() => {
    if (chartMode === 'pace') return;
    setPaceSubMode('line');
  }, [chartMode]);

  // По умолчанию при выборе "лучшие круги" показываем график со звёздами.
  useEffect(() => {
    if (chartMode === 'bestLaps') setBestLapsSubMode('stars');
  }, [chartMode]);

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

  const bestLapNumByDriver = new Map(bestLapsData.map((lap) => [lap.driver, lap.lap]));

  // Считаем средний темп по каждому выбранному гонщику
  const avgPaceData: AvgPaceData[] = [];
  selectedDrivers.forEach((driver, index) => {
    if (!data[driver]) return;
    const validTimes = (data[driver] as (number | null)[]).filter((t) => t !== null) as number[];
    if (validTimes.length === 0) return;
    const sum = validTimes.reduce((acc, t) => acc + t, 0);
    const avg = sum / validTimes.length;
    avgPaceData.push({
      driver,
      avgTime: avg,
      avgTimeFormatted: formatTime(avg),
      color: colorPalette[index % colorPalette.length],
    });
  });

  // Лучший средний темп - минимальное время
  avgPaceData.sort((a, b) => a.avgTime - b.avgTime);

  const computeExpandedDomain = (min: number, max: number, minRange: number): [number, number] => {
    const range = max - min;
    if (!isFinite(min) || !isFinite(max)) return ['auto', 'auto'] as any;
    if (range <= 0) {
      return [min - minRange / 2, max + minRange / 2];
    }
    // Если времена слишком близки, искусственно расширяем домен,
    // иначе разница в тысячные секунды визуально превращается в "полную" разницу длин.
    if (range < minRange) {
      const mid = (min + max) / 2;
      return [mid - minRange / 2, mid + minRange / 2];
    }
    const pad = range * 0.1;
    return [min - pad, max + pad];
  };

  const avgBarsDomain: any =
    selectedDrivers.length <= 3 && avgPaceData.length > 1
      ? computeExpandedDomain(
          Math.min(...avgPaceData.map((d) => d.avgTime)),
          Math.max(...avgPaceData.map((d) => d.avgTime)),
          0.25
        )
      : ['auto', 'auto'];

  const bestBarsDomain: any =
    selectedDrivers.length <= 3 && bestLapsData.length > 1
      ? computeExpandedDomain(
          Math.min(...bestLapsData.map((d) => d.time)),
          Math.max(...bestLapsData.map((d) => d.time)),
          0.25
        )
      : ['auto', 'auto'];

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
              {paceSubMode === 'line' ? 'Темп гонщиков по кругам' : 'Средний темп гонщиков'}
            </Typography>
            {paceSubMode === 'line' ? (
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
            ) : (
              // Диаграмма среднего темпа по гонщикам
              <>
                <ResponsiveContainer width="100%" height={500}>
                  <ComposedChart
                    data={avgPaceData}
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
                      domain={avgBarsDomain}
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
                                Время в среднем: {d.avgTimeFormatted}
                              </Typography>
                            </Box>
                          );
                        }
                        return null;
                      }}
                    />
                    <Bar dataKey="avgTime" name="Средний темп" barSize={40}>
                      {avgPaceData.map((entry) => (
                        <Cell key={`avg-cell-${entry.driver}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </ComposedChart>
                </ResponsiveContainer>

                {/* Легенда как в блоке "лучшие круги" */}
                {avgPaceData.length > 0 && (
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
                    {avgPaceData.map((item) => (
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
                )}
              </>
            )}

            {/* Переключатель под графиком темпа */}
            <Box sx={{ mt: 2, display: 'flex', justifyContent: 'center' }}>
              <Box
                sx={{
                  display: 'flex',
                  gap: 1,
                  p: 0.5,
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 1,
                  bgcolor: 'background.paper',
                }}
              >
                <Button
                  size="small"
                  variant={paceSubMode === 'line' ? 'contained' : 'text'}
                  onClick={() => setPaceSubMode('line')}
                >
                  График темпа
                </Button>
                <Button
                  size="small"
                  variant={paceSubMode === 'avg' ? 'contained' : 'text'}
                  onClick={() => setPaceSubMode('avg')}
                >
                  Средний темп
                </Button>
              </Box>
            </Box>
          </>
        ) : (
          // Гистограмма лучших кругов
          <>
            <Typography variant="h6" gutterBottom sx={{ mb: 2, textAlign: 'center' }}>
              Лучшие круги
            </Typography>

            {bestLapsData.length > 0 ? (
              <>
                {bestLapsSubMode === 'bars' ? (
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
                      domain={bestBarsDomain}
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
                ) : (
                  <ResponsiveContainer width="100%" height={600}>
                    <ComposedChart
                      data={chartData}
                      margin={{ top: 20, right: 40, left: 30, bottom: 40 }}
                    >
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
                      {selectedDrivers.map((driver, index) => {
                        const color = colorPalette[index % colorPalette.length];
                        const bestLapNum = bestLapNumByDriver.get(driver);

                        return (
                          <Line
                            key={driver}
                            type="monotone"
                            dataKey={driver}
                            stroke={color}
                            strokeWidth={2.5}
                            connectNulls={false}
                            dot={(dotProps: any) => {
                              const lap = dotProps?.payload?.lap;
                              if (bestLapNum === undefined || lap !== bestLapNum) return null;
                              const { cx, cy } = dotProps;
                              if (typeof cx !== 'number' || typeof cy !== 'number') return null;

                              return (
                                <g transform={`translate(${cx},${cy}) scale(1.25)`}>
                                  <polygon
                                    points="0,-8 2.35,-2.4 8,-2.35 3.2,1.4 4.8,7.8 0,4.8 -4.8,7.8 -3.2,1.4 -8,-2.35 -2.35,-2.4"
                                    fill={color}
                                    stroke="white"
                                    strokeWidth={1.5}
                                  />
                                </g>
                              );
                            }}
                          />
                        );
                      })}
                    </ComposedChart>
                  </ResponsiveContainer>
                )}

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

                {/* Переключатель вида отображения (лучшие круги <-> темп со звёздами) */}
                <Box sx={{ mt: 2, display: 'flex', justifyContent: 'center' }}>
                  <Box
                    sx={{
                      display: 'flex',
                      gap: 1,
                      p: 0.5,
                      border: '1px solid',
                      borderColor: 'divider',
                      borderRadius: 1,
                      bgcolor: 'background.paper',
                    }}
                  >
                    <Button
                      size="small"
                      variant={bestLapsSubMode === 'bars' ? 'contained' : 'text'}
                      onClick={() => setBestLapsSubMode('bars')}
                    >
                      Диаграмма лучших кругов
                    </Button>
                    <Button
                      size="small"
                      variant={bestLapsSubMode === 'stars' ? 'contained' : 'text'}
                      onClick={() => setBestLapsSubMode('stars')}
                    >
                      Лучшие круги
                    </Button>
                  </Box>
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