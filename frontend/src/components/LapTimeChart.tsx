import React, { useRef, useState, useEffect } from 'react';
import { Box, Typography, CircularProgress, Slider } from '@mui/material';
import Watermark from './common/Watermark';
import ExportButton from './common/ExportButton';
import ViewToggle from './common/ViewToggle';
import SwitchControl from './common/SwitchControl';
import PaceChart from './race/PaceChart';
import RaceControlEditor from './race/RaceControlEditor';
import AvgPaceChart from './race/AvgPaceChart';
import BestLapsChart from './race/BestLapsChart';
import LapTimeTable from './race/LapTimeTable';
import { handleExportPNG } from './utils/exportUtils';
import GapChart from './race/GapChart';
import BoxPlotChart from './race/BoxPlotChart';
import FastResultTable from './race/FastResultTable';
import HistoryChart from './race/HistoryChart';
import BestSectorsTable from './race/BestSectorsTable';
import BestSectorsMap from './race/BestSectorsMap';
import BestSectorsStats from './race/BestSectorsStats';
import { driverCodeToFullName } from './utils/driverColors';
import AllSectorsMap from './race/AllSectorsMap';
import MaxSpeedChart from './race/MaxSpeedChart';

import html2canvas from 'html2canvas';
import { API_BASE_URL, getPitStops } from '../services/api';
import type { DataRow, PitStop, PlotData, RaceControlInterval } from '../services/api';
import {
  CLEAN_PACE_MAX,
  CLEAN_PACE_MIN,
  DEFAULT_CLEAN_PACE_LEVEL,
  cleanPaceUpperBound,
  filterCleanPaceTimes,
} from '../utils/cleanPace';

// Шрифт как в QualifyingDashboard
const TYPOGRAPHY = {
  family: {
    primary: "'Formula1-Regular_web_0'",
    mono: "'Formula1-Bold_web_0', 'JetBrains Mono', monospace",
    accent: "'Formula1-Bold_web_0', 'Titillium Web', sans-serif"
  }
};

interface LapTimeChartProps {
  data: PlotData | null;
  selectedDrivers: string[];
  raceTitle?: string;
  year?: string;
  sessionType?: string;
  fastResultData?: DataRow[] | null;
  onFastResultRefresh?: () => void;
  fastResultLoading?: boolean;
}

type ChartPoint = { lap: number } & Record<string, number | null>;
type TableRow = { lap: number } & Record<string, string | number>;
type AxisDomain = [number, number] | ['auto', 'auto'];

const AUTO_DOMAIN: ['auto', 'auto'] = ['auto', 'auto'];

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

