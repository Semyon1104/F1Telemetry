// src/components/race/HistoryChart.tsx
import React, { useState, useEffect, useRef } from 'react';
import {
  Box,
  Typography,
  Paper,
  CircularProgress,
  Button,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import Watermark from '../common/Watermark';
import html2canvas from 'html2canvas';
import { getDriverColor, getTextColor } from '../utils/driverColors';

const TYPOGRAPHY = {
  family: {
    primary: "'Formula1-Regular_web_0'",
    mono: "'Formula1-Bold_web_0', 'JetBrains Mono', monospace",
    accent: "'Formula1-Bold_web_0', 'Titillium Web', sans-serif"
  }
};

// Маппинг номера машины на код гонщика
const carNumberToDriverCode: { [key: string]: string } = {
  '1': 'NOR', '3': 'VER', '5': 'BOR', '6': 'HAD', '10': 'GAS',
  '11': 'PER', '12': 'ANT', '14': 'ALO', '16': 'LEC', '18': 'STR',
  '23': 'ALB', '27': 'HUL', '30': 'LAW', '31': 'OCO', '41': 'LIN',
  '43': 'COL', '44': 'HAM', '55': 'SAI', '63': 'RUS', '77': 'BOT',
  '81': 'PIA', '87': 'BEA',
};

const getDriverCodeByCarNumber = (carNumber: string): string => {
  return carNumberToDriverCode[carNumber] || carNumber;
};

interface HistoryChartProps {
  raceTitle?: string;
  year?: string;
  sessionType?: string;
  selectedDrivers?: string[];
}

const HistoryChart: React.FC<HistoryChartProps> = ({
  raceTitle,
  year,
  sessionType = 'race',
  selectedDrivers = []
}) => {
  const [lapChartData, setLapChartData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (raceTitle) {
      const loadData = async () => {
        setLoading(true);
        try {
          const raceKey = encodeURIComponent(raceTitle.split(' - ')[0]);
          const response = await fetch(
            `http://localhost:8000/api/lap-chart/${raceKey}?year=${year}&session=${sessionType}`
          );
          const data = await response.json();
          if (data.status === 'success') {
            setLapChartData(data.data);
          }
        } catch (err) {
          console.error('Ошибка загрузки lap chart:', err);
        } finally {
          setLoading(false);
        }
      };
      loadData();
    }
  }, [raceTitle, year, sessionType]);

  useEffect(() => {
    if (!canvasRef.current || lapChartData.length === 0) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const container = containerRef.current;
    if (!container) return;

    const width = 1500;
    const height = 750;

    canvas.width = width;
    canvas.height = height;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    ctx.clearRect(0, 0, width, height);

    // Находим строку GRID для определения начальных позиций
    const gridRow = lapChartData.find(row => row.Lap === 'GRID');
    const lapRows = lapChartData.filter(row => row.Lap !== 'GRID').sort((a, b) => a.Lap - b.Lap);
    const sortedData = gridRow ? [gridRow, ...lapRows] : lapRows;

    // Получаем все номера машин из данных
    const allCarNumbers = new Set<string>();
    for (const row of sortedData) {
      for (let i = 1; i <= 22; i++) {
        const car = row[i.toString()];
        if (car && car !== '') {
          allCarNumbers.add(car);
        }
      }
    }

    // Сортируем номера машин
    const carNumbers = Array.from(allCarNumbers).sort((a, b) => parseInt(a) - parseInt(b));

    // Создаем карту: номер машины -> позиция на старте (из GRID)
    const gridPositionMap: { [car: string]: number } = {};
    if (gridRow) {
      for (let pos = 1; pos <= 22; pos++) {
        const car = gridRow[pos.toString()];
        if (car && car !== '') {
          gridPositionMap[car] = pos;
        }
      }
    }

    // Сортируем гонщиков по их стартовой позиции (для оси Y)
    const sortedCarsByGrid = [...carNumbers].sort((a, b) => {
      const posA = gridPositionMap[a] || 999;
      const posB = gridPositionMap[b] || 999;
      return posA - posB;
    });

    const numCars = sortedCarsByGrid.length;

    // Для каждого номера машины строим массив позиций по кругам
    const carPositions: { [car: string]: (number | null)[] } = {};
    for (const car of sortedCarsByGrid) {
      carPositions[car] = [];
    }

    for (const row of sortedData) {
      // Создаем карту "номер машины -> позиция" для текущего круга
      const positionMap: { [car: string]: number } = {};
      for (let pos = 1; pos <= 22; pos++) {
        const car = row[pos.toString()];
        if (car && car !== '') {
          positionMap[car] = pos;
        }
      }

      // Заполняем позиции для каждого номера
      for (const car of sortedCarsByGrid) {
        if (positionMap[car]) {
          carPositions[car].push(positionMap[car]);
        } else {
          carPositions[car].push(null);
        }
      }
    }

    const laps = sortedData.map(row => row.Lap === 'GRID' ? 'GRID' : row.Lap);
    const numLaps = laps.length;

    // Настройки отступов
    const margin = { top: 35, right: 10, bottom: 50, left: 100 };
    const plotWidth = width - margin.left - margin.right;
    const plotHeight = height - margin.top - margin.bottom;

    // Функция для X координаты (индекс круга)
    const getX = (lapIndex: number) => {
  const firstIntervalRatio = 1.5; // Первый интервал в 1.5 раза длиннее
  const lastIndex = numLaps - 1;

  if (numLaps <= 1) return margin.left;

  if (lapIndex === 0) return margin.left;

  // Вычисляем общую длину с учетом увеличенного первого интервала
  const totalLength = (firstIntervalRatio + (lastIndex - 1));
  let position = 0;

  if (lapIndex === 1) {
    position = firstIntervalRatio / totalLength;
  } else {
    position = (firstIntervalRatio + (lapIndex - 1)) / totalLength;
  }

  return margin.left + position * plotWidth;
};

const getLabelX = (lapIndex: number) => {
  return getX(lapIndex);
};

    // Функция для Y координаты (позиция на старте от 1 до numCars)
    const getY = (gridPosition: number) => {
      const positionIndex = gridPosition - 1;
      return margin.top + (positionIndex / (numCars - 1)) * plotHeight;
    };

    ctx.save();

    // Подписи гонщиков на оси Y (кодом гонщика, а не номером)
    for (let idx = 0; idx < sortedCarsByGrid.length; idx++) {
      const car = sortedCarsByGrid[idx];
      const gridPos = gridPositionMap[car] || (idx + 1);
      const y = getY(gridPos);

      const driverCode = getDriverCodeByCarNumber(car);
      const color = getDriverColor(driverCode, year || '2026');

      // Рисуем номер позиции
  ctx.fillStyle = '#333';
  ctx.font = `bold 12px ${TYPOGRAPHY.family.mono}`;
  ctx.fillText(`${gridPos}`, margin.left - 65, y + 5);

      ctx.fillStyle = color;
      ctx.font = `bold 14px ${TYPOGRAPHY.family.mono}`;
      ctx.fillText(driverCode, margin.left - 42, y + 5);
    }

    // Подписи осей
    ctx.fillStyle = '#333';
    ctx.font = `bold 12px ${TYPOGRAPHY.family.mono}`;
    ctx.fillText('LAP NUMBER', width / 2 - 30, height);

    ctx.save();
    ctx.translate(18, height / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('POSITION', -25, 0);
    ctx.restore();

    // Рисуем линии для каждого гонщика
    // Сначала РИСУЕМ ВСЕ ЛИНИИ (без текста)
// Сначала РИСУЕМ ВСЕ ЛИНИИ (объединяя горизонтальные участки)
for (const car of sortedCarsByGrid) {
  const positions = carPositions[car];
  const color = getDriverColor(getDriverCodeByCarNumber(car), year || '2026');
  const startGridPos = gridPositionMap[car];

  const points: { x: number; y: number }[] = [];

  if (startGridPos) {
    points.push({ x: getX(0), y: getY(startGridPos) });
  }

  for (let i = 0; i < positions.length; i++) {
    const pos = positions[i];
    if (pos !== null && pos !== undefined && pos !== 99) {
      points.push({ x: getX(i), y: getY(pos) });
    }
  }

  if (points.length < 2) continue;

  // Рисуем линии, объединяя горизонтальные участки
  let i = 0;
  while (i < points.length - 1) {
    const p1 = points[i];
    const p2 = points[i + 1];

    const deltaY = Math.abs(p2.y - p1.y);
    const angle = Math.atan2(deltaY, Math.abs(p2.x - p1.x));
    const isHorizontal = angle < 0.26;

    if (isHorizontal) {
      // Начинаем горизонтальный участок
      let startX = p1.x;
      let startY = p1.y;
      let endX = p2.x;
      let endY = p2.y;
      let j = i + 1;

      // Объединяем все последовательные горизонтальные отрезки
      while (j < points.length - 1) {
        const nextP1 = points[j];
        const nextP2 = points[j + 1];
        const nextDeltaY = Math.abs(nextP2.y - nextP1.y);
        const nextAngle = Math.atan2(nextDeltaY, Math.abs(nextP2.x - nextP1.x));
        const nextIsHorizontal = nextAngle < 0.26;

        if (nextIsHorizontal && Math.abs(nextP1.y - endY) < 1) {
          endX = nextP2.x;
          j++;
        } else {
          break;
        }
      }

      // Рисуем одну непрерывную толстую линию
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.strokeStyle = color;
      ctx.lineWidth = 25;
      ctx.shadowColor = 'rgba(0, 1, 0, 1)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 2;
      ctx.stroke();
      ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;

      i = j;
    } else {
      // Вертикальный или наклонный отрезок - рисуем тонкой линией
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.0;
      ctx.stroke();
      i++;
    }
  }
}

// ПОТОМ РИСУЕМ ТЕКСТ ПОВЕРХ ЛИНИЙ (как было)
for (const car of sortedCarsByGrid) {
  const positions = carPositions[car];
  const driverCode = getDriverCodeByCarNumber(car);
  const color = getDriverColor(driverCode, year || '2026');
  const startGridPos = gridPositionMap[car];

  const points: { x: number; y: number }[] = [];

  if (startGridPos) {
    points.push({ x: getX(0), y: getY(startGridPos) });
  }

  for (let i = 0; i < positions.length; i++) {
    const pos = positions[i];
    if (pos !== null && pos !== undefined && pos !== 99) {
      points.push({ x: getX(i), y: getY(pos) });
    }
  }

  if (points.length < 2) continue;

  let segmentCounter = 0;
  const textInterval = 4;

  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i];
    const p2 = points[i + 1];

    const deltaY = Math.abs(p2.y - p1.y);
    const angle = Math.atan2(deltaY, Math.abs(p2.x - p1.x));
    const isHorizontal = angle < 0.26;

    if (isHorizontal && i > 0 && segmentCounter % textInterval === 0) {
      ctx.save();
      ctx.fillStyle = getTextColor(color);
      ctx.font = `bold 11px ${TYPOGRAPHY.family.primary}`;
      ctx.shadowBlur = 0;
      const textX = (p1.x + p2.x) / 2;
      const textY = p1.y + 7;
      ctx.fillText(driverCode, textX - 14, textY);
      ctx.restore();
    }

    if (isHorizontal) {
      segmentCounter++;
    }
  }
}

    // Горизонтальная ось с подписями кругов (без буквы L)
    ctx.fillStyle = '#333';
ctx.font = `10px ${TYPOGRAPHY.family.mono}`;
for (let i = 0; i < numLaps; i++) {
  const x = getLabelX(i);
  const lapLabel = laps[i] === 'GRID' ? 'GRID' : `${laps[i]}`;
  // Показываем GRID, каждый 5-й круг и последний
  if (i === 0 || i === numLaps - 1 || (laps[i] !== 'GRID' && laps[i] % 1 === 0)) {
    ctx.fillText(lapLabel, x - 8, margin.top + plotHeight + 28);
  }
}

    ctx.restore();

  }, [lapChartData, year]);

  const onExport = async () => {
  if (!containerRef.current) return;

  try {
    // Используем браузерный API для скриншота (работает в Chrome/Edge)
    const stream = await navigator.mediaDevices.getDisplayMedia({
      preferCurrentTab: true
    });
    const track = stream.getVideoTracks()[0];
    const imageCapture = new ImageCapture(track);
    const bitmap = await imageCapture.grabFrame();

    track.stop();
    stream.getTracks().forEach(track => track.stop());

    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d');
    ctx?.drawImage(bitmap, 0, 0);

    const link = document.createElement('a');
    const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
    link.download = `history_chart_${timestamp}.png`;
    link.href = canvas.toDataURL();
    link.click();
  } catch (err) {
    console.error('Ошибка:', err);
    alert('Нажмите разрешить, чтобы сделать скриншот');
  }
};

  if (loading) {
    return (
      <Paper sx={{ p: 3, textAlign: 'center' }}>
        <CircularProgress />
      </Paper>
    );
  }

  if (!lapChartData || lapChartData.length === 0) {
    return (
      <Paper sx={{ p: 3, textAlign: 'center' }}>
        Нет данных lap chart
      </Paper>
    );
  }

  return (
    <Box>
      <Paper
        ref={containerRef}
        elevation={0}
        sx={{
          bgcolor: '#cfcfcf',
          borderRadius: 2,
          p: 0,
          position: 'relative',
          fontFamily: TYPOGRAPHY.family.primary
        }}
      >
        <canvas
          ref={canvasRef}
          style={{
            width: '100%',
            height: 'auto',
            backgroundColor: '#cfcfcf',
            borderRadius: 1,
          }}
        />

        <Box sx={{ mt: 0, pt: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography sx={{ color: '#aaa', fontSize: '0.45rem', fontFamily: TYPOGRAPHY.family.primary }}>
            F1Party Dashboard
          </Typography>
        </Box>
      </Paper>
    </Box>
  );
};

export default HistoryChart;