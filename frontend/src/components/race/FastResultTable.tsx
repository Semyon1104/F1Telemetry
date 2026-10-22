// src/components/race/FastResultTable.tsx
import React, { useRef, useState } from 'react';
import { Box, Typography, Paper, Button, CircularProgress, IconButton } from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import DownloadIcon from '@mui/icons-material/Download';
import { getDriverColor, getTextColor } from '../utils/driverColors';
import { getDriverPhoto } from '../../utils/driverAssets';
import html2canvas from 'html2canvas';
import PhotoUploader from './PhotoUploader';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';

// Стили шрифтов как в QualifyingDashboard
const TYPOGRAPHY = {
  family: {
    primary: "'Formula1-Regular_web_0'",
    mono: "'Formula1-Bold_web_0', 'JetBrains Mono', monospace",
    accent: "'Formula1-Bold_web_0', 'Titillium Web', sans-serif"
  },
  size: {
    header: '0.8rem',
    driver: '0.7rem',
    number: '1.1rem',
    time: '0.75rem',
    gap: '0.7rem',
    chip: '0.6rem'
  },
  weight: {
    header: 700,
    driver: 600,
    number: 800,
    time: 600,
    gap: 600,
    chip: 600
  },
  letterSpacing: {
    header: '0.5px',
    driver: '-0.01em',
    number: '0rem',
    time: 'normal',
    gap: 'normal'
  }
};

const PHOTO_OBJECT_POSITION = '60%';

// Маппинг кодов гонщиков на номера машин
const driverNumberMap: { [key: string]: string } = {
  'ANT': '12',
  'NOR': '1',
  'PIA': '81',
  'RUS': '63',
  'VER': '3',
  'LEC': '16',
  'HAM': '44',
  'COL': '43',
  'SAI': '55',
  'ALB': '23',
  'BEA': '87',
  'BOR': '5',
  'OCO': '31',
  'LIN': '41',
  'ALO': '14',
  'PER': '11',
  'STR': '18',
  'BOT': '77',
  'GAS': '10',
  'HAD': '6',
  'LAW': '30',
  'HUL': '27',
};

const getDriverNumber = (driverCode: string): string => {
  return driverNumberMap[driverCode] || '??';
};

interface FastResultTableProps {
  data: any[] | null;
  sessionType?: string;
  round?: string;
  title?: string;
  season?: string;
  onRefresh?: () => void;
  loading?: boolean;
}

const getDriverCode = (driverName: string): string => {
  if (!driverName || driverName === 'null' || driverName === 'undefined') {
    return 'UNK';
  }
  const cleanName = driverName.replace('*', '').trim();
  const nameParts = cleanName.split(' ');
  if (nameParts.length === 0) {
    return 'UNK';
  }
  const lastName = nameParts[nameParts.length - 1];
  return lastName.slice(0, 3).toUpperCase();
};

// Функция для получения размеров вертикальных плашек (TOP 10)
const getVerticalCardSize = (position: number) => {
  if (position === 1) {
    return { height: 700, width: 200 };
  } else if (position === 2) {
    return { height: 700, width: 180 };
  } else if (position === 3) {
    return { height: 700, width: 160 };
  } else if (position >= 4 && position <= 10) {
    return { height: 700, width: 70 };
  } else {
    return { height: 700, width: 70 };
  }
};

// Функция для получения размеров горизонтальных плашек (11+ место)
const getHorizontalCardSize = () => {
  return { height: 80, width: 120 };
};

// Функция для получения размера шрифта номера для вертикальных плашек
const getNumberFontSizeVertical = (position: number) => {
  if (position === 1) return '3rem';
  if (position === 2) return '2.5rem';
  if (position === 3) return '2rem';
  if (position >= 4 && position <= 10) return '1.2rem';
  return '0.9rem';
};

// Функция для получения размера шрифта номера для горизонтальных плашек
const getNumberFontSizeHorizontal = () => {
  return '1.1rem';
};

// Функция для получения размера шрифта позиции для вертикальных плашек
const getPositionFontSizeVertical = (position: number) => {
  if (position === 1) return '2rem';
  if (position === 2) return '1.6rem';
  if (position === 3) return '1.4rem';
  if (position >= 4 && position <= 10) return '1rem';
  return '0.8rem';
};

// Функция для получения размера шрифта позиции для горизонтальных плашек
const getPositionFontSizeHorizontal = () => {
  return '0.8rem';
};

