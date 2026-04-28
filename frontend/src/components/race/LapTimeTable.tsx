import React from 'react';
import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
} from '@mui/material';

interface LapTimeTableProps {
  data: any[];
  selectedDrivers: string[];
  colorPalette: string[];
  formatTime: (seconds: number) => string;
  colorMode?: 'row' | 'column';
  removeOutliers?: boolean;
  bestLapsData?: { driver: string; lap: number; time: number; timeFormatted: string; color: string }[];
  originalData?: any;
}

const LapTimeTable: React.FC<LapTimeTableProps> = ({
  data,
  selectedDrivers,
  colorPalette,
  formatTime,
  colorMode = 'row',
  removeOutliers = false,
  bestLapsData = [],
  originalData = null
}) => {
  // Функция для удаления выбросов (IQR метод) - только для цветов
  const removeOutliersFromTimes = (times: number[]): number[] => {
    if (!removeOutliers || times.length < 4) return times;
    const sorted = [...times].sort((a, b) => a - b);
    const q1 = sorted[Math.floor(sorted.length * 0.25)];
    const q3 = sorted[Math.floor(sorted.length * 0.75)];
    const iqr = q3 - q1;
    const upperBound = q3 + 1.5 * iqr;
    return times.filter(t => t <= upperBound);
  };

  // Получаем все времена гонщика в секундах
  const getDriverTimes = (driver: string): number[] => {
    if (!originalData || !originalData[driver]) return [];
    return originalData[driver].filter((t: number | null) => t !== null) as number[];
  };

  // Расчет цвета ячейки
  const getCellColor = (driver: string, timeValue: string, lapNumber: number, rowTimes: { driver: string; seconds: number }[]) => {
    if (!timeValue) return 'transparent';

    // Преобразуем время в секунды
    const parts = timeValue.split(':');
    const timeInSeconds = parseInt(parts[0]) * 60 + parseFloat(parts[1]);

    // Абсолютный лучший круг гонки
    const overallBestTime = Math.min(...bestLapsData.map(b => b.time));
    const isOverallBestLap = Math.abs(timeInSeconds - overallBestTime) < 0.001;
    if (isOverallBestLap) {
      return `rgba(156, 39, 176, 0.4)`;
    }

    let normalized;

    if (colorMode === 'row') {
      // По строкам: сравниваем с другими гонщиками на этом круге
      const minSeconds = Math.min(...rowTimes.map(t => t.seconds));
      const maxSeconds = Math.max(...rowTimes.map(t => t.seconds));
      if (minSeconds === maxSeconds) {
        normalized = 0.5;
      } else {
        normalized = (timeInSeconds - minSeconds) / (maxSeconds - minSeconds);
      }
    } else {
      // По столбцам: сравниваем с другими кругами этого гонщика
      let allDriverTimes = getDriverTimes(driver);
      if (removeOutliers && allDriverTimes.length >= 4) {
        allDriverTimes = removeOutliersFromTimes(allDriverTimes);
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

    // Зеленый (хорошо) -> Желтый (средне) -> Красный (плохо)
    let r, g, b;
    if (normalized <= 0.5) {
      const intensity = Math.floor(255 * (normalized * 2));
      r = intensity;
      g = 255;
      b = 0;
    } else {
      const intensity = Math.floor(255 * ((1 - normalized) * 2));
      r = 255;
      g = intensity;
      b = 0;
    }
    return `rgba(${r}, ${g}, ${b}, 0.3)`;
  };

  // Проверка, является ли круг лучшим для гонщика
  const isDriverBestLap = (driver: string, lapNumber: number, timeValue: string): boolean => {
    const best = bestLapsData.find(b => b.driver === driver);
    if (!best || !timeValue) return false;
    const parts = timeValue.split(':');
    const timeInSeconds = parseInt(parts[0]) * 60 + parseFloat(parts[1]);
    return Math.abs(best.time - timeInSeconds) < 0.001;
  };

  // Проверка, является ли круг ближайшим к среднему в строке
  const isClosestToAvg = (timeInSeconds: number, avgSeconds: number, rowTimes: { driver: string; seconds: number }[]): boolean => {
    if (!timeInSeconds) return false;
    const distanceFromAvg = Math.abs(timeInSeconds - avgSeconds);
    return distanceFromAvg === Math.min(...rowTimes.map(t => Math.abs(t.seconds - avgSeconds)));
  };

  return (
    <Box sx={{ width: '100%', overflow: 'auto', mx: -2, px: 2 }}>
      <TableContainer
        component={Paper}
        sx={{
          width: '100%',
          minWidth: '100%',
          maxHeight: 1300,
          overflow: 'auto',
          '& .MuiTableCell-root': {
            fontSize: '0.65rem',
            padding: '2px 4px',
            lineHeight: 1.2,
          }
        }}
      >
        <Table stickyHeader size="small" sx={{ width: '100%', tableLayout: 'auto' }}>
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 'bold', position: 'sticky', top: 0, bgcolor: '#e0e0e0', zIndex: 2, fontSize: '0.65rem', padding: '4px 6px' }}>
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
            {data.map((row) => {
              // Собираем времена в этой строке для расчета цветов
              const rowTimes: { driver: string; seconds: number }[] = [];
              selectedDrivers.forEach((driver) => {
                const timeValue = row[driver];
                if (timeValue) {
                  const parts = timeValue.split(':');
                  const seconds = parseInt(parts[0]) * 60 + parseFloat(parts[1]);
                  rowTimes.push({ driver, seconds });
                }
              });
              const avgSeconds = rowTimes.length > 0
                ? rowTimes.reduce((sum, t) => sum + t.seconds, 0) / rowTimes.length
                : 0;

              return (
                <TableRow key={row.lap} hover sx={{ '&:hover': { bgcolor: '#fafafa' } }}>
                  <TableCell sx={{ fontWeight: 500, fontSize: '0.65rem', padding: '2px 4px', bgcolor: '#fafafa', textAlign: 'center' }}>
                    {row.lap}
                  </TableCell>
                  {selectedDrivers.map((driver, idx) => {
                    const timeValue = row[driver];
                    const color = colorPalette[idx % colorPalette.length];

                    if (!timeValue) {
                      return (
                        <TableCell
                          key={driver}
                          sx={{
                            fontSize: '0.65rem',
                            padding: '2px 4px',
                            fontFamily: 'monospace',
                            textAlign: 'center',
                            color: '#999',
                          }}
                        >
                          —
                        </TableCell>
                      );
                    }

                    const parts = timeValue.split(':');
                    const timeInSeconds = parseInt(parts[0]) * 60 + parseFloat(parts[1]);
                    const isDriverBest = isDriverBestLap(driver, row.lap, timeValue);
                    const isClosest = colorMode === 'row' && isClosestToAvg(timeInSeconds, avgSeconds, rowTimes);

                    return (
                      <TableCell
                        key={driver}
                        sx={{
                          fontSize: '0.65rem',
                          padding: '2px 4px',
                          fontFamily: 'monospace',
                          backgroundColor: getCellColor(driver, timeValue, row.lap, rowTimes),
                          color: isDriverBest ? '#8B00FF' : '#333',
                          fontWeight: isDriverBest ? 'bold' : 400,
                          textAlign: 'center',
                          borderLeft: isClosest ? `2px solid #ffc107` : 'none',
                        }}
                      >
                        {timeValue}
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
  );
};

export default LapTimeTable;