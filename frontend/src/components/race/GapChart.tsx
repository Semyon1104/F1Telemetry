// src/components/race/GapChart.tsx
import { API_BASE_URL } from '../../services/api';
import React, { useState, useEffect } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { Box, Typography, CircularProgress, Paper, Stack } from '@mui/material';
import { getDriverColor, getTextColor } from '../utils/driverColors';
import type { DataRow } from '../../types/data';
import type { ChartTooltipEntry, ChartTooltipProps } from '../../types/charts';
import { readInteger, readText } from '../../utils/dataRow';

// Единый шрифт для всего графика
const CHART_FONT_FAMILY = "'Formula1-Bold_web_0'";

interface GapChartProps {
  raceTitle?: string;
  year?: string;
  sessionType?: string;
  selectedDrivers?: string[];
}

interface RawDataPoint {
  Lap: number;
  DriverNo: string | number;
  Gap: string | number | null;
  LapTime: string | number | null;
}

interface ProcessedDataPoint {
  lap: number;
  driverNo: string;
  cumulativeTime: number;
  gapSeconds: number;
  reportedGap: number | null;
  calculatedGap: number;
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

const getDriverCodeFromName = (driverName: string): string => {
  const parts = driverName.split(' ');
  const lastName = parts[parts.length - 1];
  return lastName.slice(0, 3).toUpperCase();
};


const formatTooltipValue = (value: ChartTooltipEntry['value']): string => {
  const numericValue = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numericValue)) return '-';
  return numericValue < 0.0005 ? 'LEADER' : `+${numericValue.toFixed(3)} s`;
};

