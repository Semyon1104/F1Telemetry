import React, { useRef, useState, useEffect } from 'react';
import { Box, Typography } from '@mui/material';
import Watermark from './common/Watermark';
import ExportButton from './common/ExportButton';
import ViewToggle from './common/ViewToggle';
import SwitchControl from './common/SwitchControl';
import PaceChart from './race/PaceChart';
import AvgPaceChart from './race/AvgPaceChart';
import BestLapsChart from './race/BestLapsChart';
import LapTimeTable from './race/LapTimeTable';
import { handleExportPNG } from './utils/exportUtils';
import GapChart from './race/GapChart';
import BoxPlotChart from './race/BoxPlotChart';

// Шрифт как в QualifyingDashboard
const TYPOGRAPHY = {
  family: {
    primary: "'Formula1-Regular_web_0'",
    mono: "'Formula1-Bold_web_0', 'JetBrains Mono', monospace",
    accent: "'Formula1-Bold_web_0', 'Titillium Web', sans-serif"
  }
};

interface LapTimeChartProps {
  data: any;
  selectedDrivers: string[];
  chartMode: 'pace' | 'bestLaps';
  raceTitle?: string;
  year?: string;
  sessionType?: string;
}

const colorPalette = [
  '#E3002C', '#1E41B0', '#00C853', '#FFD700', '#FF8000',
  '#9C27B0', '#00BCD4', '#FF69B4', '#795548', '#607D8B',
  '#FF5722', '#4CAF50', '#FFC107', '#E91E63', '#3F51B5',
  '#009688', '#CDDC39', '#FF4081',
];

const formatTime = (seconds: number): string => {
  if (!seconds || isNaN(seconds)) return 'N/A';
  const minutes = Math.floor(seconds / 60);
  const secs = (seconds % 60).toFixed(3);
  return `${minutes}:${secs.padStart(6, '0')}`;
};

// Функция для удаления выбросов (IQR метод)
const removeOutliersFromTimes = (times: number[], removeOutliers: boolean): number[] => {
  if (!removeOutliers || times.length < 4) return times;
  const sorted = [...times].sort((a, b) => a - b);
  const q1 = sorted[Math.floor(sorted.length * 0.25)];
  const q3 = sorted[Math.floor(sorted.length * 0.75)];
  const iqr = q3 - q1;
  const upperBound = q3 + 1.5 * iqr;
  return times.filter(t => t <= upperBound);
};

