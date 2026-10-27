// src/components/qualifying/StartingGrid.tsx
import React, { useRef } from 'react';
import { Box, Typography, Paper, Button } from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import Watermark from '../common/Watermark';
import { getDriverColor, getTextColor } from '../utils/driverColors';
import { getDriverEmblem, getDriverCar } from '../../utils/driverAssets';
import domtoimage from 'dom-to-image';
import type { DataRow } from '../../types/data';
import { readInteger, readText } from '../../utils/dataRow';

const TYPOGRAPHY = {
  family: {
    primary: "'Formula1-Bold_web_0'",
    mono: "'Formula1-Bold_web_0', 'JetBrains Mono', monospace",
    accent: "'Formula1-Bold_web_0', 'Titillium Web', sans-serif"
  },
  size: {
    header: '0.8rem',
    driver: '0.85rem',
    number: '1.1rem',
    time: '0.75rem'
  },
  weight: {
    header: 700,
    driver: 700,
    number: 800,
    time: 600
  }
};

// КОНСТАНТЫ ДЛЯ СВЕЧЕНИЯ ПЕРВОЙ ПОЗИЦИИ
const POSITION_1_GLOW = {
  enabled: false,           // Включить/выключить свечение
  color: '#ad00c2',        // Цвет свечения (золотой)
  intensity: '0 0 20px',   // Интенсивность свечения
  spread: '0 0 30px'       // Разброс свечения при наведении
};

interface StartingGridProps {
  data: DataRow[];
  title: string;
  year?: string;
  circuitName?: string;
  date?: string;
}

const getDriverCode = (driverName: string): string => {
  if (!driverName) return 'UNK';
  const nameParts = driverName.split(' ');
  const lastName = nameParts[nameParts.length - 1];
  return lastName.slice(0, 3).toUpperCase();
};

const getDriverLastName = (driverName: string): string => {
  if (!driverName) return '';
  const nameParts = driverName.split(' ');
  return nameParts[nameParts.length - 1];
};

const getPositionColor = (bgColor: string): string => {
  return getTextColor(bgColor);
};

// КОНСТАНТЫ ДЛЯ РАЗМЕРОВ
const EMBLEM_WIDTH_REM = 4.5;

