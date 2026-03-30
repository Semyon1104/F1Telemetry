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
import {
  Box,
  Typography,
  Button,
  Switch,
  FormControlLabel,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper as TablePaper
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import html2canvas from 'html2canvas';

interface LapTimeChartProps {
  data: any;
  selectedDrivers: string[];
  chartMode: ChartMode;
  raceTitle?: string;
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

// Компонент водяного знака
const Watermark: React.FC<{ opacity?: number }> = ({ opacity = 0.12 }) => {
  const currentYear = new Date().getFullYear();

  return (
    <>
      {/* Угловой водяной знак */}
      <Typography
        className="watermark-corner"
        sx={{
          position: 'absolute',
          bottom: 16,
          right: 16,
          opacity,
          fontSize: '0.75rem',
          color: '#000',
          pointerEvents: 'none',
          zIndex: 10,
          fontFamily: 'monospace',
        }}
      >
        © F1Party {currentYear} | https://t.me/formula1party
      </Typography>

      {/* Центральный водяной знак */}
      <Typography
        className="watermark-center"
        sx={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%) rotate(-20deg)',
          opacity: opacity * 0.6,
          fontSize: '2rem',
          fontWeight: 'bold',
          color: '#000',
          pointerEvents: 'none',
          zIndex: 10,
          whiteSpace: 'nowrap',
          letterSpacing: '4px',
        }}
      >
        F1Party
      </Typography>
    </>
  );
};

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

