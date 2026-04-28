// src/components/race/GapChart.tsx
import React, { useState, useEffect } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Box, Typography, CircularProgress, Paper, Stack } from '@mui/material';
import { getDriverColor, getTextColor } from '../utils/driverColors';

interface GapChartProps {
  raceTitle?: string;
  year?: string;
  sessionType?: string;
  selectedDrivers?: string[];
}

interface RawDataPoint {
  Lap: number;
  DriverNo: string;
  Gap: string;
  LapTime: string;
}

interface ChartDataPoint {
  lap: number;
  [driverCode: string]: number | null;
}

interface StartingPosition {
  pos: number;
  driverNo: string;
  driverCode: string;
}

const driverNumberToCode: { [key: string]: string } = {
  '1': 'NOR', '3': 'VER', '5': 'BOR', '6': 'HAD', '10': 'GAS',
  '11': 'PER', '12': 'ANT', '14': 'ALO', '16': 'LEC', '18': 'STR',
  '23': 'ALB', '27': 'HUL', '30': 'LAW', '31': 'OCO', '41': 'LIN',
  '43': 'COL', '44': 'HAM', '55': 'SAI', '63': 'RUS', '77': 'BOT',
  '81': 'PIA', '87': 'BEA',
};

const colorPalette = [
  '#E3002C', '#1E41B0', '#00C853', '#FFD700', '#FF8000',
  '#9C27B0', '#00BCD4', '#FF69B4', '#795548', '#607D8B',
  '#FF5722', '#4CAF50', '#FFC107', '#E91E63', '#3F51B5',
  '#009688', '#CDDC39', '#FF4081',
];


const getDriverCodeFromName = (driverName: string): string => {
  const parts = driverName.split(' ');
  const lastName = parts[parts.length - 1];
  return lastName.slice(0, 3).toUpperCase();
};

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const driversData = payload.filter((p: any) => p.dataKey !== '+1 Lap');
    if (driversData.length === 0) return null;
    return (
      <Box sx={{ bgcolor: 'rgba(0, 0, 0, 0.8)', color: 'white', p: 0.5, px: 1, borderRadius: 0.5, fontSize: '0.65rem', fontFamily: 'monospace', minWidth: 'auto', maxWidth: 'none', whiteSpace: 'nowrap' }}>
        <Typography variant="caption" sx={{ fontSize: '0.65rem', fontWeight: 'bold', display: 'block' }}>Круг {label}</Typography>
        {driversData.slice(0, 5).map((entry: any, idx: number) => (
          <Typography key={idx} variant="caption" sx={{ fontSize: '0.6rem', display: 'block', color: entry.color }}>
            {entry.name}: {entry.value?.toFixed(1)}
          </Typography>
        ))}
        {driversData.length > 5 && <Typography variant="caption" sx={{ fontSize: '0.6rem', color: '#888' }}>+ еще {driversData.length - 5}</Typography>}
      </Box>
    );
  }
  return null;
};