const LapTimeChart: React.FC<LapTimeChartProps> = ({
  data,
  selectedDrivers,
  chartMode,
  raceTitle = '',
  year = '',
  sessionType = ''
}) => {
  const exportRef = useRef<HTMLDivElement>(null);
  const [paceSubMode, setPaceSubMode] = useState<'line' | 'avg' | 'table' | 'gap' | 'boxplot'>('line');
  const [bestLapsSubMode, setBestLapsSubMode] = useState<'bars' | 'stars' | 'table'>('stars');
  const [removeOutliers, setRemoveOutliers] = useState(false);
  const [colorMode, setColorMode] = useState<'row' | 'column'>('row');

  useEffect(() => {
    if (chartMode === 'pace') return;
    setPaceSubMode('line');
  }, [chartMode]);

  useEffect(() => {
    if (chartMode === 'bestLaps') setBestLapsSubMode('stars');
  }, [chartMode]);

  if (!data || !data.laps) {
    return (
      <Box sx={{ textAlign: 'center', py: 4 }}>
        <Typography sx={{ fontFamily: TYPOGRAPHY.family.primary }}>
          No data available
        </Typography>
      </Box>
    );
  }

  // Таблица
  const tableData = data.laps.map((lap: number, index: number) => {
    const row: any = { lap };
    selectedDrivers.forEach((driver) => {
      if (data[driver] && data[driver][index] !== null) {
        row[driver] = formatTime(data[driver][index]);
      } else {
        row[driver] = '';
      }
    });
    return row;
  });

  // Лучшие круги
  const bestLapsData: { driver: string; lap: number; time: number; timeFormatted: string; color: string }[] = [];
  selectedDrivers.forEach((driver, index) => {
    if (data[driver]) {
      let bestTime = Infinity;
      let bestLapNum = -1;
      data[driver].forEach((time: number | null, idx: number) => {
        if (time !== null && time < bestTime) {
          bestTime = time;
          bestLapNum = idx + 2;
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
  bestLapsData.sort((a, b) => a.time - b.time);
  const bestLapNumByDriver = new Map(bestLapsData.map((lap) => [lap.driver, lap.lap]));

  // Средний темп
  const avgPaceData: { driver: string; avgTime: number; avgTimeFormatted: string; color: string }[] = [];
  selectedDrivers.forEach((driver, index) => {
    if (!data[driver]) return;
    let validTimes = (data[driver] as (number | null)[]).filter((t) => t !== null) as number[];
    if (validTimes.length === 0) return;
    const filteredTimes = removeOutliersFromTimes(validTimes, removeOutliers);
    if (filteredTimes.length === 0) return;
    const avg = filteredTimes.reduce((acc, t) => acc + t, 0) / filteredTimes.length;
    avgPaceData.push({
      driver,
      avgTime: avg,
      avgTimeFormatted: formatTime(avg),
      color: colorPalette[index % colorPalette.length],
    });
  });
  avgPaceData.sort((a, b) => a.avgTime - b.avgTime);

  // Данные для графика
  const chartData = data.laps.map((lap: number, index: number) => {
    const point: any = { lap };
    selectedDrivers.forEach((driver) => {
      if (data[driver] && data[driver][index] !== null) {
        point[driver] = data[driver][index];
      }
    });
    return point;
  });

  const getFilteredChartData = () => {
    if (!removeOutliers) return chartData;
    return chartData.map((point: any) => {
      const newPoint: any = { lap: point.lap };
      selectedDrivers.forEach((driver) => {
        const time = point[driver];
        if (time === null || time === undefined) {
          newPoint[driver] = null;
          return;
        }
        const allTimes = data[driver].filter((t: number | null) => t !== null) as number[];
        const filteredTimes = removeOutliersFromTimes(allTimes, true);
        newPoint[driver] = filteredTimes.includes(time) ? time : null;
      });
      return newPoint;
    });
  };
  const filteredChartData = getFilteredChartData();

  // Y domain для графика
  let minTime = Infinity;
  let maxTime = -Infinity;
  selectedDrivers.forEach((driver) => {
    if (data[driver]) {
      filteredChartData.forEach((point) => {
        const time = point[driver];
        if (time !== null && time !== undefined && !isNaN(time)) {
          minTime = Math.min(minTime, time);
          maxTime = Math.max(maxTime, time);
        }
      });
    }
  });

  if (minTime === Infinity) {
    selectedDrivers.forEach((driver) => {
      if (data[driver]) {
        const validTimes = data[driver].filter((t: number | null) => t !== null);
        if (validTimes.length > 0) {
          minTime = Math.min(minTime, Math.min(...validTimes));
          maxTime = Math.max(maxTime, Math.max(...validTimes));
        }
      }
    });
  }

  const range = maxTime - minTime;
  const padding = range * 0.05;
  const yDomain = [minTime - padding, maxTime + padding];

  // Domain для среднего темпа
  const computeExpandedDomain = (min: number, max: number, minRange: number): [number, number] => {
    const rangeVal = max - min;
    if (!isFinite(min) || !isFinite(max)) return ['auto', 'auto'] as any;
    if (rangeVal <= 0) return [min - minRange / 2, max + minRange / 2];
    if (rangeVal < minRange) {
      const mid = (min + max) / 2;
      return [mid - minRange / 2, mid + minRange / 2];
    }
    const pad = rangeVal * 0.1;
    return [min - pad, max + pad];
  };
  const avgBarsDomain = selectedDrivers.length <= 3 && avgPaceData.length > 1
    ? computeExpandedDomain(
        Math.min(...avgPaceData.map((d) => d.avgTime)),
        Math.max(...avgPaceData.map((d) => d.avgTime)),
        0.25
      )
    : ['auto', 'auto'];

  // Domain для лучших кругов
  const bestBarsDomain = selectedDrivers.length <= 3 && bestLapsData.length > 1
    ? computeExpandedDomain(
        Math.min(...bestLapsData.map((d) => d.time)),
        Math.max(...bestLapsData.map((d) => d.time)),
        0.25
      )
    : ['auto', 'auto'];

  const bestLapsTickDrivers = bestLapsData.map((lap) => lap.driver);
  const bestLapsUniqueTimes = Array.from(new Set(bestLapsData.map((lap) => lap.time))).sort((a, b) => a - b);
  const bestLapsTickTimes = bestLapsUniqueTimes.length <= 8 ? bestLapsUniqueTimes : undefined;

  const onExport = async () => {
    if (!exportRef.current) return;
    await handleExportPNG(exportRef, chartMode, paceSubMode, raceTitle);
  };

  const getHeaderTitle = () => {
    const sessionName = sessionType === 'sprint' ? 'SPRINT' : 'RACE';
    let cleanTitle = raceTitle || '';
    cleanTitle = cleanTitle.replace(/ - (Спринт|Гонка)$/, '');
    return `${cleanTitle} ${sessionName}`.trim();
  };

  const getSubtitle = () => {
    switch (paceSubMode) {
      case 'line': return 'DRIVERS PACE BY LAP';
      case 'avg': return 'AVERAGE PACE';
      case 'table': return 'LAP TIMES TABLE';
      case 'gap': return 'DRIVERS GAPS';
      case 'boxplot': return 'BOX PLOT ANALYSIS';
      default: return '';
    }
  };

  return (
    <Box>
      <ExportButton id="export-laptime-btn" onClick={onExport} />

      <Box ref={exportRef} sx={{ width: '100%', bgcolor: '#cfcfcf', p: 2, borderRadius: 1, position: 'relative' }}>
        <Watermark opacity={0.12} />

        {chartMode === 'pace' ? (
          <>
            <Box sx={{ mb: 2, textAlign: 'center' }}>
              <Typography
                variant="h6"
                gutterBottom
                sx={{
                  fontFamily: TYPOGRAPHY.family.accent,
                  fontWeight: 800,
                  letterSpacing: '-0.02em',
                  fontSize: '1.2rem',
                  color: '#e10600',
                  mb: 0.5
                }}
              >
                {getHeaderTitle()}
              </Typography>
              <Typography
                variant="subtitle1"
                sx={{
                  fontFamily: TYPOGRAPHY.family.primary,
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  color: '#333'
                }}
              >
                {getSubtitle()}
              </Typography>
            </Box>

            {paceSubMode === 'boxplot' ? (
              <BoxPlotChart
                data={data}
                selectedDrivers={selectedDrivers}
                colorPalette={colorPalette}
                formatTime={formatTime}
              />
            ) : paceSubMode === 'table' ? (
              <LapTimeTable
                data={tableData}
                selectedDrivers={selectedDrivers}
                colorPalette={colorPalette}
                formatTime={formatTime}
                colorMode={colorMode}
                removeOutliers={removeOutliers}
                bestLapsData={bestLapsData}
                originalData={data}
              />
            ) : paceSubMode === 'line' ? (
              <PaceChart
                data={filteredChartData}
                selectedDrivers={selectedDrivers}
                colorPalette={colorPalette}
                formatTime={formatTime}
                yDomain={yDomain}
              />
            ) : paceSubMode === 'avg' ? (
              <AvgPaceChart
                data={avgPaceData}
                colorPalette={colorPalette}
                formatTime={formatTime}
                domain={avgBarsDomain}
              />
            ) : (
              <GapChart
                raceTitle={raceTitle}
                year={year}
                sessionType={sessionType}
                selectedDrivers={selectedDrivers}
              />
            )}
          </>
        ) : (
          <BestLapsChart
            bestLapsData={bestLapsData}
            chartData={chartData}
            selectedDrivers={selectedDrivers}
            colorPalette={colorPalette}
            formatTime={formatTime}
            yDomain={yDomain}
            bestLapsSubMode={bestLapsSubMode}
            setBestLapsSubMode={setBestLapsSubMode}
            bestLapsTickDrivers={bestLapsTickDrivers}
            bestLapsTickTimes={bestLapsTickTimes}
            bestBarsDomain={bestBarsDomain}
            bestLapsUniqueTimes={bestLapsUniqueTimes}
            bestLapNumByDriver={bestLapNumByDriver}
            raceTitle={raceTitle}
            year={year}
            sessionType={sessionType}
          />
        )}
      </Box>

      <Box sx={{ mt: 2, position: 'relative', display: 'flex', justifyContent: 'center' }}>
        <ViewToggle
          value={paceSubMode}
          onChange={setPaceSubMode}
          options={[
            { value: 'line', label: 'PACE' },
            { value: 'avg', label: 'AVERAGE' },
            { value: 'table', label: 'TABLE' },
            { value: 'gap', label: 'GAPS' },
            { value: 'boxplot', label: 'BOX PLOT' },
          ]}
        />
        <Box sx={{ position: 'absolute', right: 0, display: 'flex', gap: 2 }}>
          <SwitchControl
            checked={colorMode === 'column'}
            onChange={(checked) => setColorMode(checked ? 'column' : 'row')}
            label="BY DRIVER"
          />
          <SwitchControl
            checked={removeOutliers}
            onChange={setRemoveOutliers}
            label="CLEAN PACE"
          />
        </Box>
      </Box>
    </Box>
  );
};

export default LapTimeChart;