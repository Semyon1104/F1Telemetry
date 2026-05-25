// src/components/race/TotalChampionshipTable.tsx
import React, { useRef, useState } from 'react';
import {
  Box,
  Typography,
  Paper,
  Button,
  CircularProgress,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import DownloadIcon from '@mui/icons-material/Download';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { getDriverColor, getTextColor } from '../utils/driverColors';
import { getDriverPhoto, getDriverCar, getDriverEmblem, getDriverPhotoChamp } from '../../utils/driverAssets';
import PhotoUploader from './PhotoUploader';
import html2canvas from 'html2canvas';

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

const PHOTO_OBJECT_POSITION = '50%';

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

const getTeamCodeFromConstructor = (constructorName: string): string => {
  const name = constructorName.toLowerCase();
  if (name.includes('mclaren')) return 'MCLAREN';
  if (name.includes('mercedes')) return 'MERCEDES';
  if (name.includes('ferrari')) return 'FERRARI';
  if (name.includes('red bull')) return 'REDBULL';
  if (name.includes('alpine')) return 'ALPINE';
  if (name.includes('haas')) return 'HAAS';
  if (name.includes('racing bulls') || name.includes('bulls')) return 'RACINGBULLS';
  if (name.includes('williams')) return 'WILLIAMS';
  if (name.includes('audi')) return 'AUDI';
  if (name.includes('cadillac')) return 'CADILLAC';
  if (name.includes('aston')) return 'ASTONMARTIN';
  return 'DEFAULT';
};

// Функция для получения короткого названия команды
const getShortConstructorName = (fullName: string): string => {
  const name = fullName.toLowerCase();
  if (name.includes('mclaren')) return 'McLaren';
  if (name.includes('mercedes')) return 'Mercedes';
  if (name.includes('ferrari')) return 'Ferrari';
  if (name.includes('red bull')) return 'Red Bull';
  if (name.includes('alpine')) return 'Alpine';
  if (name.includes('haas')) return 'Haas';
  if (name.includes('racing bulls') || name.includes('bulls')) return 'Racing Bulls';
  if (name.includes('williams')) return 'Williams';
  if (name.includes('audi')) return 'Audi';
  if (name.includes('cadillac')) return 'Cadillac';
  if (name.includes('aston')) return 'Aston Martin';
  return fullName.split(' ')[0];
};

const getConstructorColor = (constructorName: string): string => {
  const name = constructorName.toLowerCase();
  if (name.includes('mclaren')) return '#FF8000';
  if (name.includes('mercedes')) return '#00D2BE';
  if (name.includes('ferrari')) return '#E3002C';
  if (name.includes('red bull')) return '#1E41B0';
  if (name.includes('alpine')) return '#FF69B4';
  if (name.includes('haas')) return '#000000';
  if (name.includes('racing bulls') || name.includes('bulls')) return '#FFFFFF';
  if (name.includes('williams')) return '#2D9CDB';
  if (name.includes('audi')) return '#808080';
  if (name.includes('cadillac')) return '#8B4513';
  if (name.includes('aston')) return '#006F62';
  return '#888888';
};

const getTextColorForBg = (bgColor: string): string => {
  if (bgColor === '#FFFFFF') return '#000000';
  const r = parseInt(bgColor.slice(1, 3), 16);
  const g = parseInt(bgColor.slice(3, 5), 16);
  const b = parseInt(bgColor.slice(5, 7), 16);
  const brightness = (r * 299 + g * 587 + b * 114) / 1000;
  return brightness > 128 ? '#000000' : '#ffffff';
};

// Константы для строк
const ROW_HEIGHT = 65;
const CARD_MARGIN = '12px';

interface TotalChampionshipTableProps {
  driversData: any[] | null;
  constructorsData: any[] | null;
  sessionType?: string;
  title?: string;
  year?: string;
  driversLoading?: boolean;
  constructorsLoading?: boolean;
  onRefresh?: () => void;
}

const TotalChampionshipTable: React.FC<TotalChampionshipTableProps> = ({
  driversData,
  constructorsData,
  sessionType,
  title,
  year,
  driversLoading,
  constructorsLoading,
  onRefresh
}) => {
  const tableRef = useRef<HTMLDivElement>(null);
  const [uploaderOpen, setUploaderOpen] = useState(false);
  const [driverCodeInput, setDriverCodeInput] = useState('');
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const isLoading = driversLoading || constructorsLoading;

  const handleUploadClick = () => {
    setDriverCodeInput('');
    setUploaderOpen(true);
  };

  const handleUploadComplete = () => {
    setUploaderOpen(false);
    setRefreshTrigger(prev => prev + 1);
  };

  // Фильтруем и сортируем данные
  const filteredDrivers = (driversData || [])
    .filter(row => row.Driver && row.Driver.includes('.'))
    .sort((a, b) => parseInt(a.Pos) - parseInt(b.Pos));

  const filteredConstructors = (constructorsData || [])
    .filter(row => row.Constructor && row.Constructor.trim() !== '')
    .sort((a, b) => parseInt(a.Pos) - parseInt(b.Pos));

  // Разделяем гонщиков на две колонки
  const leftDrivers = filteredDrivers.filter((_, idx) => idx % 2 === 0);
  const rightDrivers = filteredDrivers.filter((_, idx) => idx % 2 === 1);

  // Разделяем конструкторов на две колонки
  const leftConstructors = filteredConstructors.filter((_, idx) => idx % 2 === 0);
  const rightConstructors = filteredConstructors.filter((_, idx) => idx % 2 === 1);

  const getHeaderTitle = () => {
    let cleanTitle = title || '';
    cleanTitle = cleanTitle.replace(/ - (Спринт|Гонка)$/, '');
    return `${cleanTitle} TOTAL CHAMPIONSHIP`.trim();
  };

  const onExport = async () => {
    if (!tableRef.current) return;
    try {
      const btn = document.querySelector('#export-total-btn');
      if (btn) (btn as HTMLButtonElement).disabled = true;

      const images = tableRef.current.querySelectorAll('img');
      await Promise.all(Array.from(images).map(img => {
        if (img.complete) return Promise.resolve();
        return new Promise(resolve => { img.onload = resolve; img.onerror = resolve; });
      }));

      await new Promise(resolve => setTimeout(resolve, 100));

      const canvas = await html2canvas(tableRef.current, {
        scale: 3,
        backgroundColor: '#1a1a1a',
        logging: false,
        useCORS: true,
        imageTimeout: 0
      });

      const link = document.createElement('a');
      const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
      link.download = `total_championship_${timestamp}.png`;
      link.href = canvas.toDataURL();
      link.click();

    } catch (error) {
      console.error('Ошибка при экспорте:', error);
    } finally {
      const btn = document.querySelector('#export-total-btn');
      if (btn) (btn as HTMLButtonElement).disabled = false;
    }
  };

  if (isLoading) {
    return (
      <Paper sx={{ p: 3, textAlign: 'center', bgcolor: '#1a1a1a' }}>
        <CircularProgress />
        <Typography sx={{ mt: 2, color: '#fff' }}>Загрузка данных общего зачета...</Typography>
      </Paper>
    );
  }

  if (filteredDrivers.length === 0 && filteredConstructors.length === 0) {
    return (
      <Paper sx={{ p: 3, textAlign: 'center', bgcolor: '#1a1a1a' }}>
        <Typography gutterBottom color="#fff">Нет данных для отображения</Typography>
        {onRefresh && (
          <Button variant="contained" onClick={onRefresh} startIcon={<RefreshIcon />} sx={{ mt: 2 }}>
            Загрузить
          </Button>
        )}
      </Paper>
    );
  }

  return (
    <Paper sx={{ p: 2, overflowX: 'auto', backgroundColor: '#1e1e1e' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Button
          variant="outlined"
          onClick={handleUploadClick}
          sx={{
            textTransform: 'none',
            fontSize: '0.7rem',
            fontWeight: 600,
            px: 2.5,
            py: 0.8,
            borderRadius: 2,
            border: '1px solid #d0d0d0',
            color: '#333',
            backgroundColor: '#fff',
            '&:hover': { backgroundColor: '#f5f5f5', border: '1px solid #bdbdbd' }
          }}
        >
          📷 ЗАГРУЗИТЬ ФОТО
        </Button>

        <Button
          id="export-total-btn"
          variant="outlined"
          startIcon={<DownloadIcon />}
          onClick={onExport}
          sx={{
            textTransform: 'none',
            fontSize: '0.7rem',
            fontWeight: 600,
            px: 2.5,
            py: 0.8,
            borderRadius: 2,
            border: '1px solid #d0d0d0',
            color: '#333',
            backgroundColor: '#fff',
            '&:hover': { backgroundColor: '#f5f5f5', border: '1px solid #bdbdbd' }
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
              Введите код гонщика (например: NOR)
            </Typography>
            <input
              type="text"
              value={driverCodeInput}
              onChange={(e) => setDriverCodeInput(e.target.value.toUpperCase())}
              placeholder="Например: NOR"
              style={{ width: '100%', padding: '8px', fontSize: '1rem', border: '1px solid #ccc', borderRadius: '4px', marginTop: '8px' }}
            />
          </Box>
          {driverCodeInput && (
            <PhotoUploader driverCode={driverCodeInput} onUploadComplete={handleUploadComplete} />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setUploaderOpen(false)}>Закрыть</Button>
        </DialogActions>
      </Dialog>

      <Box ref={tableRef}>
        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', mb: 3 }}>
          <Typography variant="h5" sx={{ fontFamily: TYPOGRAPHY.family.accent, fontWeight: 800, letterSpacing: '-0.02em', fontSize: '1.5rem', color: '#fff' }}>
            {getHeaderTitle()} {year ? `- ${year}` : ''}
          </Typography>
        </Box>

        {/* Блок гонщиков - горизонтальные полосы в две колонки */}
        <Typography variant="h6" sx={{ color: '#fff', textAlign: 'center', mb: 2, fontFamily: TYPOGRAPHY.family.accent }}>
          DRIVERS CHAMPIONSHIP
        </Typography>

        <Box sx={{
          display: 'flex',
          justifyContent: 'center',
          gap: 4,
          width: 'auto',
          mx: 'auto',
          overflow: 'visible'
        }}>
          <Box sx={{ flex: 1, minWidth: 350, maxWidth: 540 }}>
  {leftDrivers.map((driver) => {
    const driverCode = getDriverCode(driver.Driver);
    const bgColor = getDriverColor(driverCode, year || '2026');
    const textColor = getTextColor(bgColor);
    const totalPoints = driver.Total || '0';
    const position = driver.Pos;
    const driverLastName = getDriverLastName(driver.Driver);
    const isTop3 = parseInt(position) === 1;

    return (
      <Box
        key={driver.Pos}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          p: 1,
          mb: CARD_MARGIN,
          borderRadius: 1.5,
          backgroundColor: bgColor,
          height: ROW_HEIGHT,
          width: '100%',
          position: 'relative',
          overflow: 'hidden',
          boxShadow: isTop3 ? '0 0 20px #ad00c2' : '0 2px 6px rgba(0,0,0,0.3)'
        }}
      >

        {/* Затемнение поверх фото для читаемости текста */}
        <Box sx={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: '100%',
          height: '100%',
          background: 'linear-gradient(90deg, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0.2) 50%, rgba(0,0,0,0) 100%)',
          zIndex: 1
        }} />

        {/* Позиция */}
        <Typography sx={{
          position: 'relative',
          width: 90,
          fontSize: '1.7rem',
          fontWeight: 800,
          color: '#fff',
          fontFamily: TYPOGRAPHY.family.mono,
          textAlign: 'center',
          zIndex: 2,
          textShadow: '1px 1px 2px rgba(0,0,0,0.5)'
        }}>
          #{position}
        </Typography>

        {/* Имя гонщика */}
        <Typography sx={{
          position: 'relative',
          flex: 1,
          fontSize: '1rem',
          fontWeight: 600,
          color: '#fff',
          fontFamily: TYPOGRAPHY.family.accent,
          textTransform: 'uppercase',
          textAlign: 'left',
          zIndex: 2,
          textShadow: '1px 1px 2px rgba(0,0,0,0.5)',
          fontSize: '1.7rem',
        }}>
          {driverLastName}
        </Typography>

        {/* Фото гонщика - на всю высоту, обрезается по краям */}
        <Box
          component="img"
          key={`${driverCode}-${refreshTrigger}`}
          src={getDriverPhotoChamp(driverCode)}
          alt={driverCode}
          crossOrigin="anonymous"
          sx={{
            position: 'absolute',
            left: 310,
            top: -45,
            height: '200%',
            width: 'auto',
            minWidth: ROW_HEIGHT,
            objectFit: 'cover',
            objectPosition: PHOTO_OBJECT_POSITION,
            zIndex: 1
          }}
          onError={(e) => { (e.target as HTMLImageElement).src = '/photos/default.png'; }}
        />

        {/* Очки */}
        <Typography sx={{
          position: 'relative',
          width: 80,
          fontSize: '1.7rem',
          fontWeight: 800,
          color: '#fff',
          fontFamily: TYPOGRAPHY.family.mono,
          textAlign: 'center',
          zIndex: 2,
          backgroundColor: 'rgba(0,0,0,0.4)',
          borderRadius: 2,
          py: 0.5,
          mr: 1
        }}>
          {totalPoints}
        </Typography>
      </Box>
    );
  })}
</Box>

         {/* Правая колонка гонщиков - сдвиг вниз */}
<Box sx={{ flex: 1, minWidth: 350, maxWidth: 540, mt: `${ROW_HEIGHT / 1.75}px` }}>
  {rightDrivers.map((driver) => {
    const driverCode = getDriverCode(driver.Driver);
    const bgColor = getDriverColor(driverCode, year || '2026');
    const textColor = getTextColor(bgColor);
    const totalPoints = driver.Total || '0';
    const position = driver.Pos;
    const driverLastName = getDriverLastName(driver.Driver);
    const isTop3 = parseInt(position) === 1;

    return (
      <Box
        key={driver.Pos}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          p: 1,
          mb: CARD_MARGIN,
          borderRadius: 1.5,
          backgroundColor: bgColor,
          height: ROW_HEIGHT,
          width: '100%',
          position: 'relative',
          overflow: 'hidden',
          boxShadow: isTop3 ? '0 0 20px #ad00c2' : '0 2px 6px rgba(0,0,0,0.3)'
        }}
      >


        {/* Затемнение */}
        <Box sx={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: '100%',
          height: '100%',
          background: 'linear-gradient(90deg, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0.2) 50%, rgba(0,0,0,0) 100%)',
          zIndex: 1
        }} />

        <Typography sx={{
          position: 'relative',
          width: 90,
          fontSize: '1.7rem',
          fontWeight: 800,
          color: '#fff',
          fontFamily: TYPOGRAPHY.family.mono,
          textAlign: 'center',
          zIndex: 2,
          textShadow: '1px 1px 2px rgba(0,0,0,0.5)'
        }}>
          #{position}
        </Typography>

        <Typography sx={{
          position: 'relative',
          flex: 1,
          fontSize: '1rem',
          color: '#fff',
          fontFamily: TYPOGRAPHY.family.accent,
          textTransform: 'uppercase',
          textAlign: 'left',
          zIndex: 2,
          textShadow: '1px 1px 2px rgba(0,0,0,0.5)',
          fontSize: '1.7rem',
        }}>
          {driverLastName}
        </Typography>

        {/* Фото гонщика - на всю высоту */}
        <Box
          component="img"
          key={`${driverCode}-${refreshTrigger}`}
          src={getDriverPhotoChamp(driverCode)}
          alt={driverCode}
          crossOrigin="anonymous"
          sx={{
            position: 'absolute',
            left: 330,
            top: -19,
            height: '170%',
            width: 'auto',
            minWidth: ROW_HEIGHT,
            objectFit: 'cover',
            objectPosition: PHOTO_OBJECT_POSITION,
            zIndex: 1,

          }}
          onError={(e) => { (e.target as HTMLImageElement).src = '/photos/default.png'; }}
        />

        <Typography sx={{
          position: 'relative',
          width: 80,
          fontSize: '1.7rem',
          fontWeight: 800,
          color: '#fff',
          fontFamily: TYPOGRAPHY.family.mono,
          textAlign: 'center',
          zIndex: 2,
          backgroundColor: 'rgba(0,0,0,0.4)',
          borderRadius: 2,
          py: 0.5,
          mr: 1
        }}>
          {totalPoints}
        </Typography>
      </Box>
    );
  })}
</Box>
        </Box>
      </Box>

      <Typography sx={{ textAlign: 'center', mt: 2, fontSize: '0.7rem', color: '#aaa', fontFamily: TYPOGRAPHY.family.primary }}>
        F1Party Dashboard
      </Typography>
    </Paper>
  );
};

export default TotalChampionshipTable;