const LapTimeChart: React.FC<LapTimeChartProps> = ({ data, selectedDrivers, chartMode, raceTitle = '' }) => {
  const chartRef = useRef<HTMLDivElement>(null);
  const [paceSubMode, setPaceSubMode] = useState<'line' | 'avg' | 'table'>('line');
  const [bestLapsSubMode, setBestLapsSubMode] = useState<'bars' | 'stars'>('stars');
  const [removeOutliers, setRemoveOutliers] = useState(false);
  const [colorMode, setColorMode] = useState<'row' | 'column'>('row');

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

    // Для табличного режима временно убираем ограничения у всех контейнеров
    let originalStyles: Array<{ element: HTMLElement; overflow: string; maxWidth: string; width: string }> = [];

    if (chartMode === 'pace' && paceSubMode === 'table') {
      // Находим все родительские контейнеры, которые могут ограничивать ширину
      const containers = [
        chartRef.current,
        chartRef.current.parentElement,
        chartRef.current.closest('.MuiPaper-root'),
        chartRef.current.closest('.MuiContainer-root')
      ];

      containers.forEach(container => {
        if (container && container instanceof HTMLElement) {
          originalStyles.push({
            element: container,
            overflow: container.style.overflow,
            maxWidth: container.style.maxWidth,
            width: container.style.width
          });
          container.style.overflow = 'visible';
          container.style.maxWidth = 'none';
          container.style.width = 'auto';
        }
      });

      // Настройка таблицы
      const tableContainer = chartRef.current.querySelector('.MuiTableContainer-root');
      const table = chartRef.current.querySelector('table');
      if (tableContainer) {
        originalStyles.push({
          element: tableContainer as HTMLElement,
          overflow: (tableContainer as HTMLElement).style.overflow,
          maxWidth: (tableContainer as HTMLElement).style.maxWidth,
          width: (tableContainer as HTMLElement).style.width
        });
        (tableContainer as HTMLElement).style.overflow = 'visible';
        (tableContainer as HTMLElement).style.maxHeight = 'none';
      }
      if (table) {
        (table as HTMLElement).style.minWidth = 'max-content';
      }
    }

    // Временно увеличиваем видимость водяного знака
    const watermarkCorner = chartRef.current.querySelector('.watermark-corner');
    const watermarkCenter = chartRef.current.querySelector('.watermark-center');
    if (watermarkCorner) {
      (watermarkCorner as HTMLElement).style.opacity = '0.3';
    }
    if (watermarkCenter) {
      (watermarkCenter as HTMLElement).style.opacity = '0.2';
    }

    const canvas = await html2canvas(chartRef.current, {
      scale: 2,
      backgroundColor: '#ffffff',
      logging: false,
      useCORS: true,
      windowWidth: chartRef.current.scrollWidth,
      windowHeight: chartRef.current.scrollHeight,
    });

    // Возвращаем обратно все стили
    originalStyles.forEach(({ element, overflow, maxWidth, width }) => {
      element.style.overflow = overflow;
      element.style.maxWidth = maxWidth;
      element.style.width = width;
    });

    if (watermarkCorner) {
      (watermarkCorner as HTMLElement).style.opacity = '0.12';
    }
    if (watermarkCenter) {
      (watermarkCenter as HTMLElement).style.opacity = '0.072';
    }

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

  // Функция для удаления выбросов (IQR метод)
  const removeOutliersFromTimes = (times: number[]): number[] => {
  if (!removeOutliers || times.length < 4) return times;

  const sorted = [...times].sort((a, b) => a - b);
  const q1 = sorted[Math.floor(sorted.length * 0.25)];
  const q3 = sorted[Math.floor(sorted.length * 0.75)];
  const iqr = q3 - q1;

  // Удаляем только те круги, которые значительно медленнее (верхний выброс)
  // Не трогаем быстрые круги (нижний выброс)
  const upperBound = q3 + 1.5 * iqr;

  return times.filter(t => t <= upperBound);
};

  // Считаем средний темп по каждому выбранному гонщику с учетом выбросов
  const avgPaceData: AvgPaceData[] = [];
  selectedDrivers.forEach((driver, index) => {
    if (!data[driver]) return;
    let validTimes = (data[driver] as (number | null)[]).filter((t) => t !== null) as number[];
    if (validTimes.length === 0) return;

    const filteredTimes = removeOutliersFromTimes(validTimes);
    if (filteredTimes.length === 0) return;

    const sum = filteredTimes.reduce((acc, t) => acc + t, 0);
    const avg = sum / filteredTimes.length;
    avgPaceData.push({
      driver,
      avgTime: avg,
      avgTimeFormatted: formatTime(avg),
      color: colorPalette[index % colorPalette.length],
    });
  });

  avgPaceData.sort((a, b) => a.avgTime - b.avgTime);

  const computeExpandedDomain = (min: number, max: number, minRange: number): [number, number] => {
    const range = max - min;
    if (!isFinite(min) || !isFinite(max)) return ['auto', 'auto'] as any;
    if (range <= 0) {
      return [min - minRange / 2, max + minRange / 2];
    }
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

  // Фильтрация данных для удаления выбросов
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
        const filteredTimes = removeOutliersFromTimes(allTimes);

        if (filteredTimes.includes(time)) {
          newPoint[driver] = time;
        } else {
          newPoint[driver] = null;
        }
      });

      return newPoint;
    });
  };

  const filteredChartData = getFilteredChartData();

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
  const bestLapsTickTimes = bestLapsUniqueTimes.length <= 8 ? bestLapsUniqueTimes : undefined;

  return (
    <Box>
      {/* Кнопка сохранения справа вверху */}
      <Box sx={{ mb: 2, display: 'flex', justifyContent: 'flex-end' }}>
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

      <Box ref={chartRef} sx={{ width: '100%', bgcolor: 'white', p: 2, borderRadius: 1, position: 'relative' }}>
        {/* Водяной знак */}
        <Watermark opacity={0.12} />

        {chartMode === 'pace' ? (
  <>
    {/* Заголовок в зависимости от подрежима */}
    <Typography variant="h6" gutterBottom sx={{ mb: 2, textAlign: 'center' }}>
      {raceTitle && `${raceTitle} — `}
      {paceSubMode === 'line' ? 'Темп гонщиков по кругам' :
       paceSubMode === 'avg' ? 'Средний темп гонщиков' :
       'Таблица времен кругов'}
    </Typography>

    {/* Таблица */}
    {paceSubMode === 'table' ? (
  <Box sx={{ width: '100%', overflow: 'auto', mx: -2, px: 2 }}>
    <TableContainer
      component={TablePaper}
      sx={{
        width: '100%',
        minWidth: '100%',
        maxHeight: 1300,
        overflow: 'auto',
        '& .MuiTableCell-root': {
          fontSize: '0.65rem',
          padding: '2px 4px',
          fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
          lineHeight: 1.2,
        }
      }}
    >
      <Table stickyHeader size="small" sx={{ width: '100%', tableLayout: 'auto' }}>
        <TableHead>
          <TableRow>
            <TableCell
              sx={{
                fontWeight: 'bold',
                position: 'sticky',
                top: 0,
                bgcolor: '#e0e0e0',
                zIndex: 2,
                fontSize: '0.65rem',
                padding: '4px 6px',
              }}
            >
              Круг
            </TableCell>
            {selectedDrivers.map((driver, idx) => {
              const color = colorPalette[idx % colorPalette.length];
              return (
                <TableCell
                  key={driver}
                  sx={{
                    fontWeight: 'bold',
                    position: 'sticky',
                    top: 0,
                    bgcolor: '#e0e0e0',
                    color: '#000',
                    borderBottom: `2px solid ${color}`,
                    fontSize: '0.65rem',
                    padding: '4px 6px',
                    zIndex: 2,
                    textAlign: 'center',
                  }}
                >
                  {driver}
                </TableCell>
              );
            })}
          </TableRow>
        </TableHead>
        <TableBody>
          {/* Используем filteredChartData вместо tableData для учета "чистого темпа" */}
          {filteredChartData.map((row, rowIndex) => {
            // Номер круга берем из row.lap
            const lapNumber = row.lap;

            // Собираем все времена в этой строке
            const rowTimes: { driver: string; seconds: number; timeValue: string }[] = [];
            selectedDrivers.forEach((driver) => {
              const timeInSeconds = row[driver];
              if (timeInSeconds !== null && timeInSeconds !== undefined) {
                const timeValue = formatTime(timeInSeconds);
                rowTimes.push({ driver, seconds: timeInSeconds, timeValue });
              }
            });

            if (rowTimes.length === 0) return null;

            // Вычисляем среднее время в строке
            const avgSeconds = rowTimes.reduce((sum, t) => sum + t.seconds, 0) / rowTimes.length;

            // Находим лучшее и худшее время в строке для градиента
            const minSeconds = Math.min(...rowTimes.map(t => t.seconds));
            const maxSeconds = Math.max(...rowTimes.map(t => t.seconds));

            // Создаем Map для быстрого доступа к данным
            const timeMap = new Map(rowTimes.map(t => [t.driver, { seconds: t.seconds, timeValue: t.timeValue }]));

            return (
              <TableRow key={lapNumber} hover sx={{ '&:hover': { bgcolor: '#fafafa' } }}>
                <TableCell
                  sx={{
                    fontWeight: 500,
                    fontSize: '0.65rem',
                    padding: '2px 4px',
                    bgcolor: '#fafafa',
                    textAlign: 'center',
                  }}
                >
                  {lapNumber}
                </TableCell>
                {selectedDrivers.map((driver) => {
                  const driverData = timeMap.get(driver);
                  const timeValue = driverData?.timeValue;
                  const timeInSeconds = driverData?.seconds;

                  // Проверяем, является ли этот круг абсолютным лучшим в гонке
                  const isOverallBestLap = (() => {
                    if (!timeInSeconds) return false;
                    const overallBestTime = Math.min(...bestLapsData.map(b => b.time));
                    return Math.abs(timeInSeconds - overallBestTime) < 0.001;
                  })();

                  // Проверяем, является ли этот круг лучшим для этого гонщика
                  const driverBest = bestLapsData.find(b => b.driver === driver);
                  const isDriverBestLap = driverBest ? Math.abs(driverBest.time - (timeInSeconds || 0)) < 0.001 : false;

                  // Функция расчета цвета для ячейки в зависимости от режима
                  const getCellColor = () => {
  if (!timeValue || !timeInSeconds) return 'transparent';

  // Если это абсолютный лучший круг гонки - фиолетовый
  if (isOverallBestLap) {
    return `rgba(156, 39, 176, 0.4)`;
  }

  let normalized;

  if (colorMode === 'row') {
    // По строкам: сравниваем с другими гонщиками на этом круге
    if (minSeconds === maxSeconds) {
      normalized = 0.5;
    } else {
      normalized = (timeInSeconds - minSeconds) / (maxSeconds - minSeconds);
    }
  } else {
  // По столбцам: сравниваем с другими кругами этого гонщика
  let allDriverTimes = data[driver]
    ?.filter((t: number | null) => t !== null)
    ?.map((t: number) => t) || [];

  // Если включен "чистый темп", удаляем только слишком медленные выбросы
  if (removeOutliers && allDriverTimes.length >= 4) {
    const sorted = [...allDriverTimes].sort((a, b) => a - b);
    const q1 = sorted[Math.floor(sorted.length * 0.25)];
    const q3 = sorted[Math.floor(sorted.length * 0.75)];
    const iqr = q3 - q1;
    const upperBound = q3 + 1.5 * iqr;
    allDriverTimes = allDriverTimes.filter(t => t <= upperBound);
  }

  if (allDriverTimes.length === 0) return 'transparent';

  const driverMin = Math.min(...allDriverTimes);
  const driverMax = Math.max(...allDriverTimes);

  if (driverMin === driverMax) {
    normalized = 0.5;
  } else {
    normalized = (timeInSeconds - driverMin) / (driverMax - driverMin);
  }
}

  // Одинаковая цветовая схема для обоих режимов:
  // Зеленый (хорошо) -> Желтый (средне) -> Красный (плохо)
  let r, g, b;

  if (normalized <= 0.5) {
    // Зеленый -> Желтый (увеличиваем красный)
    const intensity = Math.floor(255 * (normalized * 2));
    r = intensity;
    g = 255;
    b = 0;
  } else {
    // Желтый -> Красный (уменьшаем зеленый)
    const intensity = Math.floor(255 * ((1 - normalized) * 2));
    r = 255;
    g = intensity;
    b = 0;
  }

  return `rgba(${r}, ${g}, ${b}, 0.3)`;
};

                  // Определяем близость к среднему (только для режима по строкам)
                  let isClosestToAvg = false;
                  if (colorMode === 'row') {
                    const distanceFromAvg = Math.abs((timeInSeconds || 0) - avgSeconds);
                    isClosestToAvg = timeInSeconds &&
                      distanceFromAvg === Math.min(...rowTimes.map(t => Math.abs(t.seconds - avgSeconds)));
                  }

                  return (
                    <TableCell
                      key={driver}
                      sx={{
                        fontSize: '0.65rem',
                        padding: '2px 4px',
                        fontFamily: 'monospace',
                        backgroundColor: getCellColor(),
                        color: isOverallBestLap ? '#9c27b0' : (isDriverBestLap ? '#8B00FF' : '#333'),
                        fontWeight: isOverallBestLap || isDriverBestLap ? 'bold' : 400,
                        textAlign: 'center',
                        borderLeft: isClosestToAvg ? `2px solid #ffc107` : 'none',
                      }}
                    >
                      {timeValue || '—'}
                    </TableCell>
                  );
                })}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  </Box>
) : paceSubMode === 'line' ? (
      // График темпа
      <>
        <ResponsiveContainer width="100%" height={600}>
          <ComposedChart data={filteredChartData} margin={{ top: 20, right: 40, left: 30, bottom: 40 }}>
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
            {selectedDrivers.map((driver, index) => (
              <Line
                key={driver}
                type="monotone"
                dataKey={driver}
                stroke={colorPalette[index % colorPalette.length]}
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 7, fill: colorPalette[index % colorPalette.length], stroke: 'white', strokeWidth: 2 }}
                connectNulls={false}
              />
            ))}
          </ComposedChart>
        </ResponsiveContainer>

        {/* Легенда */}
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
          {selectedDrivers.map((driver, index) => {
            const color = colorPalette[index % colorPalette.length];
            return (
              <Box
                key={driver}
                sx={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 1,
                  px: 1.5,
                  py: 0.5,
                  borderRadius: 1,
                  bgcolor: `${color}10`,
                  border: `1px solid ${color}30`,
                }}
              >
                <Box
                  sx={{
                    width: 12,
                    height: 12,
                    backgroundColor: color,
                    borderRadius: '2px',
                    flex: '0 0 auto',
                  }}
                />
                <Typography variant="caption" sx={{ fontWeight: 'medium', fontSize: '0.75rem' }}>
                  {driver}
                </Typography>
              </Box>
            );
          })}
        </Box>
      </>
    ) : (
      // Средний темп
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
                        Среднее время: {d.avgTimeFormatted}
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

        {/* Легенда для среднего темпа */}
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
      </>
    )}

    {/* Переключатель под графиком темпа */}
    <Box sx={{ mt: 2, position: 'relative', display: 'flex', justifyContent: 'center' }}>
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
        <Button
          size="small"
          variant={paceSubMode === 'table' ? 'contained' : 'text'}
          onClick={() => setPaceSubMode('table')}
        >
          Таблица
        </Button>
      </Box>

      <Box sx={{ position: 'absolute', right: 0, display: 'flex', gap: 2 }}>
  <FormControlLabel
    control={
      <Switch
        checked={colorMode === 'column'}
        onChange={(e) => setColorMode(e.target.checked ? 'column' : 'row')}
        color="primary"
        size="small"
      />
    }
    label={
      <Typography variant="body2" sx={{ fontSize: '0.7rem' }}>
        По гонщикам
      </Typography>
    }
  />
  <FormControlLabel
    control={
      <Switch
        checked={removeOutliers}
        onChange={(e) => setRemoveOutliers(e.target.checked)}
        color="primary"
        size="small"
      />
    }
    label={
      <Typography variant="body2" sx={{ fontSize: '0.7rem' }}>
        Чистый темп
      </Typography>
    }
  />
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