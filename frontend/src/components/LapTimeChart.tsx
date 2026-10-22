import React, { useRef, useState, useEffect } from 'react';
import { Box, Typography, CircularProgress } from '@mui/material';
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
import FastResultTable from './race/FastResultTable';
import HistoryChart from './race/HistoryChart';
import BestSectorsTable from './race/BestSectorsTable';
import BestSectorsMap from './race/BestSectorsMap';
import BestSectorsStats from './race/BestSectorsStats';
import { driverCodeToFullName } from './utils/driverColors';
import AllSectorsMap from './race/AllSectorsMap';
import MaxSpeedChart from './race/MaxSpeedChart';

import html2canvas from 'html2canvas';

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
  raceTitle?: string;
  year?: string;
  sessionType?: string;
  fastResultData?: any[] | null;
  onFastResultRefresh?: () => void;
  fastResultLoading?: boolean;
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
  const [colorMode, setColorMode] = useState<'row' | 'column'>('row');
  const [bestSectorsSubMode, setBestSectorsSubMode] = useState<'table' | 'map'>('table');
  const [sectorData, setSectorData] = useState<any[]>([]);
  const [sectorDataLoading, setSectorDataLoading] = useState(false);
  const [bestSectorsDataSource, setBestSectorsDataSource] = useState<'race' | 'qualifying'>('race');
  const [allSectorsSubMode, setAllSectorsSubMode] = useState<'stats' | 'map'>('stats');
const [allSectorsDataSource, setAllSectorsDataSource] = useState<'race' | 'qualifying'>('race');
const [maxSpeedData, setMaxSpeedData] = useState<any[]>([]);
const [maxSpeedLoading, setMaxSpeedLoading] = useState(false);
const [maxSpeedSubMode, setMaxSpeedSubMode] = useState<'chart'>('chart');
const [maxSpeedDataSource, setMaxSpeedDataSource] = useState<'race' | 'qualifying'>('race');

// ✅ Защита от undefined
  const hasData = data && data.laps && data.laps.length > 0;

  // ✅ Таблица с защитой
  const tableData = hasData ? data.laps.map((lap: number, index: number) => {
    const row: any = { lap };
    selectedDrivers.forEach((driver) => {
      if (data[driver] && data[driver][index] !== null) {
        row[driver] = formatTime(data[driver][index]);
      } else {
        row[driver] = '';
      }
    });
    return row;
  }) : [];

  // ✅ Лучшие круги с защитой
  const bestLapsData: { driver: string; lap: number; time: number; timeFormatted: string; color: string }[] = [];
  if (hasData) {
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
  }
  const bestLapNumByDriver = new Map(bestLapsData.map((lap) => [lap.driver, lap.lap]));

  // ✅ Средний темп с защитой
  const avgPaceData: { driver: string; avgTime: number; avgTimeFormatted: string; color: string }[] = [];
  if (hasData) {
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
  }

  // ✅ Данные для графика с защитой
  const chartData = hasData ? data.laps.map((lap: number, index: number) => {
    const point: any = { lap };
    selectedDrivers.forEach((driver) => {
      if (data[driver] && data[driver][index] !== null) {
        point[driver] = data[driver][index];
      }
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
      } else if (sessionType === 'sprint') {
        apiSessionType = 'sprint_qualifying';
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
        } else if (sessionType === 'sprint') {
          apiSessionType = 'sprint_qualifying';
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
      const url = `http://localhost:8000/api/best-sectors/${raceKey}?year=${year}&session=${apiSessionType}`;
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
        } else if (sessionType === 'sprint') {
          apiSession = 'sprint_qualifying';
        }
      } else if (maxSpeedDataSource === 'race') {
        // Для практик используем текущую сессию
        if (sessionType === 'practice_1' || sessionType === 'practice_2' || sessionType === 'practice_3') {
          apiSession = sessionType;
        }
      }

      const url = `http://localhost:8000/api/max-speeds/${raceKey}?year=${year}&session=${apiSession}`;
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

  try {
    // Создаем глубокий клон элемента с таблицей
    const originalElement = tableExportRef.current;
    const clone = originalElement.cloneNode(true) as HTMLElement;

    // Создаем временный контейнер
    const tempDiv = document.createElement('div');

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
  const cleanData = maxSpeedData.map(row => ({
    ...row,
    Interval: row.Interval ? row.Interval.trim() : 'Unknown'
  }));

  // Получаем уникальные интервалы
  const intervals = [...new Set(cleanData.map(row => row.Interval))];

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

  cleanData.forEach(row => {
    const speed = parseFloat(row.Speed);
    const interval = row.Interval || 'Unknown';
    if (row.Driver && !isNaN(speed)) {
      if (!driverSpeeds[interval]) {
        driverSpeeds[interval] = {};
      }
      // Сохраняем по полному имени
      if (!driverSpeeds[interval][row.Driver] || speed > driverSpeeds[interval][row.Driver]) {
        driverSpeeds[interval][row.Driver] = speed;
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
  domain={['auto', 'auto']}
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

      <Box sx={{ mt: 2, position: 'relative', display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 2 }}>
        <ViewToggle
          value={viewMode}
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
            <Box sx={{display: 'flex', gap: 2 }}>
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