const GapChart: React.FC<GapChartProps> = ({
  raceTitle,
  year,
  sessionType,
  selectedDrivers = []
}) => {
  const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
  const [startingPositions, setStartingPositions] = useState<StartingPosition[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [medianLapTime, setMedianLapTime] = useState<number>(90);

  // Загрузка стартовых позиций из квалификации
  useEffect(() => {
    const loadStartingPositions = async () => {
      if (!raceTitle || !year) return;
      try {
        const raceKey = encodeURIComponent(raceTitle.split(' - ')[0]);
        const response = await fetch(`http://localhost:8000/api/qualifying/${raceKey}?year=${year}`);
        const result = await response.json();
        if (result.status === 'success' && result.data) {
          const positions: StartingPosition[] = result.data
            .filter((item: any) => item.Q1_Time && item.Q1_Time !== '-')
            .map((item: any) => ({ pos: parseInt(item.Pos), driverNo: item.No, driverCode: getDriverCodeFromName(item.Driver) }))
            .sort((a, b) => a.pos - b.pos);
          setStartingPositions(positions);
        }
      } catch (err) {
        console.error('Ошибка загрузки стартовых позиций:', err);
      }
    };
    loadStartingPositions();
  }, [raceTitle, year]);

  useEffect(() => {
    const loadData = async () => {
      if (!raceTitle) return;
      setLoading(true);
      try {
        const raceKey = encodeURIComponent(raceTitle.split(' - ')[0]);
        const response = await fetch(`http://localhost:8000/api/race-history/${raceKey}?year=${year}&session=${sessionType || 'race'}`);
        const result = await response.json();

        if (result.status === 'success' && result.data) {
          const rawData: RawDataPoint[] = result.data;

          const timeToSeconds = (timeStr: string): number | null => {
            if (!timeStr || timeStr === '') return null;
            try {
              if (timeStr.includes(':')) {
                const parts = timeStr.split(':');
                return parseInt(parts[0]) * 60 + parseFloat(parts[1]);
              }
              return parseFloat(timeStr);
            } catch { return null; }
          };

          const dataWithSeconds = rawData.map(item => ({ ...item, LapTimeSec: timeToSeconds(item.LapTime) }));
          const sortedData = [...dataWithSeconds].sort((a, b) => {
            const aNo = String(a.DriverNo);
            const bNo = String(b.DriverNo);
            if (aNo === bNo) return a.Lap - b.Lap;
            return aNo.localeCompare(bNo);
          });

          // Группировка
          const processedData: any[] = [];
          const driverGroups = new Map<string, typeof sortedData>();
          for (const item of sortedData) {
            if (!driverGroups.has(item.DriverNo)) driverGroups.set(item.DriverNo, []);
            driverGroups.get(item.DriverNo)!.push(item);
          }

          // Медиана времени круга
          const allLapTimes = sortedData.map(d => d.LapTimeSec).filter(t => t !== null) as number[];
          allLapTimes.sort((a, b) => a - b);
          const medianTime = allLapTimes[Math.floor(allLapTimes.length / 2)] || 90;
          setMedianLapTime(medianTime);

          // Накопительное время с учётом пропусков
          for (const [driverNo, laps] of driverGroups) {
            let cumulative = 0;
            let lastLap = 0;
            for (const lap of laps) {
              if (lastLap > 0 && lap.Lap > lastLap + 1) {
                const missingLaps = lap.Lap - lastLap - 1;
                cumulative += missingLaps * medianTime;
              }
              if (lap.LapTimeSec) cumulative += lap.LapTimeSec;
              lastLap = lap.Lap;
              processedData.push({ lap: lap.Lap, driverNo: driverNo, cumulativeTime: cumulative, gapSeconds: 0, lapOffset: 0, isLapped: false, deviation: 0, adjustedTime: 0 });
            }
          }

          // Лидер на каждом круге
          const leaderByLap = new Map<number, number>();
          for (const dp of processedData) {
            const currentLeader = leaderByLap.get(dp.lap) || Infinity;
            if (dp.cumulativeTime < currentLeader) leaderByLap.set(dp.lap, dp.cumulativeTime);
          }

          // GapSeconds
          for (const dp of processedData) {
            const leaderTime = leaderByLap.get(dp.lap) || 0;
            dp.gapSeconds = dp.cumulativeTime - leaderTime;
          }

          // Определение круговых
          for (const [driverNo, laps] of driverGroups) {
            let isLapped = false;
            let lapOffset = 0;
            let consecutiveMissing = 0;
            const driverProcessed = processedData.filter(d => d.driverNo === driverNo);
            for (let i = 0; i < driverProcessed.length; i++) {
              const dp = driverProcessed[i];
              const gap = dp.gapSeconds;
              if (isLapped) {
                if (gap > (lapOffset + 1) * medianTime * 0.8) lapOffset = Math.floor(gap / medianTime);
                dp.isLapped = true;
                dp.lapOffset = lapOffset;
                continue;
              }
              if (!isLapped && gap > medianTime * 0.8) {
                isLapped = true;
                lapOffset = Math.floor(gap / medianTime);
                dp.isLapped = true;
                dp.lapOffset = lapOffset;
                continue;
              }
              if (dp.lapTime === '' || dp.lapTime === null) {
                consecutiveMissing++;
                if (consecutiveMissing > 2 && i > 0) {
                  const prevGap = driverProcessed[i-1]?.gapSeconds || 0;
                  if (prevGap > medianTime * 0.5) {
                    isLapped = true;
                    lapOffset = Math.floor(prevGap / medianTime);
                    dp.isLapped = true;
                    dp.lapOffset = lapOffset;
                  }
                }
              } else {
                consecutiveMissing = 0;
              }
            }
          }

          // Корректировка и отклонение
          for (const dp of processedData) {
            const correctedCumulative = dp.cumulativeTime - (dp.lapOffset * medianTime);
            const adjustedLap = dp.lap - dp.lapOffset;
            const idealTime = adjustedLap * medianTime;
            dp.deviation = correctedCumulative - idealTime;
          }

          // СОЗДАЁМ numberToCode ДО ИСПОЛЬЗОВАНИЯ
          const numberToCode: { [key: string]: string } = {};
          Object.keys(driverNumberToCode).forEach(num => { numberToCode[num] = driverNumberToCode[num]; });

          // Нормализация только по выбранным гонщикам
          const selectedProcessedData = processedData.filter(dp => selectedDrivers.includes(numberToCode[dp.driverNo]));
          const deviations = selectedProcessedData.map(d => d.deviation).filter(d => !isNaN(d));
          const minDev = deviations.length ? Math.min(...deviations) : 0;
          const maxDev = deviations.length ? Math.max(...deviations) : 1;
          const rangeDev = maxDev - minDev || 1;

          for (const dp of processedData) {
            if (selectedDrivers.includes(numberToCode[dp.driverNo])) {
              dp.adjustedTime = 100 * (1 - (dp.deviation - minDev) / rangeDev);
            } else {
              dp.adjustedTime = 50;
            }
          }

          // Линия "+1 Lap"
          const laps = [...new Set(processedData.map(d => d.lap))].sort((a, b) => a - b);
          const oneLapPoints: ChartDataPoint[] = [];
          for (const lap of laps) {
            const lapData = processedData.filter(d => d.lap === lap);
            const leaderDeviation = Math.min(...lapData.map(d => d.deviation));
            const oneLapDeviation = leaderDeviation + medianTime;
            const oneLapAdjusted = 100 * (1 - (oneLapDeviation - minDev) / rangeDev);
            oneLapPoints.push({ lap, '+1 Lap': oneLapAdjusted });
          }

          // Формируем данные для графика
          const chartDataMap = new Map<number, ChartDataPoint>();
          for (const lap of laps) chartDataMap.set(lap, { lap });

          // Добавляем точки гонщиков
          for (const dp of processedData) {
            const code = numberToCode[dp.driverNo];
            if (code && selectedDrivers.includes(code)) {
              const point = chartDataMap.get(dp.lap);
              if (point) {
                const oneLapVal = oneLapPoints.find(p => p.lap === dp.lap)?.['+1 Lap'] || 50;
                let adjusted = dp.adjustedTime;
                if (dp.isLapped) {
                  const lapsBehind = dp.lapOffset;
                  let basePosition = oneLapVal - 0.5;
                  const extraDrop = lapsBehind * 5;
                  adjusted = basePosition - extraDrop;
                  const withinLapGap = dp.gapSeconds % medianLapTime;
                  const extraWithinLap = (withinLapGap / medianLapTime) * 7;
                  adjusted = adjusted - extraWithinLap;
                }
                point[code] = adjusted;
              }
            }
          }

          // Добавляем линию +1 Lap
          for (const point of oneLapPoints) {
            const existing = chartDataMap.get(point.lap);
            if (existing) existing['+1 Lap'] = point['+1 Lap'];
            else chartDataMap.set(point.lap, point);
          }

          setChartData(Array.from(chartDataMap.values()).sort((a, b) => a.lap - b.lap));
        } else {
          setError('Нет данных для отображения');
        }
      } catch (err) {
        console.error('Ошибка загрузки данных:', err);
        setError('Ошибка загрузки данных');
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [raceTitle, year, sessionType, selectedDrivers]);

  // Фильтруем стартовые позиции только для выбранных гонщиков
  const filteredStartingPositions = startingPositions.filter(pos => selectedDrivers.includes(pos.driverCode));

  const getDriverColorByCode = (driverCode: string): string => getDriverColor(driverCode, year);

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 800 }}><CircularProgress /></Box>;
  if (error) return <Box sx={{ textAlign: 'center', py: 4 }}><Typography color="error">{error}</Typography></Box>;
  if (chartData.length === 0 || selectedDrivers.length === 0) return <Box sx={{ textAlign: 'center', py: 4 }}><Typography>Выберите гонщиков для отображения графика отрывов</Typography></Box>;

  const driverColors: { [key: string]: string } = {};
  selectedDrivers.forEach(driver => { driverColors[driver] = getDriverColorByCode(driver); });

  const chartHeight = 700;
  const rowHeight = chartHeight / filteredStartingPositions.length;

  return (
    <Box>
      <Box sx={{ mb: 2, textAlign: 'center' }}>
        <Typography variant="body2" color="text.secondary">
          Медиана круга: {medianLapTime.toFixed(3)}с | ↑ быстрее среднего | ↓ медленнее | Пересечение = обгон
        </Typography>
      </Box>

      <Stack direction="row" spacing={1}>
        <Paper variant="outlined" sx={{ width: 85, height: chartHeight, overflow: 'hidden', bgcolor: '#fafafa', display: 'flex', flexDirection: 'column' }}>
          <Box sx={{ textAlign: 'center', py: 1, bgcolor: '#e0e0e0', fontWeight: 'bold', fontSize: '0.7rem' }}>Старт</Box>
          <Box sx={{ flex: 1, overflow: 'auto' }}>
            {filteredStartingPositions.map((pos) => {
              const color = driverColors[pos.driverCode];
              const textColor = getTextColor(color);
              return (
                <Box key={pos.pos} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 1, height: '15px', minHeight: '26px', borderBottom: '1px solid #eee', backgroundColor: color, color: textColor }}>
                  <Typography variant="caption" sx={{ fontWeight: 'bold', fontSize: '0.7rem' }}>{pos.pos}</Typography>
                  <Typography variant="caption" sx={{ fontWeight: 'bold', fontSize: '0.7rem' }}>{pos.driverCode}</Typography>
                </Box>
              );
            })}
          </Box>
        </Paper>

        <Box sx={{ flex: 1, height: chartHeight }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 20, right: 40, left: 0, bottom: 40 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="lap" label={{ value: 'Номер круга', position: 'insideBottom', offset: -15, fontSize: 12 }} tick={{ fontSize: 11 }} interval={Math.floor(chartData.length / 15)} />
              <YAxis hide={true} domain={[0, 100]} />
              <Tooltip content={<CustomTooltip />} />
              {selectedDrivers.map((driver, index) => (
                <Line key={driver} type="monotone" dataKey={driver} name={driver} stroke={colorPalette[index % colorPalette.length]} strokeWidth={2} dot={false} activeDot={{ r: 5, fill: colorPalette[index % colorPalette.length], stroke: 'white', strokeWidth: 2 }} connectNulls={true} />
              ))}
              <Line type="monotone" dataKey="+1 Lap" name="+1 Lap" stroke="#ff0000" strokeWidth={2} strokeDasharray="5 5" dot={false} connectNulls={true} />
            </LineChart>
          </ResponsiveContainer>
        </Box>
      </Stack>

      <Box sx={{ width: '100%', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 1.5, mt: 3, pt: 1, borderTop: '1px solid', borderColor: 'divider' }}>
        {selectedDrivers.map((driver, index) => {
          const color = colorPalette[index % colorPalette.length];
          return (
            <Box key={driver} sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, px: 1.5, py: 0.5, borderRadius: 1, bgcolor: `${color}10`, border: `1px solid ${color}30` }}>
              <Box sx={{ width: 12, height: 12, backgroundColor: color, borderRadius: '2px' }} />
              <Typography variant="caption" sx={{ fontWeight: 'medium', fontSize: '0.75rem' }}>{driver}</Typography>
            </Box>
          );
        })}
        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, px: 1.5, py: 0.5, borderRadius: 1, bgcolor: '#ff000010', border: '1px solid #ff000030' }}>
          <Box sx={{ width: 12, height: 12, backgroundColor: '#ff0000', borderRadius: '2px' }} />
          <Typography variant="caption" sx={{ fontWeight: 'medium', fontSize: '0.75rem' }}>+1 круг</Typography>
        </Box>
      </Box>
    </Box>
  );
};

export default GapChart;