const StartingGrid: React.FC<StartingGridProps> = ({
  data,
  title,
  year
}) => {
  const gridRef = useRef<HTMLDivElement>(null);

  const sortedDrivers = [...data].sort((a, b) => readInteger(a, 'Pos') - readInteger(b, 'Pos'));

  const leftSide = sortedDrivers.filter((_, idx) => idx % 2 === 0);
  const rightSide = sortedDrivers.filter((_, idx) => idx % 2 === 1);

  const ROW_HEIGHT = 50;
  const CARD_MARGIN = '12px';
  const NAME_FONT_SIZE = '1.4rem';

  // Функция для форматирования заголовка
  const getFormattedTitle = () => {
    // Удаляем " - Квалификация" или " - Спринт-квалификация" из конца строки
    const cleanTitle = title.replace(/ - (Квалификация|Спринт-квалификация)$/, '');

    // Определяем тип сессии по наличию слов в исходном title
    const isSprintQualifying = title.includes('Спринт-квалификация');
    const isQualifying = title.includes('Квалификация');

    // Добавляем соответствующий суффикс
    if (isSprintQualifying) {
      return `${cleanTitle} SPRINT QUALIFYING`;
    } else if (isQualifying) {
      return `${cleanTitle} QUALIFICATION`;
    }

    // Если ничего не найдено, возвращаем как есть + STARTING GRID
    return `${cleanTitle} STARTING GRID`;
  };

  const onExport = async () => {
  if (!gridRef.current) return;

  try {
    const btn = document.querySelector('#export-starting-grid-btn');
    if (btn) {
      (btn as HTMLButtonElement).disabled = true;
      (btn as HTMLButtonElement).textContent = 'ЭКСПОРТ...';
    }

    const images = gridRef.current.querySelectorAll('img');
    await Promise.all(
      Array.from(images).map((img) => {
        if (img.complete) return Promise.resolve();
        return new Promise((resolve) => {
          img.onload = resolve;
          img.onerror = resolve;
        });
      })
    );

    await new Promise(resolve => setTimeout(resolve, 100));

    const node = gridRef.current;
    const width = node.offsetWidth;
    const height = node.offsetHeight;
    const scale = 3;
    const dataUrl = await domtoimage.toPng(node, {
      quality: 1,
      width: width * scale,
      height: height * scale,
      style: {
        'box-shadow': 'none',
        transform: `scale(${scale})`,
        'transform-origin': 'top left',
        width: `${width}px`,
        height: `${height}px`,
      },
    });

    const link = document.createElement('a');
    const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
    const fileName = `starting_grid_${title.replace(/[^a-zA-Z0-9]/g, '_')}_${timestamp}.png`;
    link.download = fileName;
    link.href = dataUrl;
    link.click();

  } catch (error) {
    console.error('Ошибка при экспорте:', error);
  } finally {
    const btn = document.querySelector('#export-starting-grid-btn');
    if (btn) {
      (btn as HTMLButtonElement).disabled = false;
      (btn as HTMLButtonElement).textContent = 'СОХРАНИТЬ КАК PNG';
    }
  }
};

  // Функция для получения стиля свечения карточки
  const getCardGlow = (position: number) => {
    if (position === 1 && POSITION_1_GLOW.enabled) {
      return {
        boxShadow: `${POSITION_1_GLOW.intensity} ${POSITION_1_GLOW.color}`,
        transition: 'box-shadow 0.3s ease',
        '&:hover': {
          boxShadow: `${POSITION_1_GLOW.spread} ${POSITION_1_GLOW.color}`
        }
      };
    }
    return {
      boxShadow: '0 2px 6px rgba(0,0,0,0.3)'
    };
  };

  return (
    <Box>
      <Box sx={{ mb: 2.5, display: 'flex', justifyContent: 'flex-end' }}>
        <Button
          id="export-starting-grid-btn"
          variant="outlined"
          startIcon={<DownloadIcon />}
          onClick={onExport}
          sx={{
            textTransform: 'none',
            fontSize: '0.7rem',
            fontWeight: 600,
            letterSpacing: '0.5px',
            px: 2.5,
            py: 0.8,
            borderRadius: 2,
            border: '1px solid #d0d0d0',
            color: '#333',
            backgroundColor: '#fff',
            fontFamily: TYPOGRAPHY.family.primary,
            '&:hover': {
              backgroundColor: '#f5f5f5',
              border: '1px solid #bdbdbd'
            }
          }}
        >
          СОХРАНИТЬ КАК PNG
        </Button>
      </Box>

      <Paper
        ref={gridRef}
        elevation={0}
        sx={{
          bgcolor: '#6797ad',
          borderRadius: 3,
          p: 3,
          position: 'relative',
          fontFamily: TYPOGRAPHY.family.primary,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          overflow: 'visible'
        }}
      >
        <Watermark opacity={0.08} />

        <Box sx={{ mb: 3, textAlign: 'center' }}>
          <Typography
            sx={{
              color: '#fff',
              fontSize: '2rem',
              fontWeight: 800,
              letterSpacing: '-0.02em',
              fontFamily: TYPOGRAPHY.family.accent
            }}
          >
            {getFormattedTitle()}
          </Typography>
        </Box>

        <Box sx={{
          display: 'flex',
          justifyContent: 'center',
          gap: 4,
          width: 'auto',
          mx: 'auto',
          overflow: 'visible'
        }}>
          {/* Левая колонка */}
          <Box sx={{ flex: 1, minWidth: 350, maxWidth: 540 }}>
            {leftSide.map((driver, idx) => {
              const driverCode = getDriverCode(readText(driver, 'Driver'));
              const bgColor = getDriverColor(driverCode, year);
              const textColor = getTextColor(bgColor);
              const positionColor = getPositionColor(bgColor);
              const position = readInteger(driver, 'Pos');

              return (
                <Box
                  key={idx}
                  data-position={position === 1 ? "1" : undefined}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.5,
                    p: 1,
                    mb: CARD_MARGIN,
                    borderRadius: 1.5,
                    backgroundColor: bgColor,
                    ...getCardGlow(position),
                    height: ROW_HEIGHT,
                    width: '100%',
                    position: 'relative',
                    overflow: 'hidden'
                  }}
                >
                  <Box
                    component="img"
                    src={getDriverEmblem(driverCode)}
                    crossOrigin="anonymous"
                    sx={{
                      position: 'absolute',
                      left: 80,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      width: `${EMBLEM_WIDTH_REM}rem`,
                      height: 'auto',
                      objectFit: 'contain',
                      opacity: 1
                    }}
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = 'none';
                    }}
                  />{/* Затемнение */}
        <Box sx={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: '30%',
          height: '100%',
          background: 'linear-gradient(90deg, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0.2) 50%, rgba(0,0,0,0) 100%)',
          zIndex: 1
        }} />



                  <Typography
                    sx={{
                      width: 130,
                      fontSize: '1.6rem',
                      fontWeight: 800,
                      color: positionColor,
                      fontFamily: TYPOGRAPHY.family.mono,
                      textAlign: 'left',
                      position: 'relative',
                      zIndex: 2,
                      textShadow: '1px 1px 2px rgba(0,0,0,0.3)',
                      pl: 3
                    }}
                  >
                    {position}
                  </Typography>

                  <Typography
                    sx={{
                      flex: 1,
                      fontSize: NAME_FONT_SIZE,
                      fontWeight: 600,
                      color: textColor,
                      fontFamily: TYPOGRAPHY.family.primary,
                      textTransform: 'uppercase',
                      textAlign: 'left',
                      position: 'relative',
                      zIndex: 2,
                      textShadow: '1px 1px 2px rgba(0,0,0,0.3)'
                    }}
                  >
                    {getDriverLastName(readText(driver, 'Driver'))}
                  </Typography>

                  <Box
                    component="img"
                    src={getDriverCar(driverCode)}
                    crossOrigin="anonymous"
                    sx={{
                      height: 50,
                      width: 'auto',
                      objectFit: 'contain',
                      position: 'relative',
                      zIndex: 2,
                      mr: 1
                    }}
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = 'none';
                    }}
                  />
                </Box>
              );
            })}
          </Box>

          {/* Правая колонка - сдвиг вниз */}
          <Box sx={{ flex: 1, minWidth: 350, maxWidth: 540, mt: `${ROW_HEIGHT / 2}px` }}>
            {rightSide.map((driver, idx) => {
              const driverCode = getDriverCode(readText(driver, 'Driver'));
              const bgColor = getDriverColor(driverCode, year);
              const textColor = getTextColor(bgColor);
              const positionColor = getPositionColor(bgColor);
              const position = readInteger(driver, 'Pos');

              return (
                <Box
                  key={idx}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.5,
                    p: 1,
                    mb: CARD_MARGIN,
                    borderRadius: 1.5,
                    backgroundColor: bgColor,
                    ...getCardGlow(position),
                    height: ROW_HEIGHT,
                    width: '100%',
                    position: 'relative',
                    overflow: 'hidden'
                  }}
                >
                  <Box
                    component="img"
                    src={getDriverEmblem(driverCode)}
                    crossOrigin="anonymous"
                    sx={{
                      position: 'absolute',
                      left: 80,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      width: `${EMBLEM_WIDTH_REM}rem`,
                      height: 'auto',
                      objectFit: 'contain',
                      opacity: 1
                    }}
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = 'none';
                    }}
                  />

                  <Box sx={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: '30%',
          height: '100%',
          background: 'linear-gradient(90deg, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0.2) 50%, rgba(0,0,0,0) 100%)',
          zIndex: 1
        }} />

                  <Typography
                    sx={{
                      width: 130,
                      fontSize: '1.6rem',
                      fontWeight: 800,
                      color: positionColor,
                      fontFamily: TYPOGRAPHY.family.mono,
                      textAlign: 'left',
                      position: 'relative',
                      zIndex: 2,
                      textShadow: '1px 1px 2px rgba(0,0,0,0.3)',
                      pl: 3
                    }}
                  >
                    {position}
                  </Typography>

                  <Typography
                    sx={{
                      flex: 1,
                      fontSize: NAME_FONT_SIZE,
                      fontWeight: 600,
                      color: textColor,
                      fontFamily: TYPOGRAPHY.family.primary,
                      textTransform: 'uppercase',
                      textAlign: 'left',
                      position: 'relative',
                      zIndex: 2,
                      textShadow: '1px 1px 2px rgba(0,0,0,0.3)'
                    }}
                  >
                    {getDriverLastName(readText(driver, 'Driver'))}
                  </Typography>

                  <Box
                    component="img"
                    src={getDriverCar(driverCode)}
                    crossOrigin="anonymous"
                    sx={{
                      height: 50,
                      width: 'auto',
                      objectFit: 'contain',
                      position: 'relative',
                      zIndex: 2,
                      mr: 1
                    }}
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = 'none';
                    }}
                  />
                </Box>
              );
            })}
          </Box>
        </Box>
      </Paper>
    </Box>
  );
};

export default StartingGrid;