const LapTimeChart: React.FC<LapTimeChartProps> = ({
  data,
  selectedDrivers,
  raceTitle = '',
  year = '',
  sessionType = '',
  fastResultData = null,
  onFastResultRefresh,
  fastResultLoading = false
}) => {
  const exportRef = useRef<HTMLDivElement>(null);
  const tableExportRef = useRef<HTMLDivElement>(null);
  const historyExportRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<'pace' | 'bestLaps' | 'fastResult' | 'bestSectors' | 'allSectors' | 'maxSpeed'>('pace');
  const [paceSubMode, setPaceSubMode] = useState<'line' | 'avg' | 'table' | 'gap' | 'boxplot' | 'history'>('line');
  const [bestLapsSubMode, setBestLapsSubMode] = useState<'bars' | 'stars' | 'table'>('stars');
  const [removeOutliers, setRemoveOutliers] = useState(false);
  const [cleanPaceLevel, setCleanPaceLevel] = useState(DEFAULT_CLEAN_PACE_LEVEL);
  const [colorMode, setColorMode] = useState<'row' | 'column'>('row');
  const [bestSectorsSubMode, setBestSectorsSubMode] = useState<'table' | 'map'>('table');
  const [sectorData, setSectorData] = useState<DataRow[]>([]);
  const [sectorDataLoading, setSectorDataLoading] = useState(false);
  const [bestSectorsDataSource, setBestSectorsDataSource] = useState<'race' | 'qualifying'>('race');
  const [allSectorsSubMode, setAllSectorsSubMode] = useState<'stats' | 'map'>('stats');
const [allSectorsDataSource, setAllSectorsDataSource] = useState<'race' | 'qualifying'>('race');
const [maxSpeedData, setMaxSpeedData] = useState<DataRow[]>([]);
const [maxSpeedLoading, setMaxSpeedLoading] = useState(false);
const [maxSpeedDataSource, setMaxSpeedDataSource] = useState<'race' | 'qualifying'>('race');
const [raceControlIntervals, setRaceControlIntervals] = useState<RaceControlInterval[]>([]);
const [pitStops, setPitStops] = useState<PitStop[]>([]);

useEffect(() => {
  setRaceControlIntervals([]);
}, [raceTitle, year, sessionType]);

useEffect(() => {
  let active = true;
  setPitStops([]);

  if (!raceTitle || !year || (sessionType !== 'race' && sessionType !== 'sprint')) {
    return () => {
      active = false;
    };
  }

  const raceKey = raceTitle.split(' - ')[0];
  getPitStops(raceKey, year, sessionType)
    .then((response) => {
      if (active) setPitStops(response.pit_stops ?? []);
    })
    .catch(() => {
      if (active) setPitStops([]);
    });

  return () => {
    active = false;
  };
}, [raceTitle, year, sessionType]);

// ✅ Защита от undefined
  const hasData = data && data.laps && data.laps.length > 0;

  // ✅ Таблица с защитой
  const tableData: TableRow[] = hasData && data ? data.laps.map((lap, index) => {
    const row: TableRow = { lap };
    selectedDrivers.forEach((driver) => {
      const series = data[driver];
      const time = Array.isArray(series) ? series[index] : null;
      row[driver] = typeof time === 'number' ? formatTime(time) : '';
    });
    return row;
  }) : [];

  // ✅ Лучшие круги с защитой
  const bestLapsData: { driver: string; lap: number; time: number; timeFormatted: string; color: string }[] = [];
  if (hasData && data) {
    selectedDrivers.forEach((driver, index) => {
      const series = data[driver];
      if (Array.isArray(series)) {
        let bestTime = Infinity;
        let bestLapNum = -1;
        series.forEach((time, idx) => {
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
  }
  const bestLapNumByDriver = new Map(bestLapsData.map((lap) => [lap.driver, lap.lap]));

  // ✅ Средний темп с защитой
  const avgPaceData: { driver: string; avgTime: number; avgTimeFormatted: string; color: string }[] = [];
  if (hasData && data) {
    selectedDrivers.forEach((driver, index) => {
      const series = data[driver];
      if (!Array.isArray(series)) return;
      const validTimes = Array.from(series).filter((time): time is number => typeof time === 'number');
      if (validTimes.length === 0) return;
      const filteredTimes = filterCleanPaceTimes(validTimes, removeOutliers, cleanPaceLevel);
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
  }

  // ✅ Данные для графика с защитой
  const chartData: ChartPoint[] = hasData && data ? data.laps.map((lap, index) => {
    const point: ChartPoint = { lap };
    selectedDrivers.forEach((driver) => {
      const series = data[driver];
      const time = Array.isArray(series) ? series[index] : null;
      point[driver] = typeof time === 'number' ? time : null;
    });
    return point;
  }) : [];

  useEffect(() => {
  const loadSectorData = async () => {
    // Определяем какой session type использовать для запроса
    let apiSessionType = sessionType;

    // Если выбран режим BEST SECTORS и источник данных "qualifying"
    if (viewMode === 'bestSectors' && bestSectorsDataSource === 'qualifying') {
      // Для гонки/спринта/практик используем qualifying данные
      if (sessionType === 'race' || sessionType === 'sprint' ||
          sessionType === 'practice_1' || sessionType === 'practice_2' || sessionType === 'practice_3') {
        apiSessionType = 'qualifying';
      }
    } else if (viewMode === 'bestSectors' && bestSectorsDataSource === 'race') {
      // Для практик используем текущую сессию
      if (sessionType === 'practice_1' || sessionType === 'practice_2' || sessionType === 'practice_3') {
        apiSessionType = sessionType;
      }
    } else if (viewMode === 'allSectors') {
      // Для ALL SECTORS
      if (allSectorsDataSource === 'qualifying') {
        if (sessionType === 'race' || sessionType === 'sprint' ||
            sessionType === 'practice_1' || sessionType === 'practice_2' || sessionType === 'practice_3') {
          apiSessionType = 'qualifying';
        }
      } else {
        // race data - используем текущую сессию
        apiSessionType = sessionType;
      }
    }

    if (!raceTitle) return;

    setSectorDataLoading(true);
    try {
      const raceKey = encodeURIComponent(raceTitle.split(' - ')[0]);
      const url = `${API_BASE_URL}/api/best-sectors/${raceKey}?year=${year}&session=${apiSessionType}`;
      console.log(`Загрузка секторных данных: ${url}`);

      const response = await fetch(url);
      const data = await response.json();
      if (data.status === 'success' && Array.isArray(data.data)) {
        setSectorData(data.data);
      } else {
        setSectorData([]);
        console.log(`Нет данных для сессии ${apiSessionType}`);
      }
    } catch (err) {
      console.error('Ошибка загрузки best sectors:', err);
      setSectorData([]);
    } finally {
      setSectorDataLoading(false);
    }
  };

  loadSectorData();
}, [raceTitle, year, sessionType, viewMode, bestSectorsDataSource, allSectorsDataSource]);

useEffect(() => {
  if (viewMode !== 'maxSpeed') return;
  const loadMaxSpeeds = async () => {
    if (!raceTitle) return;
    setMaxSpeedLoading(true);
    try {
      const raceKey = encodeURIComponent(raceTitle.split(' - ')[0]);

      // Определяем сессию для запроса в зависимости от источника данных
      let apiSession = sessionType;

      // Если выбран режим QUALIFYING и текущая сессия - гонка или спринт
      if (maxSpeedDataSource === 'qualifying') {
        // Для гонки/спринта/практик используем qualifying данные
        if (sessionType === 'race' || sessionType === 'sprint' ||
            sessionType === 'practice_1' || sessionType === 'practice_2' || sessionType === 'practice_3') {
          apiSession = 'qualifying';
        }
      } else if (maxSpeedDataSource === 'race') {
        // Для практик используем текущую сессию
        if (sessionType === 'practice_1' || sessionType === 'practice_2' || sessionType === 'practice_3') {
          apiSession = sessionType;
        }
      }

      const url = `${API_BASE_URL}/api/max-speeds/${raceKey}?year=${year}&session=${apiSession}`;
      console.log(`Загрузка максимальных скоростей: ${url}`);
      const response = await fetch(url);
      const data = await response.json();
      if (data.status === 'success' && Array.isArray(data.data)) {
        setMaxSpeedData(data.data);
      } else {
        setMaxSpeedData([]);
      }
    } catch (err) {
      console.error('Ошибка загрузки max speeds:', err);
      setMaxSpeedData([]);
    } finally {
      setMaxSpeedLoading(false);
    }
  };
  loadMaxSpeeds();
}, [viewMode, raceTitle, year, sessionType, maxSpeedDataSource]);

  const getFilteredChartData = () => {
      if (!data?.laps) return [];
    if (!removeOutliers) return chartData;

    const upperBounds = new Map<string, number | null>();
    selectedDrivers.forEach((driver) => {
      const series = data[driver];
      if (!Array.isArray(series)) {
        upperBounds.set(driver, null);
        return;
      }
      const allTimes = Array.from(series).filter((value): value is number => typeof value === 'number');
      upperBounds.set(driver, cleanPaceUpperBound(allTimes, cleanPaceLevel));
    });

    return chartData.map((point): ChartPoint => {
      const newPoint: ChartPoint = { lap: point.lap };
      selectedDrivers.forEach((driver) => {
        const time = point[driver];
        const upperBound = upperBounds.get(driver);
        if (time === null || upperBound === null || upperBound === undefined) {
          newPoint[driver] = null;
          return;
        }
        newPoint[driver] = time <= upperBound ? time : null;
      });
      return newPoint;
    });
  };
  const filteredChartData = getFilteredChartData();

  // Y domain для графика
  let minTime = Infinity;
  let maxTime = -Infinity;
  if (data) {
    selectedDrivers.forEach((driver) => {
      if (data[driver]) {
        filteredChartData.forEach((point) => {
          const time = point[driver];
          if (time !== null && Number.isFinite(time)) {
            minTime = Math.min(minTime, time);
            maxTime = Math.max(maxTime, time);
          }
        });
      }
    });

    if (minTime === Infinity) {
      selectedDrivers.forEach((driver) => {
        const series = data[driver];
        if (Array.isArray(series)) {
          const validTimes = Array.from(series).filter((time): time is number => typeof time === 'number');
          const domainTimes = removeOutliers
            ? filterCleanPaceTimes(validTimes, true, cleanPaceLevel)
            : validTimes;
          if (domainTimes.length > 0) {
            minTime = Math.min(minTime, Math.min(...domainTimes));
            maxTime = Math.max(maxTime, Math.max(...domainTimes));
          }
        }
      });
    }
  }

  const range = maxTime - minTime;
  const padding = range * 0.05;
  const yDomain: [number, number] = [minTime - padding, maxTime + padding];

  // Domain для среднего темпа
  const computeExpandedDomain = (min: number, max: number, minRange: number): AxisDomain => {
    const rangeVal = max - min;
    if (!Number.isFinite(min) || !Number.isFinite(max)) return AUTO_DOMAIN;
    if (rangeVal <= 0) return [min - minRange / 2, max + minRange / 2];
    if (rangeVal < minRange) {
      const mid = (min + max) / 2;
      return [mid - minRange / 2, mid + minRange / 2];
    }
    const pad = rangeVal * 0.1;
    return [min - pad, max + pad];
  };
  const avgBarsDomain: AxisDomain = selectedDrivers.length <= 3 && avgPaceData.length > 1
    ? computeExpandedDomain(
        Math.min(...avgPaceData.map((d) => d.avgTime)),
        Math.max(...avgPaceData.map((d) => d.avgTime)),
        0.25
      )
    : AUTO_DOMAIN;

  // Domain для лучших кругов
  const bestBarsDomain: AxisDomain = selectedDrivers.length <= 3 && bestLapsData.length > 1
    ? computeExpandedDomain(
        Math.min(...bestLapsData.map((d) => d.time)),
        Math.max(...bestLapsData.map((d) => d.time)),
        0.25
      )
    : AUTO_DOMAIN;

  const bestLapsTickDrivers = bestLapsData.map((lap) => lap.driver);
  const bestLapsUniqueTimes = Array.from(new Set(bestLapsData.map((lap) => lap.time))).sort((a, b) => a - b);
  const bestLapsTickTimes = bestLapsUniqueTimes.length <= 8 ? bestLapsUniqueTimes : undefined;

  const onExport = async () => {
  if (viewMode === 'pace' && paceSubMode === 'table') {
    await onExportTable();
  } else if (viewMode === 'pace' && paceSubMode === 'history') {
    await onExportHistory();
  } else {
    if (!exportRef.current) return;
    try {
      await handleExportPNG(exportRef, viewMode, paceSubMode, raceTitle);
    } catch (error) {
      console.error('Ошибка при экспорте:', error);
    }
  }
};

const onExportTable = async () => {
  if (!tableExportRef.current) return;

  const tempDiv = document.createElement('div');

  try {
    // Создаем глубокий клон элемента с таблицей
    const originalElement = tableExportRef.current;
    const clone = originalElement.cloneNode(true) as HTMLElement;

    // Копируем все вычисленные стили с оригинального элемента
    const originalStyles = window.getComputedStyle(originalElement);
    tempDiv.style.cssText = originalStyles.cssText;
    tempDiv.style.position = 'fixed';
    tempDiv.style.top = '0';
    tempDiv.style.left = '0';
    tempDiv.style.zIndex = '10000';
    tempDiv.style.backgroundColor = '#cfcfcf';
    tempDiv.style.padding = '20px';
    tempDiv.style.width = 'auto';
    tempDiv.style.minWidth = '100vw';
    tempDiv.style.maxHeight = 'none';
    tempDiv.style.overflow = 'visible';
    tempDiv.style.border = 'none';

    tempDiv.appendChild(clone);
    document.body.appendChild(tempDiv);

    // Ждем рендера
    await new Promise(resolve => setTimeout(resolve, 200));

    const canvas = await html2canvas(tempDiv, {
      scale: 2,
      backgroundColor: '#cfcfcf',
      logging: false,
      useCORS: true,
      windowWidth: tempDiv.scrollWidth,
      windowHeight: tempDiv.scrollHeight
    });

    const link = document.createElement('a');
    const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
    link.download = `f1_lap_times_${timestamp}.png`;
    link.href = canvas.toDataURL();
    link.click();

  } catch (error) {
    console.error('Ошибка при экспорте таблицы:', error);
    alert('Ошибка при сохранении таблицы');
  } finally {
    if (document.body.contains(tempDiv)) {
      document.body.removeChild(tempDiv);
    }
  }
};

const onExportHistory = async () => {
  if (!historyExportRef.current) return;

  let tempDiv: HTMLDivElement | null = null;

  try {
    const originalElement = historyExportRef.current;
    const clone = originalElement.cloneNode(true) as HTMLElement;

    // Находим canvas в клоне и принудительно перерисовываем его
    const clonedCanvas = clone.querySelector('canvas') as HTMLCanvasElement;
    if (clonedCanvas) {
      // Копируем содержимое из оригинального canvas
      const originalCanvas = originalElement.querySelector('canvas') as HTMLCanvasElement;
      if (originalCanvas && originalCanvas.width > 0 && originalCanvas.height > 0) {
        const ctx = clonedCanvas.getContext('2d');
        if (ctx) {
          clonedCanvas.width = originalCanvas.width;
          clonedCanvas.height = originalCanvas.height;
          ctx.drawImage(originalCanvas, 0, 0);
        }
      }
    }

    tempDiv = document.createElement('div');
    tempDiv.style.position = 'fixed';
    tempDiv.style.top = '0';
    tempDiv.style.left = '0';
    tempDiv.style.zIndex = '10000';
    tempDiv.style.backgroundColor = '#cfcfcf';
    tempDiv.style.padding = '20px';
    tempDiv.style.width = 'auto';
    tempDiv.style.minWidth = '100vw';
    tempDiv.style.maxHeight = 'none';
    tempDiv.style.overflow = 'visible';
    tempDiv.style.border = 'none';

    tempDiv.appendChild(clone);
    document.body.appendChild(tempDiv);

    // Даем время на отрисовку
    await new Promise(resolve => setTimeout(resolve, 500));

    const canvas = await html2canvas(tempDiv, {
      scale: 3,
      backgroundColor: '#cfcfcf',
      logging: false,
      useCORS: true,
      windowWidth: tempDiv.scrollWidth,
      windowHeight: tempDiv.scrollHeight,
    });

    const link = document.createElement('a');
    const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
    link.download = `history_chart_${timestamp}.png`;
    link.href = canvas.toDataURL();
    link.click();

  } catch (error) {
    console.error('Ошибка при экспорте истории:', error);
    alert('Ошибка при сохранении графика');
  } finally {
    if (tempDiv && document.body.contains(tempDiv)) {
      document.body.removeChild(tempDiv);
    }
  }
};

  const getHeaderTitle = () => {
  let sessionName = '';
  switch(sessionType) {
    case 'sprint': sessionName = 'SPRINT'; break;
    case 'race': sessionName = 'RACE'; break;
    case 'practice_1': sessionName = 'PRACTICE 1'; break;
    case 'practice_2': sessionName = 'PRACTICE 2'; break;
    case 'practice_3': sessionName = 'PRACTICE 3'; break;
    default: sessionName = sessionType?.toUpperCase() || '';
  }
  let cleanTitle = raceTitle || '';
  cleanTitle = cleanTitle.replace(/ - (sprint|race|practice_[123])$/, '');
  return `${cleanTitle} ${sessionName}`.trim();
};

  const getSubtitle = () => {
    if (viewMode === 'pace') {
      switch (paceSubMode) {
        case 'line': return 'DRIVERS PACE BY LAP';
        case 'avg': return 'AVERAGE PACE';
        case 'table': return 'LAP TIMES TABLE';
        case 'gap': return 'DRIVERS GAPS';
        case 'boxplot': return 'BOX PLOT ANALYSIS';
        case 'history': return ' POSITION HISTORY';
        default: return '';
      }
    } else if (viewMode === 'bestLaps') {
      switch (bestLapsSubMode) {
        case 'bars': return 'BEST LAPS CHART';
        case 'stars': return 'LAP TIME EVOLUTION';
        case 'table': return 'FASTEST LAPS TABLE';
        default: return '';
      }
    } else if (viewMode === 'maxSpeed') {
      return 'MAX SPEED';
    } else {
      return 'FAST RESULT';
    }
  };

  const renderContent = () => {
    if (viewMode === 'pace') {
      if (!hasData) {
        return (
          <Box sx={{ textAlign: 'center', py: 4 }}>
            <Typography sx={{ fontFamily: TYPOGRAPHY.family.primary }}>
              Нет данных для графиков. Нажмите "Построить" после выбора гонщиков.
            </Typography>
          </Box>
        );
      }
      if (paceSubMode === 'boxplot') {
        return (
          <BoxPlotChart
            data={data}
            selectedDrivers={selectedDrivers}
            colorPalette={colorPalette}
            formatTime={formatTime}
          />
        );
      } else if (paceSubMode === 'table') {
  return (
    <div ref={tableExportRef}>
      <LapTimeTable
        data={tableData}
        selectedDrivers={selectedDrivers}
        colorPalette={colorPalette}
        formatTime={formatTime}
        colorMode={colorMode}
        removeOutliers={removeOutliers}
        cleanPaceLevel={cleanPaceLevel}
        bestLapsData={bestLapsData}
        originalData={data}
      />
    </div>
  );
} else if (paceSubMode === 'line') {
        return (
          <PaceChart
            data={filteredChartData}
            selectedDrivers={selectedDrivers}
            colorPalette={colorPalette}
            formatTime={formatTime}
            yDomain={yDomain}
            raceControlIntervals={(sessionType === 'race' || sessionType === 'sprint') ? raceControlIntervals : []}
            pitStops={pitStops}
          />
        );
      } else if (paceSubMode === 'avg') {
        return (
          <AvgPaceChart
            data={avgPaceData}
            colorPalette={colorPalette}
            formatTime={formatTime}
            domain={avgBarsDomain}
          />
        );
      } else if (paceSubMode === 'history') {
  return (
    <div ref={historyExportRef}>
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
      <HistoryChart
        raceTitle={raceTitle}
        year={year}
        sessionType={sessionType}
        selectedDrivers={selectedDrivers}
      />
    </div>
  );
} else {
        return (
          <GapChart
            raceTitle={raceTitle}
            year={year}
            sessionType={sessionType}
            selectedDrivers={selectedDrivers}
          />
        );
      }
    } else if (viewMode === 'bestLaps') {
        if (!hasData || bestLapsData.length === 0) {
        return (
          <Box sx={{ textAlign: 'center', py: 4 }}>
            <Typography sx={{ fontFamily: TYPOGRAPHY.family.primary }}>
              Нет данных для лучших кругов. Нажмите "Построить" после выбора гонщиков.
            </Typography>
          </Box>
        );
      }
      return (
        <BestLapsChart
          bestLapsData={bestLapsData}
          chartData={chartData}
          selectedDrivers={selectedDrivers}
          colorPalette={colorPalette}
          formatTime={formatTime}
          yDomain={yDomain}
          bestLapsSubMode={bestLapsSubMode}
          bestLapsTickDrivers={bestLapsTickDrivers}
          bestLapsTickTimes={bestLapsTickTimes}
          bestBarsDomain={bestBarsDomain}
          bestLapsUniqueTimes={bestLapsUniqueTimes}
          bestLapNumByDriver={bestLapNumByDriver}
          raceTitle={raceTitle}
          year={year}
          sessionType={sessionType}
        />
      );
     } else if (viewMode === 'bestSectors') {
  const dataSourceLabel = bestSectorsDataSource === 'race' ? 'RACE' :
                          (sessionType === 'sprint' ? 'SPRINT QUALIFYING' : 'QUALIFYING');
  return (
    <>
      <Box sx={{ mb: 2, textAlign: 'center' }}>
        <Typography variant="h6" gutterBottom sx={{ fontFamily: TYPOGRAPHY.family.accent, fontWeight: 800, letterSpacing: '-0.02em', fontSize: '1.2rem', color: '#e10600', mb: 0.5 }}>
          {getHeaderTitle()}
        </Typography>
        <Typography variant="subtitle1" sx={{ fontFamily: TYPOGRAPHY.family.primary, fontWeight: 600, fontSize: '0.85rem', color: '#333' }}>
          BEST SECTORS - {bestSectorsSubMode === 'table' ? 'TABLE' : 'TRACK MAP'} ({dataSourceLabel})
        </Typography>
      </Box>
      {bestSectorsSubMode === 'table' ? (
        <BestSectorsTable
          raceTitle={raceTitle}
          year={year}
          sessionType={bestSectorsDataSource === 'race' ? sessionType :
                        (sessionType === 'sprint' ? 'sprint_qualifying' : 'qualifying')}
        />
      ) : (
        <BestSectorsMap
          raceTitle={raceTitle}
          year={year}
          sessionType={sessionType}
          sectorData={sectorData}
          selectedDrivers={selectedDrivers}
          isLoading={sectorDataLoading}
        />
      )}
    </>
  );
} else if (viewMode === 'allSectors') {
  const dataSourceLabel = allSectorsDataSource === 'race' ? 'RACE' : 'QUALIFYING';
  return (
    <>
      <Box sx={{ mb: 2, textAlign: 'center' }}>
        <Typography variant="h6" gutterBottom sx={{ fontFamily: TYPOGRAPHY.family.accent, fontWeight: 800, letterSpacing: '-0.02em', fontSize: '1.2rem', color: '#e10600', mb: 0.5 }}>
          {getHeaderTitle()}
        </Typography>
        <Typography variant="subtitle1" sx={{ fontFamily: TYPOGRAPHY.family.primary, fontWeight: 600, fontSize: '0.85rem', color: '#333' }}>
          ALL SECTORS - {allSectorsSubMode === 'stats' ? 'STATS' : 'TRACK MAP'} ({dataSourceLabel})
        </Typography>
      </Box>
      {allSectorsSubMode === 'stats' ? (
        <BestSectorsStats
          raceTitle={raceTitle}
          year={year}
          sessionType={sessionType}
          selectedDrivers={selectedDrivers}
          dataSource={allSectorsDataSource}
        />
      ) : (
         <AllSectorsMap  // ← изменено с BestSectorsMap на AllSectorsMap
          raceTitle={raceTitle}
    year={year}
    sessionType={sessionType}
    selectedDrivers={selectedDrivers}
    dataSource={allSectorsDataSource}
        />
      )}
    </>
  );
} else if (viewMode === 'maxSpeed') {
  if (maxSpeedLoading) {
    return <Box sx={{ textAlign: 'center', py: 4 }}><CircularProgress /><Typography>Загрузка...</Typography></Box>;
  }
  if (!maxSpeedData || maxSpeedData.length === 0) {
    return <Box sx={{ textAlign: 'center', py: 4 }}>Нет данных о максимальных скоростях</Box>;
  }

  // Очищаем интервалы от пробелов
  const cleanData: DataRow[] = maxSpeedData.map((row): DataRow => ({
    ...row,
    Interval: typeof row.Interval === 'string' ? row.Interval.trim() : 'Unknown',
  }));

  // Получаем уникальные интервалы
  const intervals = Array.from(new Set(cleanData.map((row) => String(row.Interval ?? 'Unknown'))));

  // 🔥 ФУНКЦИЯ ДЛЯ СОПОСТАВЛЕНИЯ ИМЕН ИЗ CSV С КОДАМИ
  const getDriverCodeFromName = (driverName: string): string => {
    // Ищем в driverCodeToFullName по полному имени
    for (const [code, fullName] of Object.entries(driverCodeToFullName)) {
      if (fullName === driverName) {
        return code;
      }
    }
    // Если не нашли, пробуем по фамилии
    const parts = driverName.split(' ');
    const lastName = parts[parts.length - 1];
    for (const [code, fullName] of Object.entries(driverCodeToFullName)) {
      if (fullName.includes(lastName)) {
        return code;
      }
    }
    return 'UNK';
  };

  // Группируем по Driver и интервалу
  const driverSpeeds: { [interval: string]: { [driver: string]: number } } = {};

  cleanData.forEach((row) => {
    const speed = typeof row.Speed === 'number' ? row.Speed : Number.parseFloat(String(row.Speed ?? ''));
    const driver = typeof row.Driver === 'string' ? row.Driver : '';
    const interval = typeof row.Interval === 'string' ? row.Interval : 'Unknown';
    if (driver && Number.isFinite(speed)) {
      driverSpeeds[interval] ??= {};
      if (!driverSpeeds[interval][driver] || speed > driverSpeeds[interval][driver]) {
        driverSpeeds[interval][driver] = speed;
      }
    }
  });

  // 🔥 ФИЛЬТРУЕМ ПО ВЫБРАННЫМ ГОНЩИКАМ ПО КОДАМ
  const chartData: { driver: string; maxSpeed: number; maxSpeedFormatted: string; interval: string }[] = [];

  Object.keys(driverSpeeds).forEach(interval => {
    Object.keys(driverSpeeds[interval]).forEach(driverFullName => {
      // Получаем код гонщика из полного имени
      const driverCode = getDriverCodeFromName(driverFullName);
      // Проверяем, есть ли этот код в выбранных
      if (selectedDrivers.includes(driverCode)) {
        chartData.push({
          driver: driverFullName,
          maxSpeed: driverSpeeds[interval][driverFullName],
          maxSpeedFormatted: `${driverSpeeds[interval][driverFullName].toFixed(1)} km/h`,
          interval: interval
        });
      }
    });
  });

  console.log('Chart data:', chartData);

  if (chartData.length === 0) {
    return (
      <Box sx={{ textAlign: 'center', py: 4 }}>
        <Typography>Нет данных для выбранных гонщиков</Typography>
        <Typography variant="caption" sx={{ display: 'block', mt: 1, color: '#666' }}>
          Доступные гонщики: {Object.keys(driverSpeeds['SPEED TRAP'] || {}).join(', ')}
        </Typography>
        <Typography variant="caption" sx={{ display: 'block', color: '#666' }}>
          Выбраны: {selectedDrivers.join(', ')}
        </Typography>
      </Box>
    );
  }

  return (
    <>
      <Box sx={{ mb: 2, textAlign: 'center' }}>
      </Box>
      <MaxSpeedChart
  data={chartData}
  colorPalette={colorPalette}
  formatSpeed={(speed) => `${speed.toFixed(1)} km/h`}
  availableIntervals={intervals}
  raceTitle={raceTitle}  // ✅ ДОБАВИТЬ
  year={year}
  selectedDrivers={selectedDrivers}// ✅ ДОБАВИТЬ
/>
    </>
  );
} else {
      return (
        <FastResultTable
          data={fastResultData}
          sessionType={sessionType}
          title={raceTitle}
          onRefresh={onFastResultRefresh}
          loading={fastResultLoading}
        />
      );
    }
  };

  return (
    <Box>
      <ExportButton id="export-laptime-btn" onClick={onExport} />

      <Box
        ref={exportRef}
        sx={{
          width: '100%',
          bgcolor: '#cfcfcf',
          p: 2,
          borderRadius: 1,
          position: 'relative',
        }}
      >
        <Watermark opacity={0.12} />

        <Box sx={{ mb: 2, textAlign: 'center' }}>
  {!(viewMode === 'pace' && paceSubMode === 'history') && viewMode !== 'bestSectors' && viewMode !== 'allSectors' && (
    <>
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
    </>
  )}
</Box>

        {renderContent()}
      </Box>

      {viewMode === 'pace' && paceSubMode === 'line' && (sessionType === 'race' || sessionType === 'sprint') && (
        <RaceControlEditor
          raceTitle={raceTitle}
          year={year}
          sessionType={sessionType}
          onChange={setRaceControlIntervals}
        />
      )}

      <Box sx={{ mt: 2, position: 'relative', display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 2 }}>
        <ViewToggle
          value={viewMode}
          onChange={setViewMode}
          options={[
            { value: 'pace', label: 'PACE' },
            { value: 'bestLaps', label: 'BEST LAPS' },
            { value: 'bestSectors', label: 'BEST SECTORS' },
            { value: 'allSectors', label: 'ALL SECTORS' },
            { value: 'maxSpeed', label: 'MAX SPEED' }
          ]}
        />

        {viewMode === 'pace' && (
          <>
            <ViewToggle
              value={paceSubMode}
              onChange={setPaceSubMode}
              options={[
                { value: 'line', label: 'PACE' },
                { value: 'avg', label: 'AVERAGE' },
                { value: 'table', label: 'TABLE' },
                { value: 'gap', label: 'GAPS' },
                { value: 'boxplot', label: 'BOX PLOT' },
                { value: 'history', label: 'HISTORY' },
              ]}
            />
            <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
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
              <Box
                sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 132 }}
                title="0.0 — максимальная очистка (только быстрые круги), 1.5 — стандарт, 3.0 — мягкая очистка"
              >
                <Typography
                  variant="caption"
                  sx={{ fontSize: '0.65rem', color: removeOutliers ? 'text.secondary' : 'text.disabled' }}
                >
                  TRIM
                </Typography>
                <Slider
                  size="small"
                  min={CLEAN_PACE_MIN}
                  max={CLEAN_PACE_MAX}
                  step={0.1}
                  value={cleanPaceLevel}
                  onChange={(_, value) => setCleanPaceLevel(value as number)}
                  disabled={!removeOutliers}
                  aria-label="Clean pace trim level"
                  sx={{
                    width: 82,
                    py: 1,
                    '& .MuiSlider-thumb': { width: 10, height: 10 },
                    '& .MuiSlider-rail': { opacity: 0.3 },
                  }}
                />
                <Typography
                  variant="caption"
                  sx={{
                    minWidth: 28,
                    fontSize: '0.65rem',
                    color: removeOutliers ? 'text.secondary' : 'text.disabled',
                  }}
                >
                  {cleanPaceLevel.toFixed(1)}
                </Typography>
              </Box>
            </Box>
          </>
        )}

        {viewMode === 'bestLaps' && (
          <ViewToggle
            value={bestLapsSubMode}
            onChange={(val) => setBestLapsSubMode(val as 'bars' | 'stars' | 'table')}
            options={[
              { value: 'bars', label: 'DIAGRAM' },
              { value: 'stars', label: 'CHART' },
              { value: 'table', label: 'TABLE' },
            ]}
          />
        )}

        {viewMode === 'bestSectors' && (
  <>
    <ViewToggle
      value={bestSectorsSubMode}
      onChange={(val) => setBestSectorsSubMode(val as 'table' | 'map')}
      options={[
        { value: 'table', label: 'TABLE' },
        { value: 'map', label: 'MAP' },
      ]}
    />
    <ViewToggle
      value={bestSectorsDataSource}
      onChange={(val) => setBestSectorsDataSource(val as 'race' | 'qualifying')}
      options={[
        { value: 'race', label: 'RACE' },
        { value: 'qualifying', label: 'QUALIFYING' },
      ]}
    />
  </>
)}
{viewMode === 'allSectors' && (
  <>
    <ViewToggle
      value={allSectorsSubMode}
      onChange={(val) => setAllSectorsSubMode(val as 'stats' | 'map')}
      options={[
        { value: 'stats', label: 'STATS' },
        { value: 'map', label: 'MAP' },
      ]}
    />
    <ViewToggle
      value={allSectorsDataSource}
      onChange={(val) => setAllSectorsDataSource(val as 'race' | 'qualifying')}
      options={[
        { value: 'race', label: 'RACE DATA' },
        { value: 'qualifying', label: 'QUALIFYING DATA' },
      ]}
    />
  </>
)}
{viewMode === 'maxSpeed' && (
  <>
    <ViewToggle
      value={maxSpeedDataSource}
      onChange={(val) => setMaxSpeedDataSource(val as 'race' | 'qualifying')}
      options={[
        { value: 'race', label: 'RACE DATA' },
        { value: 'qualifying', label: 'QUALIFYING DATA' },
      ]}
    />
  </>
)}
      </Box>
    </Box>
  );
};

export default LapTimeChart;
