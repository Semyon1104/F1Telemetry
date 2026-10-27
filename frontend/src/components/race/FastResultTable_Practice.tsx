// src/components/race/FastResultTable.tsx
import React, { useRef, useState } from 'react';
import { Box, Typography, Paper, Button, CircularProgress, IconButton } from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import DownloadIcon from '@mui/icons-material/Download';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { getDriverColor } from '../utils/driverColors';
import { getDriverPhoto } from '../../utils/driverAssets';
import type { DataRow } from '../../types/data';
import { readText } from '../../utils/dataRow';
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
  data: DataRow[] | null;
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

// Функция для получения размеров в зависимости от позиции
const getDriverSize = (position: number) => {
  if (position === 1) {
    return { height: 800, width: 200 };
  } else if (position === 2) {
    return { height: 750, width: 180 };
  } else if (position === 3) {
    return { height: 700, width: 160 };
  } else if (position >= 4 && position <= 10) {
    return { height: 650, width: 70 };
  } else {
    return { height: 650, width: 70 };
  }
};

// Функция для получения размера шрифта номера
const getNumberFontSize = (position: number) => {
  if (position === 1) return '3rem';
  if (position === 2) return '2.5rem';
  if (position === 3) return '2rem';
  if (position >= 4 && position <= 10) return '1.2rem';
  return '0.9rem';
};

// Функция для получения размера шрифта позиции
const getPositionFontSize = (position: number) => {
  if (position === 1) return '2rem';
  if (position === 2) return '1.6rem';
  if (position === 3) return '1.4rem';
  if (position >= 4 && position <= 10) return '1rem';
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
  const [currentPage, setCurrentPage] = useState(0);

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
    driversList = data.map(row => readText(row, 'Driver'));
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

  // Пагинация
  const top10Count = Math.min(10, tableData.length);
  const remainingCount = tableData.length - top10Count;
  const totalPages = remainingCount > 0 ? 2 : 1;

  const startIndex = currentPage === 0 ? 0 : top10Count;
  const endIndex = currentPage === 0 ? top10Count : tableData.length;
  const currentData = tableData.slice(startIndex, endIndex);

  const handleNextPage = () => {
    if (currentPage + 1 < totalPages) {
      setCurrentPage(currentPage + 1);
      if (tableRef.current) {
        tableRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  };

  const handlePrevPage = () => {
    if (currentPage - 1 >= 0) {
      setCurrentPage(currentPage - 1);
      if (tableRef.current) {
        tableRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  };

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
          // Рисуем изображение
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

          // Затемнение сверху
          const gradientTopHeight = rect.height * 0.3;
          const gradTop = ctx.createLinearGradient(0, 0, 0, gradientTopHeight);
          gradTop.addColorStop(0, 'rgba(0,0,0,0.5)');
          gradTop.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = gradTop;
          ctx.fillRect(0, 0, rect.width, gradientTopHeight);

          // Затемнение снизу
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
    const fileName = `F1_${seasonInfo}_${roundInfo}_${sessionName}_PAGE_${currentPage + 1}.png`;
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
  // Очищаем title от лишних слов
  let cleanTitle = title || '';
  cleanTitle = cleanTitle.replace(/ - (sprint|race)$/, '');
  return `${cleanTitle} ${sessionName} RESULT`.trim();
};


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

{/* Модальное окно загрузки фото - вынеси за пределы Box с кнопками */}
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

        <Box sx={{ display: 'flex', flexDirection: 'row', gap: 0.5, justifyContent: 'center', flexWrap: 'nowrap', alignItems: 'flex-start', minWidth: 'min-content' }}>
          {currentData.map((item, idx) => {
            const absolutePosition = startIndex + idx + 1;
            const driverCode = getDriverCode(item.Driver);
            const bgColor = getDriverColor(driverCode, '2026');
            const driverNumber = getDriverNumber(driverCode);
            const position = item.Pos;
            const { height, width } = getDriverSize(absolutePosition);
            const numberFontSize = getNumberFontSize(absolutePosition);
            const positionFontSize = getPositionFontSize(absolutePosition);

            return (
              <Box
                key={startIndex + idx}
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
                {/* Фото на всю ячейку */}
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
                    objectPosition: '60%'
                  }}
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = '/photos/default.png';
                  }}
                />



                {/* Номер гонщика (сверху) */}
                <Typography
                  sx={{
                    position: 'absolute',
                    top: 16,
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

                {/* Позиция гонщика (снизу) */}
                <Typography
                  sx={{
                    position: 'absolute',
                    bottom: 16,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    fontFamily: TYPOGRAPHY.family.primary,
                    fontSize: positionFontSize,
                    fontWeight: 700,
                    color: '#fff',
                    textShadow: '1px 1px 2px rgba(0,0,0,0.8)',
                    textAlign: 'center',
                    textTransform: 'uppercase',
                    lineHeight: 1.2,
                    whiteSpace: 'nowrap',
                    zIndex: 2
                  }}
                >
                  #{position}
                </Typography>
              </Box>
            );
          })}
        </Box>
      </Box>

      {/* Кнопки пагинации */}
      {totalPages > 1 && (
        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 2, mt: 3 }}>
          <IconButton
            onClick={handlePrevPage}
            disabled={currentPage === 0}
            sx={{
              backgroundColor: '#f0f0f0',
              '&:hover': { backgroundColor: '#e0e0e0' },
              '&.Mui-disabled': { opacity: 0.3 }
            }}
          >
            <ChevronLeftIcon />
          </IconButton>

          <Button
            onClick={() => setCurrentPage(0)}
            variant={currentPage === 0 ? 'contained' : 'outlined'}
            sx={{
              minWidth: 80,
              height: 36,
              fontSize: '0.8rem',
              fontFamily: TYPOGRAPHY.family.primary,
              fontWeight: 600,
              ...(currentPage === 0 && {
                backgroundColor: '#e10600',
                '&:hover': { backgroundColor: '#c00500' }
              })
            }}
          >
            TOP 10
          </Button>

          <Button
            onClick={() => setCurrentPage(1)}
            variant={currentPage === 1 ? 'contained' : 'outlined'}
            sx={{
              minWidth: 80,
              height: 36,
              fontSize: '0.8rem',
              fontFamily: TYPOGRAPHY.family.primary,
              fontWeight: 600,
              ...(currentPage === 1 && {
                backgroundColor: '#e10600',
                '&:hover': { backgroundColor: '#c00500' }
              })
            }}
          >
            11-{tableData.length}
          </Button>

          <IconButton
            onClick={handleNextPage}
            disabled={currentPage + 1 >= totalPages}
            sx={{
              backgroundColor: '#f0f0f0',
              '&:hover': { backgroundColor: '#e0e0e0' },
              '&.Mui-disabled': { opacity: 0.3 }
            }}
          >
            <ChevronRightIcon />
          </IconButton>
        </Box>
      )}

      <Typography
        sx={{
          textAlign: 'center',
          mt: 2,
          fontSize: '0.7rem',
          color: 'text.secondary',
          fontFamily: TYPOGRAPHY.family.primary
        }}
      >
      </Typography>
    </Paper>
  );
};

export default FastResultTable;