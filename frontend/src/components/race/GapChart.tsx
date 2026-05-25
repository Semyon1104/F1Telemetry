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

const getDriverCodeFromName = (driverName: string): string => {
  const parts = driverName.split(' ');
  const lastName = parts[parts.length - 1];
  return lastName.slice(0, 3).toUpperCase();
};

const getDriverCode = (driverName: string): string => {
  const nameParts = driverName.split(' ');
  const lastName = nameParts[nameParts.length - 1];
  return lastName.slice(0, 3).toUpperCase();
};

const CustomTooltip = ({ active, payload, label, formatTime }: any) => {
  if (active && payload && payload.length) {
    const driversData = payload.filter((p: any) => p.dataKey !== '+1 Lap');
    if (driversData.length === 0) return null;
    return (
      <Box sx={{ bgcolor: 'rgba(0, 0, 0, 0.8)', color: 'white', p: 0.5, px: 1, borderRadius: 0.5, fontSize: '0.65rem', fontFamily: CHART_FONT_FAMILY, minWidth: 'auto', maxWidth: 'none', whiteSpace: 'nowrap' }}>
        <Typography variant="caption" sx={{ fontSize: '0.65rem', fontWeight: 'bold', display: 'block', fontFamily: CHART_FONT_FAMILY }}>LAP {label}</Typography>
        {driversData.slice(0, 5).map((entry: any, idx: number) => (
          <Typography key={idx} variant="caption" sx={{ fontSize: '0.6rem', display: 'block', color: entry.color, fontFamily: CHART_FONT_FAMILY }}>
            {entry.name}: {entry.value?.toFixed(1)}
          </Typography>
        ))}
        {driversData.length > 5 && <Typography variant="caption" sx={{ fontSize: '0.6rem', color: '#888', fontFamily: CHART_FONT_FAMILY }}>+ {driversData.length - 5} more</Typography>}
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
  const [medianLapTime, setMedianLapTime] = useState<number>(75);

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
            .map((item: any) => ({
              pos: parseInt(item.Pos),
              driverNo: item.No,
              driverCode: getDriverCodeFromName(item.Driver)
            }))
            .sort((a, b) => a.pos - b.pos);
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

          const processedData: any[] = [];
          const driverGroups = new Map<string, typeof sortedData>();
          for (const item of sortedData) {
            if (!driverGroups.has(item.DriverNo)) driverGroups.set(item.DriverNo, []);
            driverGroups.get(item.DriverNo)!.push(item);
          }

          const allLapTimes = sortedData.map(d => d.LapTimeSec).filter(t => t !== null) as number[];
          allLapTimes.sort((a, b) => a - b);
          const medianTime = allLapTimes[Math.floor(allLapTimes.length / 2)] || 90;
          setMedianLapTime(medianTime);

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

          const leaderByLap = new Map<number, number>();
          for (const dp of processedData) {
            const currentLeader = leaderByLap.get(dp.lap) || Infinity;
            if (dp.cumulativeTime < currentLeader) leaderByLap.set(dp.lap, dp.cumulativeTime);
          }

          for (const dp of processedData) {
            const leaderTime = leaderByLap.get(dp.lap) || 0;
            dp.gapSeconds = dp.cumulativeTime - leaderTime;
          }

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

          for (const dp of processedData) {
            const correctedCumulative = dp.cumulativeTime - (dp.lapOffset * medianTime);
            const adjustedLap = dp.lap - dp.lapOffset;
            const idealTime = adjustedLap * medianTime;
            dp.deviation = correctedCumulative - idealTime;
          }

          const numberToCode: { [key: string]: string } = {};
          Object.keys(driverNumberToCode).forEach(num => { numberToCode[num] = driverNumberToCode[num]; });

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

          const laps = [...new Set(processedData.map(d => d.lap))].sort((a, b) => a - b);
          const oneLapPoints: ChartDataPoint[] = [];
          for (const lap of laps) {
            const lapData = processedData.filter(d => d.lap === lap);
            const leaderDeviation = Math.min(...lapData.map(d => d.deviation));
            const oneLapDeviation = leaderDeviation + medianTime;
            const oneLapAdjusted = 100 * (1 - (oneLapDeviation - minDev) / rangeDev);
            oneLapPoints.push({ lap, '+1 Lap': oneLapAdjusted });
          }

          const chartDataMap = new Map<number, ChartDataPoint>();
          for (const lap of laps) chartDataMap.set(lap, { lap });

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

          for (const point of oneLapPoints) {
            const existing = chartDataMap.get(point.lap);
            if (existing) existing['+1 Lap'] = point['+1 Lap'];
            else chartDataMap.set(point.lap, point);
          }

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
  const colorCount: { [key: string]: number } = {};
  driversWithColors.forEach(({ color }) => {
    colorCount[color] = (colorCount[color] || 0) + 1;
  });

  // Определяем, какой по счёту каждый цвет
  const colorOccurrence: { [key: string]: number } = {};
  const driversWithDash = driversWithColors.map(({ driver, color }) => {
    if (!colorOccurrence[color]) colorOccurrence[color] = 0;
    colorOccurrence[color]++;
    const isDash = colorOccurrence[color] > 1;
    return { driver, color, isDash };
  });

  const chartHeight = 700;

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
              <YAxis hide={true} domain={[0, 100]} />
              <Tooltip content={<CustomTooltip formatTime={(v) => v} />} />
              {driversWithDash.map(({ driver, color, isDash }) => {
                const textColor = getTextColor(color);
                const needsOutline = color === '#FFFFFF' || color === '#FFF' || textColor === '#000';
                return (
                  <Line
                    key={driver}
                    type="monotone"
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
              <Line
                type="monotone"
                dataKey="+1 Lap"
                name="+1 Lap"
                stroke="#ff0000"
                strokeWidth={2}
                strokeDasharray="5 5"
                dot={false}
                connectNulls={true}
              />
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