const CustomTooltip = ({ active, payload, label }: ChartTooltipProps) => {
  if (!active || !payload?.length) return null;

  const driversData = [...payload]
    .filter((entry) => entry.value !== null && entry.value !== undefined && Number.isFinite(Number(entry.value)))
    .sort((a, b) => Number(a.value) - Number(b.value));
  if (driversData.length === 0) return null;

  return (
    <Box sx={{ bgcolor: 'rgba(0, 0, 0, 0.8)', color: 'white', p: 0.5, px: 1, borderRadius: 0.5, fontSize: '0.65rem', fontFamily: CHART_FONT_FAMILY, minWidth: 'auto', maxWidth: 'none', whiteSpace: 'nowrap' }}>
      <Typography variant="caption" sx={{ fontSize: '0.65rem', fontWeight: 'bold', display: 'block', fontFamily: CHART_FONT_FAMILY }}>LAP {label}</Typography>
      {driversData.slice(0, 5).map((entry, idx) => (
        <Typography key={idx} variant="caption" sx={{ fontSize: '0.6rem', display: 'block', color: entry.color, fontFamily: CHART_FONT_FAMILY }}>
          {entry.name}: {formatTooltipValue(entry.value)}
        </Typography>
      ))}
      {driversData.length > 5 && <Typography variant="caption" sx={{ fontSize: '0.6rem', color: '#888', fontFamily: CHART_FONT_FAMILY }}>+ {driversData.length - 5} more</Typography>}
    </Box>
  );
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
  const [lapReferenceSeconds, setLapReferenceSeconds] = useState(0);

  // Загрузка стартовых позиций из квалификации
  useEffect(() => {
    const loadStartingPositions = async () => {
      if (!raceTitle || !year) return;
      try {
        const raceKey = encodeURIComponent(raceTitle.split(' - ')[0]);
        const response = await fetch(`${API_BASE_URL}/api/qualifying/${raceKey}?year=${year}`);
        const result = await response.json();
        if (result.status === 'success' && result.data) {
          const positions: StartingPosition[] = result.data
            .filter((row: DataRow) => readText(row, 'Q1_Time') && readText(row, 'Q1_Time') !== '-')
            .map((row: DataRow) => ({
              pos: readInteger(row, 'Pos'),
              driverNo: readText(row, 'No'),
              driverCode: getDriverCodeFromName(readText(row, 'Driver'))
            }))
            .sort((a: StartingPosition, b: StartingPosition) => a.pos - b.pos);
          setStartingPositions(positions);
        }
      } catch (err) {
        console.error('Error loading starting positions:', err);
      }
    };
    loadStartingPositions();
  }, [raceTitle, year]);

  useEffect(() => {
    const loadData = async () => {
      if (!raceTitle) return;
      setLoading(true);
      setLapReferenceSeconds(0);
      try {
        const raceKey = encodeURIComponent(raceTitle.split(' - ')[0]);
        const response = await fetch(`${API_BASE_URL}/api/race-history/${raceKey}?year=${year}&session=${sessionType || 'race'}`);
        const result = await response.json();

        if (result.status === 'success' && result.data) {
          const rawData: RawDataPoint[] = result.data;

          const timeToSeconds = (value: RawDataPoint['LapTime']): number | null => {
            if (value === null || value === undefined || value === '') return null;
            if (typeof value === 'number') return Number.isFinite(value) ? value : null;

            const normalized = value.trim().replace(',', '.');
            if (!normalized) return null;

            const parts = normalized.split(':');
            if (parts.length === 2) {
              const minutes = Number(parts[0]);
              const seconds = Number(parts[1]);
              return Number.isFinite(minutes) && Number.isFinite(seconds)
                ? minutes * 60 + seconds
                : null;
            }
            if (parts.length === 3) {
              const hours = Number(parts[0]);
              const minutes = Number(parts[1]);
              const seconds = Number(parts[2]);
              return Number.isFinite(hours) && Number.isFinite(minutes) && Number.isFinite(seconds)
                ? hours * 3600 + minutes * 60 + seconds
                : null;
            }

            const seconds = Number(normalized);
            return Number.isFinite(seconds) ? seconds : null;
          };

          const gapToSeconds = (value: RawDataPoint['Gap']): number | null => {
            if (value === null || value === undefined) return null;
            if (typeof value === 'number') return Number.isFinite(value) ? value : null;

            const normalized = value.trim().replace(',', '.');
            if (!normalized || normalized.toUpperCase() === 'PIT') return null;

            const seconds = Number(normalized);
            return Number.isFinite(seconds) ? seconds : null;
          };

          const normalizedData = rawData
            .map((item) => ({
              lap: Number(item.Lap),
              driverNo: item.DriverNo === null || item.DriverNo === undefined
                ? ''
                : String(item.DriverNo).trim(),
              lapTimeSeconds: timeToSeconds(item.LapTime),
              reportedGap: gapToSeconds(item.Gap),
            }))
            .filter((item) => Number.isFinite(item.lap) && item.lap > 0 && item.driverNo !== '')
            .sort((a, b) => a.driverNo === b.driverNo
              ? a.lap - b.lap
              : a.driverNo.localeCompare(b.driverNo));

          const allLapTimes = normalizedData
            .map((item) => item.lapTimeSeconds)
            .filter((time): time is number => time !== null)
            .sort((a, b) => a - b);
          const medianTime = allLapTimes.length > 0
            ? allLapTimes[Math.floor(allLapTimes.length / 2)]
            : 0;
          setLapReferenceSeconds(medianTime);

          const driverGroups = new Map<string, typeof normalizedData>();
          for (const item of normalizedData) {
            const laps = driverGroups.get(item.driverNo) || [];
            laps.push(item);
            driverGroups.set(item.driverNo, laps);
          }

          const processedData: ProcessedDataPoint[] = [];
          const processedByDriver = new Map<string, ProcessedDataPoint[]>();
          const pointsByLap = new Map<number, ProcessedDataPoint[]>();

          for (const [driverNo, laps] of driverGroups) {
            let cumulative = 0;
            let lastLap = 0;
            for (const lap of laps) {
              if (lastLap > 0 && lap.lap > lastLap + 1) {
                cumulative += (lap.lap - lastLap - 1) * medianTime;
              }
              if (lap.lapTimeSeconds !== null) cumulative += lap.lapTimeSeconds;
              lastLap = lap.lap;

              const point: ProcessedDataPoint = {
                lap: lap.lap,
                driverNo,
                cumulativeTime: cumulative,
                gapSeconds: 0,
                reportedGap: lap.reportedGap,
                calculatedGap: 0,
              };
              processedData.push(point);

              const driverPoints = processedByDriver.get(driverNo) || [];
              driverPoints.push(point);
              processedByDriver.set(driverNo, driverPoints);

              const lapPoints = pointsByLap.get(lap.lap) || [];
              lapPoints.push(point);
              pointsByLap.set(lap.lap, lapPoints);
            }
          }

          const leaderByLap = new Map<number, number>();
          for (const dp of processedData) {
            const currentLeader = leaderByLap.get(dp.lap) ?? Infinity;
            if (dp.cumulativeTime < currentLeader) leaderByLap.set(dp.lap, dp.cumulativeTime);
          }

          for (const dp of processedData) {
            const leaderTime = leaderByLap.get(dp.lap);
            if (leaderTime === undefined) continue;
            dp.calculatedGap = Math.max(0, dp.cumulativeTime - leaderTime);
          }

          const leaderKeys = new Set<string>();
          for (const [lap, lapPoints] of pointsByLap) {
            const candidates = lapPoints.filter(
              (dp) => dp.reportedGap === null || Math.abs(dp.reportedGap) < 0.0005,
            );
            const leaderPool = candidates.length > 0 ? candidates : lapPoints;
            let leader = leaderPool[0];
            for (const dp of leaderPool) {
              if (dp.cumulativeTime < leader.cumulativeTime) leader = dp;
            }
            leaderKeys.add(`${lap}:${leader.driverNo}`);
          }

          for (const points of processedByDriver.values()) {
            const anchors = points.filter(
              (dp): dp is ProcessedDataPoint & { reportedGap: number } => dp.reportedGap !== null,
            );
            let previousAnchor: (ProcessedDataPoint & { reportedGap: number }) | null = null;
            let nextAnchorIndex = 0;

            for (const dp of points) {
              while (nextAnchorIndex < anchors.length && anchors[nextAnchorIndex].lap <= dp.lap) {
                previousAnchor = anchors[nextAnchorIndex];
                nextAnchorIndex++;
              }
              const nextAnchor = anchors[nextAnchorIndex] ?? null;

              if (leaderKeys.has(`${dp.lap}:${dp.driverNo}`)) {
                dp.gapSeconds = 0;
              } else if (dp.reportedGap !== null) {
                dp.gapSeconds = Math.max(0, dp.reportedGap);
              } else if (previousAnchor && nextAnchor) {
                const lapSpan = nextAnchor.lap - previousAnchor.lap;
                const fraction = lapSpan > 0
                  ? (dp.lap - previousAnchor.lap) / lapSpan
                  : 0;
                dp.gapSeconds = previousAnchor.reportedGap
                  + (nextAnchor.reportedGap - previousAnchor.reportedGap) * fraction;
              } else if (previousAnchor) {
                dp.gapSeconds = Math.max(
                  0,
                  previousAnchor.reportedGap + (dp.calculatedGap - previousAnchor.calculatedGap),
                );
              } else if (nextAnchor) {
                dp.gapSeconds = Math.max(
                  0,
                  nextAnchor.reportedGap - (nextAnchor.calculatedGap - dp.calculatedGap),
                );
              } else {
                dp.gapSeconds = Math.max(0, dp.calculatedGap);
              }
            }
          }

          const laps = [...new Set(processedData.map(d => d.lap))].sort((a, b) => a - b);
          const chartDataMap = new Map<number, ChartDataPoint>();
          for (const lap of laps) chartDataMap.set(lap, { lap });

          for (const dp of processedData) {
            const code = driverNumberToCode[dp.driverNo] || dp.driverNo;
            if (selectedDrivers.includes(code)) {
              const point = chartDataMap.get(dp.lap);
              if (point) {
                point[code] = dp.gapSeconds;
              }
            }
          }

          setError(null);
          setChartData(Array.from(chartDataMap.values()).sort((a, b) => a.lap - b.lap));
        } else {
          setError('No data available');
        }
      } catch (err) {
        console.error('Error loading data:', err);
        setError('Error loading data');
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [raceTitle, year, sessionType, selectedDrivers]);

  const filteredStartingPositions = startingPositions.filter(pos => selectedDrivers.includes(pos.driverCode));

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 800 }}><CircularProgress /></Box>;
  if (error) return <Box sx={{ textAlign: 'center', py: 4 }}><Typography color="error">{error}</Typography></Box>;
  if (chartData.length === 0 || selectedDrivers.length === 0) return <Box sx={{ textAlign: 'center', py: 4 }}><Typography>Select drivers to display gap chart</Typography></Box>;

  // Получаем цвета для гонщиков и определяем дубликаты
  const getDriverColorByCode = (driverCode: string): string => getDriverColor(driverCode, year);

  // Создаём массив с цветами и подсчитываем дубликаты
  const driversWithColors = selectedDrivers.map(driver => ({
    driver,
    color: getDriverColorByCode(driver)
  }));

  // Подсчитываем количество вхождений каждого цвета
  // Определяем, какой по счёту каждый цвет
  const colorOccurrence: { [key: string]: number } = {};
  const driversWithDash = driversWithColors.map(({ driver, color }) => {
    if (!colorOccurrence[color]) colorOccurrence[color] = 0;
    colorOccurrence[color]++;
    const isDash = colorOccurrence[color] > 1;
    return { driver, color, isDash };
  });

  const chartHeight = 700;
  const maxSeriesGap = chartData.reduce((max, point) => {
    for (const [key, value] of Object.entries(point)) {
      if (key !== 'lap' && typeof value === 'number' && value > max) max = value;
    }
    return max;
  }, 0);
  const chartMaxGap = Math.max(maxSeriesGap, lapReferenceSeconds, 1);

  return (
    <Box>
      <Stack direction="row" spacing={1}>
        <Paper variant="outlined" sx={{ width: 85, height: chartHeight, overflow: 'hidden', bgcolor: '#cfcfcf', display: 'flex', flexDirection: 'column', border: 'none' }}>
          <Box sx={{ textAlign: 'center', py: 1, bgcolor: '#cfcfcf', fontWeight: 'bold', fontSize: '0.7rem', fontFamily: CHART_FONT_FAMILY }}>START</Box>
          <Box sx={{ flex: 5, overflow: 'auto'}}>
            {filteredStartingPositions.map((pos) => {
              const color = getDriverColorByCode(pos.driverCode);
              const textColor = getTextColor(color);
              return (
                <Box key={pos.pos} sx={{ borderRadius: '5px',display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 1, height: '10px', minHeight: '22px', mb: 0.3, borderBottom: '2px solid #aaa', backgroundColor: color, color: textColor }}>
                  <Typography variant="caption" sx={{ fontWeight: 'bold', fontSize: '0.7rem', fontFamily: CHART_FONT_FAMILY }}>{pos.pos}</Typography>
                  <Typography variant="caption" sx={{ fontWeight: 'bold', fontSize: '0.7rem', fontFamily: CHART_FONT_FAMILY }}>{pos.driverCode}</Typography>
                </Box>
              );
            })}
          </Box>
        </Paper>

        <Box sx={{ flex: 1, height: chartHeight }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 20, right: 40, left: 0, bottom: 40 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#666" strokeWidth={0.2}/>
              <XAxis
                dataKey="lap"
                label={{ value: 'LAP NUMBER', position: 'insideBottom', offset: -15, fontSize: 12, fontFamily: CHART_FONT_FAMILY, fontWeight: 600 }}
                tick={{ fontSize: 11, fontFamily: CHART_FONT_FAMILY, fontWeight: 500 }}
                interval={Math.floor(chartData.length / 15)}
              />
              <YAxis hide={true} domain={[chartMaxGap, 0]} />
              <Tooltip content={<CustomTooltip />} />
              {driversWithDash.map(({ driver, color, isDash }) => {
                const textColor = getTextColor(color);
                const needsOutline = color === '#FFFFFF' || color === '#FFF' || textColor === '#000';
                return (
                  <Line
                    key={driver}
                    type="linear"
                    dataKey={driver}
                    name={driver}
                    stroke={color}
                    strokeWidth={2}
                    strokeDasharray={isDash ? '5 5' : 'none'}
                    dot={false}
                    activeDot={{ r: 5, fill: color, stroke: needsOutline ? '#333' : 'white', strokeWidth: 2 }}
                    connectNulls={true}
                  />
                );
              })}
              {lapReferenceSeconds > 0 && (
                <ReferenceLine
                  y={lapReferenceSeconds}
                  stroke="#ff0000"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </Box>
      </Stack>

      <Box sx={{ width: '100%', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 1.5, mt: -2, pt: 1 }}>
  {driversWithDash.map(({ driver, color, isDash }) => {
    const textColor = getTextColor(color);
    const needsOutline = color === '#FFFFFF' || color === '#FFF' || textColor === '#000';

    // Приоритет: пунктирная обводка (для дубликатов) важнее, чем обводка для светлых цветов
    let borderStyle = 'none';
if (isDash) {
  borderStyle = `2px dashed #333`;  // всегда чёрный для пунктира
} else if (needsOutline) {
  borderStyle = '1px solid #333';
}

    return (
      <Box
        key={driver}
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 0.5,
          px: 1.5,
          py: 0.5,
          borderRadius: 1,
          bgcolor: color,
          border: borderStyle,
          boxShadow: '0 1px 2px rgba(0,0,0,0.1)',
        }}
      >
        <Box sx={{ width: 12, height: 12, backgroundColor: color, borderRadius: '2px' }} />
        <Typography variant="caption" sx={{ fontWeight: 'medium', fontSize: '0.75rem', fontFamily: CHART_FONT_FAMILY, color: textColor, textAlign: 'center' }}>
          {driver}
        </Typography>
      </Box>
    );
  })}
  <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, px: 1.5, py: 0.5, borderRadius: 1, bgcolor: '#ff000010', border: '1px solid #ff000030' }}>
    <Box sx={{ width: 12, height: 12, backgroundColor: '#ff0000', borderRadius: '2px' }} />
    <Typography variant="caption" sx={{ fontWeight: 'medium', fontSize: '0.75rem', fontFamily: CHART_FONT_FAMILY }}>+1 LAP</Typography>
  </Box>
</Box>
    </Box>
  );
};

export default GapChart;