const FastResultTable: React.FC<FastResultTableProps> = ({
  data,
  sessionType,
  round,
  season,
  title,
  onRefresh,
  loading
}) => {
  const tableRef = useRef<HTMLDivElement>(null);
  const [uploaderOpen, setUploaderOpen] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [driverCodeInput, setDriverCodeInput] = useState('');

  const handleUploadClick = () => {
    setDriverCodeInput('');
    setUploaderOpen(true);
  };

  const handleUploadComplete = () => {
    setUploaderOpen(false);
    setRefreshTrigger(prev => prev + 1);
  };

  if (loading) {
    return (
      <Paper sx={{ p: 3, textAlign: 'center' }}>
        <CircularProgress />
        <Typography sx={{ mt: 2 }}>Распознавание скриншота...</Typography>
      </Paper>
    );
  }

  if (!data || data.length === 0) {
    return (
      <Paper sx={{ p: 3, textAlign: 'center' }}>
        <Typography gutterBottom>Нет данных быстрого результата</Typography>
        {onRefresh && (
          <Button
            variant="contained"
            onClick={onRefresh}
            startIcon={<RefreshIcon />}
            sx={{ mt: 2 }}
          >
            Распознать скриншот
          </Button>
        )}
      </Paper>
    );
  }

  // Преобразуем данные в список гонщиков
  let driversList: string[] = [];

  if (data.length === 1 && data[0]) {
    const values = Object.values(data[0]);
    if (values.length > 0) {
      const firstValue = values[0] as string;
      if (firstValue && firstValue.includes(' ')) {
        driversList = firstValue.split(/\s+/);
      } else {
        driversList = values.filter(v => v && typeof v === 'string') as string[];
      }
    }
  } else if (data.length > 0 && data[0].Pos && data[0].Driver) {
    driversList = data.map(row => row.Driver);
  } else if (data.length > 0) {
    driversList = data.map(row => {
      const values = Object.values(row);
      return values[0] as string || '';
    }).filter(d => d);
  }

  if (driversList.length === 0 && data.length > 0) {
    const allValues: string[] = [];
    for (const row of data) {
      const values = Object.values(row);
      for (const val of values) {
        if (val && typeof val === 'string' && val.length > 2) {
          allValues.push(val);
        }
      }
    }
    driversList = allValues;
  }

  const tableData = driversList.map((driver, index) => ({
    Pos: (index + 1).toString(),
    Driver: driver.toUpperCase()
  }));

  if (tableData.length === 0) {
    return (
      <Paper sx={{ p: 3, textAlign: 'center' }}>
        <Typography>Некорректный формат данных. Пожалуйста, распознайте скриншот заново.</Typography>
        <Typography variant="caption" sx={{ mt: 1, display: 'block', color: 'text.secondary' }}>
          Полученные данные: {JSON.stringify(data).substring(0, 200)}...
        </Typography>
        {onRefresh && (
          <Button
            variant="contained"
            onClick={onRefresh}
            startIcon={<RefreshIcon />}
            sx={{ mt: 2 }}
          >
            Распознать скриншот
          </Button>
        )}
      </Paper>
    );
  }

  // Разделяем данные на TOP 10 и остальных
  const top10Data = tableData.slice(0, 10);
  const remainingData = tableData.slice(10);

  const handleExportPNG = async () => {
    if (!tableRef.current) return;

    try {
      const btn = document.querySelector('button[aria-label="export"]');
      if (btn) (btn as HTMLButtonElement).disabled = true;

      const images = tableRef.current.querySelectorAll('img');
      const imageReplacements: Array<{
        img: HTMLImageElement;
        canvas: HTMLCanvasElement;
        parent: HTMLElement;
        gradientTop: HTMLDivElement | null;
        gradientBottom: HTMLDivElement | null;
      }> = [];

      images.forEach((img: HTMLImageElement) => {
        const parent = img.parentElement;
        if (parent && img.complete && img.naturalWidth > 0) {
          const rect = img.getBoundingClientRect();
          const parentRect = parent.getBoundingClientRect();

          const siblings = parent.children;
          let gradientTop: HTMLDivElement | null = null;
          let gradientBottom: HTMLDivElement | null = null;

          for (let i = 0; i < siblings.length; i++) {
            const child = siblings[i] as HTMLElement;
            if (child !== img && child.style.background?.includes('linear-gradient')) {
              if (child.style.top === '0px') {
                gradientTop = child as HTMLDivElement;
              } else {
                gradientBottom = child as HTMLDivElement;
              }
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = rect.width;
          canvas.height = rect.height;

          const ctx = canvas.getContext('2d');
          if (ctx) {
            const imgAspect = img.naturalWidth / img.naturalHeight;
            const containerAspect = rect.width / rect.height;
            const positionX = parseFloat(PHOTO_OBJECT_POSITION) / 100;

            let drawWidth, drawHeight, offsetX = 0, offsetY = 0;

            if (imgAspect > containerAspect) {
              drawHeight = rect.height;
              drawWidth = rect.height * imgAspect;
              const availableWidth = rect.width - drawWidth;
              offsetX = availableWidth * positionX;
            } else {
              drawWidth = rect.width;
              drawHeight = rect.width / imgAspect;
              offsetY = (rect.height - drawHeight) / 2;
            }

            ctx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);

            const gradientTopHeight = rect.height * 0.3;
            const gradTop = ctx.createLinearGradient(0, 0, 0, gradientTopHeight);
            gradTop.addColorStop(0, 'rgba(0,0,0,0.5)');
            gradTop.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.globalCompositeOperation = 'source-over';
            ctx.fillStyle = gradTop;
            ctx.fillRect(0, 0, rect.width, gradientTopHeight);

            const gradientBottomHeight = rect.height * 0.3;
            const gradBottom = ctx.createLinearGradient(0, rect.height - gradientBottomHeight, 0, rect.height);
            gradBottom.addColorStop(0, 'rgba(0,0,0,0)');
            gradBottom.addColorStop(1, 'rgba(0,0,0,0.5)');
            ctx.fillStyle = gradBottom;
            ctx.fillRect(0, rect.height - gradientBottomHeight, rect.width, gradientBottomHeight);

            canvas.style.position = 'absolute';
            canvas.style.top = `${rect.top - parentRect.top}px`;
            canvas.style.left = `${rect.left - parentRect.left}px`;
            canvas.style.width = `${rect.width}px`;
            canvas.style.height = `${rect.height}px`;
            canvas.style.objectFit = 'cover';
            canvas.style.pointerEvents = 'none';

            img.style.opacity = '0';
            if (gradientTop) gradientTop.style.opacity = '0';
            if (gradientBottom) gradientBottom.style.opacity = '0';

            parent.appendChild(canvas);

            imageReplacements.push({ img, canvas, parent, gradientTop, gradientBottom });
          }
        }
      });

      await new Promise(resolve => setTimeout(resolve, 50));

      const canvas = await html2canvas(tableRef.current, {
        scale: 3,
        backgroundColor: '#1a1a1a',
        logging: false,
        allowTaint: false,
        useCORS: true,
        imageTimeout: 0
      });

      imageReplacements.forEach(({ img, canvas, parent, gradientTop, gradientBottom }) => {
        img.style.opacity = '';
        if (gradientTop) gradientTop.style.opacity = '';
        if (gradientBottom) gradientBottom.style.opacity = '';
        parent.removeChild(canvas);
      });

      if (btn) (btn as HTMLButtonElement).disabled = false;

      const link = document.createElement('a');
      const sessionName = sessionType === 'sprint' ? 'SPRINT' : 'RACE';
      const roundInfo = round ? `ROUND ${round}` : '';
      const seasonInfo = season ? `${season}` : '';
      const fileName = `F1_${seasonInfo}_${roundInfo}_${sessionName}_RESULT.png`;
      link.download = fileName;
      link.href = canvas.toDataURL();
      link.click();

    } catch (error) {
      console.error('Ошибка при экспорте PNG:', error);
      const btn = document.querySelector('button[aria-label="export"]');
      if (btn) (btn as HTMLButtonElement).disabled = false;
    }
  };

  const getHeaderTitle = () => {
    const sessionName = sessionType === 'sprint' ? 'SPRINT' : 'RACE';
    let cleanTitle = title || '';
    cleanTitle = cleanTitle.replace(/ - (sprint|race)$/, '');
    return `${cleanTitle} ${sessionName} RESULT`.trim();
  };

  // Рендер вертикальной карточки (TOP 10) - позиция и номер поменяны местами
  const renderVerticalCard = (item: { Pos: string; Driver: string }, index: number) => {
    const absolutePosition = index + 1;
    const driverCode = getDriverCode(item.Driver);
    const bgColor = getDriverColor(driverCode, '2026');
    const driverNumber = getDriverNumber(driverCode);
    const { height, width } = getVerticalCardSize(absolutePosition);
    const numberFontSize = getNumberFontSizeVertical(absolutePosition);
    const positionFontSize = getPositionFontSizeVertical(absolutePosition);

    return (
      <Box
        key={`top-${absolutePosition}`}
        sx={{
          position: 'relative',
          width: width,
          minWidth: width,
          height: height,
          backgroundColor: bgColor,
          borderRadius: 1,
          overflow: 'hidden',
          transition: 'transform 0.2s',
          '&:hover': {
            transform: 'scale(1.05)',
            zIndex: 10
          }
        }}
      >
        <Box
          component="img"
          key={`${driverCode}-${refreshTrigger}`}
          src={getDriverPhoto(driverCode)}
          alt={driverCode}
          crossOrigin="anonymous"
          sx={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: PHOTO_OBJECT_POSITION
          }}
          onError={(e) => {
            (e.target as HTMLImageElement).src = '/photos/default.png';
          }}
        />

        {/* ПОЗИЦИЯ - вверху (был номер) */}
        <Typography
          sx={{
            position: 'absolute',
            top: 16,
            left: '50%',
            transform: 'translateX(-50%)',
            fontFamily: TYPOGRAPHY.family.primary,
            fontSize: positionFontSize,
            fontWeight: 700,
            color: '#fff',
            textShadow: '1px 1px 2px rgba(0,0,0,0.8)',
            textAlign: 'center',
            textTransform: 'uppercase',
            lineHeight: 1,
            whiteSpace: 'nowrap',
            zIndex: 2
          }}
        >
          #{absolutePosition}
        </Typography>

        {/* НОМЕР - внизу (была позиция) */}
        <Typography
          sx={{
            position: 'absolute',
            bottom: 16,
            left: '50%',
            transform: 'translateX(-50%)',
            fontFamily: TYPOGRAPHY.family.mono,
            fontSize: numberFontSize,
            fontWeight: 800,
            color: '#fff',
            textShadow: '1px 1px 2px rgba(0,0,0,0.8)',
            lineHeight: 1,
            textAlign: 'center',
            whiteSpace: 'nowrap',
            zIndex: 2
          }}
        >
          {driverNumber}
        </Typography>
      </Box>
    );
  };

  // Рендер горизонтальной карточки (11+ место) - позиция и номер поменяны местами
  const renderHorizontalCard = (item: { Pos: string; Driver: string }, index: number) => {
    const absolutePosition = 11 + index;
    const driverCode = getDriverCode(item.Driver);
    const bgColor = getDriverColor(driverCode, '2026');
    const driverNumber = getDriverNumber(driverCode);
    const { height, width } = getHorizontalCardSize();
    const numberFontSize = getNumberFontSizeHorizontal();
    const positionFontSize = getPositionFontSizeHorizontal();

    return (
      <Box
        key={`bottom-${absolutePosition}`}
        sx={{
          position: 'relative',
          width: width,
          minWidth: width,
          height: height,
          backgroundColor: bgColor,
          borderRadius: 1,
          overflow: 'hidden',
          transition: 'transform 0.2s',
          '&:hover': {
            transform: 'scale(1.05)',
            zIndex: 10
          }
        }}
      >
        <Box
          component="img"
          key={`${driverCode}-${refreshTrigger}`}
          src={getDriverPhoto(driverCode)}
          alt={driverCode}
          crossOrigin="anonymous"
          sx={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: '50% 40%'
          }}
          onError={(e) => {
            (e.target as HTMLImageElement).src = '/photos/default.png';
          }}
        />

        {/* ПОЗИЦИЯ - слева сверху (был номер) */}
        <Typography
          sx={{
            position: 'absolute',
            top: 8,
            left: 8,
            fontFamily: TYPOGRAPHY.family.primary,
            fontSize: positionFontSize,
            fontWeight: 700,
            color: '#fff',
            textShadow: '1px 1px 2px rgba(0,0,0,0.8)',
            textAlign: 'left',
            textTransform: 'uppercase',
            lineHeight: 1,
            zIndex: 2
          }}
        >
          #{absolutePosition}
        </Typography>

        {/* НОМЕР - справа снизу (была позиция) */}
        <Typography
          sx={{
            position: 'absolute',
            bottom: 8,
            right: 8,
            fontFamily: TYPOGRAPHY.family.mono,
            fontSize: numberFontSize,
            fontWeight: 800,
            color: '#fff',
            textShadow: '1px 1px 2px rgba(0,0,0,0.8)',
            lineHeight: 1,
            textAlign: 'right',
            zIndex: 2
          }}
        >
          {driverNumber}
        </Typography>
      </Box>
    );
  };

  // Группируем горизонтальные карточки в ряды по 10 штук
  const getHorizontalRows = () => {
    if (remainingData.length === 0) return [];

    const rows: { cards: typeof remainingData }[] = [];
    let remainingIndex = 0;
    const cardsPerRow = 10;

    while (remainingIndex < remainingData.length) {
      const rowCards = remainingData.slice(remainingIndex, remainingIndex + cardsPerRow);
      rows.push({ cards: rowCards });
      remainingIndex += cardsPerRow;
    }

    return rows;
  };

  const horizontalRows = getHorizontalRows();

  return (
    <Paper sx={{ p: 2, overflowX: 'auto', backgroundColor: '#1a1a1a' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Button
          variant="outlined"
          onClick={handleUploadClick}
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
          📷 ЗАГРУЗИТЬ ФОТО
        </Button>

        <Button
          variant="outlined"
          startIcon={<DownloadIcon />}
          onClick={handleExportPNG}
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
            },
            '& .MuiButton-startIcon svg': { fontSize: '1rem' }
          }}
        >
          СОХРАНИТЬ КАК PNG
        </Button>
      </Box>

      <Dialog open={uploaderOpen} onClose={() => setUploaderOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Загрузить фото гонщика</DialogTitle>
        <DialogContent>
          <Box sx={{ mb: 2 }}>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              Введите имя гонщика
            </Typography>
            <input
              type="text"
              value={driverCodeInput}
              onChange={(e) => setDriverCodeInput(e.target.value.toUpperCase())}
              placeholder="Например: NOR"
              style={{
                width: '100%',
                padding: '8px',
                fontSize: '1rem',
                border: '1px solid #ccc',
                borderRadius: '4px',
                marginTop: '8px'
              }}
            />
          </Box>
          {driverCodeInput && (
            <PhotoUploader
              driverCode={driverCodeInput}
              onUploadComplete={handleUploadComplete}
            />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setUploaderOpen(false)}>Закрыть</Button>
        </DialogActions>
      </Dialog>

      <Box ref={tableRef}>
        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', mb: 3, position: 'relative' }}>
          <Typography
            variant="h5"
            textAlign="center"
            sx={{
              fontFamily: TYPOGRAPHY.family.accent,
              fontWeight: 800,
              letterSpacing: '-0.02em',
              fontSize: '1.5rem',
              color: '#fff'
            }}
          >
            {getHeaderTitle()}
          </Typography>
        </Box>

        {/* TOP 10 - вертикальные плашки */}
        <Box sx={{ display: 'flex', flexDirection: 'row', gap: 0.5, justifyContent: 'center', flexWrap: 'nowrap', alignItems: 'flex-start', mb: 3 }}>
          {top10Data.map((item, idx) => renderVerticalCard(item, idx))}
        </Box>

        {/* 11+ место - горизонтальные плашки, выровненные по левому краю как вертикальные */}
        {remainingData.length > 0 && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, alignItems: 'center' }}>
            {horizontalRows.map((row, rowIndex) => {
              // Вычисляем общую ширину ряда
              const cardWidth = getHorizontalCardSize().width;
              const gap = 8;
              const totalRowWidth = row.cards.length * cardWidth + (row.cards.length - 1) * gap;

              // Получаем ширину контейнера с вертикальными плашками
              const verticalContainerWidth = top10Data.reduce((sum, _, idx) => {
                return sum + getVerticalCardSize(idx + 1).width;
              }, 0) + (top10Data.length - 1) * 4; // 4px gap между вертикальными плашками

              // Отступ слева, чтобы горизонтальные плашки начинались там же, где и вертикальные
              const leftOffset = (verticalContainerWidth - totalRowWidth) / 2;

              return (
                <Box
                  key={`row-${rowIndex}`}
                  sx={{
                    display: 'flex',
                    flexDirection: 'row',
                    gap: 1,
                    justifyContent: 'flex-start',
                    width: '100%',
                    maxWidth: verticalContainerWidth,
                    marginLeft: 'auto',
                    marginRight: 'auto',
                  }}
                >
                  {row.cards.map((item, idx) => renderHorizontalCard(item, idx))}
                </Box>
              );
            })}
          </Box>
        )}
      </Box>

      <Typography
        sx={{
          textAlign: 'center',
          mt: 2,
          fontSize: '0.7rem',
          color: 'text.secondary',
          fontFamily: TYPOGRAPHY.family.primary
        }}
      />
    </Paper>
  );
};

export default FastResultTable;