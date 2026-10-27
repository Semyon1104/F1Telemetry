import React, { useRef } from 'react';
import {
  Box,
  Typography,
  Paper,
  Button,
  CircularProgress,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import DownloadIcon from '@mui/icons-material/Download';
import { getDriverCar, getDriverEmblem } from '../../utils/driverAssets';
import html2canvas from 'html2canvas';
import type { DataRow } from '../../types/data';
import { readInteger, readText } from '../../utils/dataRow';

const TYPOGRAPHY = {
  family: {
    primary: "'Formula1-Regular_web_0'",
    mono: "'Formula1-Bold_web_0', 'JetBrains Mono', monospace",
    accent: "'Formula1-Bold_web_0', 'Titillium Web', sans-serif"
  },
};

const ROW_HEIGHT = 50;
const CARD_MARGIN = '12px';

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

const emblemSizes: { [key: string]: number } = {
  'MCLAREN': 70,
  'MERCEDES': 90,
  'FERRARI': 90,
  'REDBULL': 60,
  'ALPINE': 80,
  'HAAS': 90,
  'RACINGBULLS': 90,
  'WILLIAMS': 90,
  'AUDI': 45,
  'CADILLAC': 60,
  'ASTONMARTIN': 40,
  'DEFAULT': 35,
};

const getTextColorForBg = (bgColor: string): string => {
  if (bgColor === '#FFFFFF') return '#000000';
  const r = parseInt(bgColor.slice(1, 3), 16);
  const g = parseInt(bgColor.slice(3, 5), 16);
  const b = parseInt(bgColor.slice(5, 7), 16);
  const brightness = (r * 299 + g * 587 + b * 114) / 1000;
  return brightness > 128 ? '#000000' : '#ffffff';
};

interface TotalChampionshipTableConstructorsProps {
  data: DataRow[] | null;
  sessionType?: string;
  title?: string;
  year?: string;
  loading?: boolean;
  onRefresh?: () => void;
}

const TotalChampionshipTableConstructors: React.FC<TotalChampionshipTableConstructorsProps> = ({
  data,
  title,
  year,
  loading,
  onRefresh
}) => {
  const tableRef = useRef<HTMLDivElement>(null);

  const filteredConstructors = (data || [])
    .filter(row => readText(row, 'Constructor').trim() !== '')
    .sort((a, b) => readInteger(a, 'Pos') - readInteger(b, 'Pos'));

  // Находим максимальное количество очков для позиционирования
  const maxPoints = Math.max(...filteredConstructors.map(c => readInteger(c, 'Total')), 1);
  // Находим минимальное количество очков
  const minPoints = Math.min(...filteredConstructors.map(c => readInteger(c, 'Total')), 0);
  const pointsRange = maxPoints - minPoints;

  const getHeaderTitle = () => {
    let cleanTitle = title || '';
    cleanTitle = cleanTitle.replace(/ - (sprint|race)$/, '');
    return `${cleanTitle} TOTAL CONSTRUCTORS CHAMPIONSHIP`.trim();
  };

  const onExport = async () => {
    if (!tableRef.current) return;
    try {
      const btn = document.querySelector('#export-total-const-btn');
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
      link.download = `total_constructors_championship_${timestamp}.png`;
      link.href = canvas.toDataURL();
      link.click();

    } catch (error) {
      console.error('Ошибка при экспорте:', error);
    } finally {
      const btn = document.querySelector('#export-total-const-btn');
      if (btn) (btn as HTMLButtonElement).disabled = false;
    }
  };

  if (loading) {
    return (
      <Paper sx={{ p: 3, textAlign: 'center', bgcolor: '#1a1a1a' }}>
        <CircularProgress />
        <Typography sx={{ mt: 2, color: '#fff' }}>Загрузка данных общего зачета конструкторов...</Typography>
      </Paper>
    );
  }

  if (!data || filteredConstructors.length === 0) {
    return (
      <Paper sx={{ p: 3, textAlign: 'center', bgcolor: '#1a1a1a' }}>
        <Typography gutterBottom color="#fff">Нет данных общего зачета конструкторов</Typography>
        {onRefresh && (
          <Button variant="contained" onClick={onRefresh} startIcon={<RefreshIcon />} sx={{ mt: 2 }}>
            Загрузить
          </Button>
        )}
      </Paper>
    );
  }

  return (
    <Paper sx={{ p: 2, overflowX: 'auto', backgroundColor: '#1a1a1a' }}>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
        <Button
          id="export-total-const-btn"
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

      <Box ref={tableRef}>
        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', mb: 3 }}>
          <Typography variant="h5" sx={{ fontFamily: TYPOGRAPHY.family.accent, fontWeight: 800, letterSpacing: '-0.02em', fontSize: '1.5rem', color: '#fff' }}>
            {getHeaderTitle()} {year ? `- ${year}` : ''}
          </Typography>
        </Box>

        <Box sx={{
          display: 'flex',
          justifyContent: 'center',
          width: '100%',
          mx: 'auto',
          overflow: 'visible'
        }}>
          {/* Одна колонка конструкторов */}
          <Box sx={{ width: '100%', maxWidth: 1100 }}>
            {filteredConstructors.map((constructor) => {
              const constructorColor = getConstructorColor(readText(constructor, 'Constructor'));
              const textColor = getTextColorForBg(constructorColor);
              const shortName = getShortConstructorName(readText(constructor, 'Constructor'));
              const position = readInteger(constructor, 'Pos');
              const isTop3 = position === 1;
              const teamCode = getTeamCodeFromConstructor(readText(constructor, 'Constructor'));
              const carImage = getDriverCar(teamCode);
              const emblemImage = getDriverEmblem(teamCode);
              const emblemHeight = emblemSizes[teamCode] || 35;

              // Вычисляем отступ для фото машины на основе очков (от 0% до 70%)
              const points = readInteger(constructor, 'Total');
              let carMarginLeft = 0;
              if (pointsRange > 0) {
                // Нормализуем значение от 0 до 1, где 0 - минимум очков, 1 - максимум
                const normalized = (points - minPoints) / pointsRange;
                // Отступ от 0% (у минимума очков) до 70% (у максимума очков)
                carMarginLeft = normalized * 65;
              }

              return (
                <Box
                  key={readText(constructor, 'Pos')}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.5,
                    p: 1,
                    mb: CARD_MARGIN,
                    borderRadius: 1.5,
                    backgroundColor: constructorColor,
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
                    width: '30%',
                    height: '100%',
                    background: 'linear-gradient(90deg, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0.2) 50%, rgba(0,0,0,0) 100%)',
                    zIndex: 1
                  }} />

                  {/* Позиция */}
                  <Typography sx={{
                    width: 90,
                    fontSize: '1.7rem',
                    fontWeight: 800,
                    color: getTextColorForBg(constructorColor),
                    fontFamily: TYPOGRAPHY.family.mono,
                    textAlign: 'center',
                    zIndex: 2,
                    textShadow: '1px 1px 2px rgba(0,0,0,0.3)'
                  }}>
                    #{position}
                  </Typography>

                  {/* Эмблема команды */}
                  <Box
                  sx={{
                      width: '180px',
                      align: 'left',

                    }}>
                  <Box
                    component="img"
                    src={emblemImage}
                    crossOrigin="anonymous"

                    sx={{
                      height: emblemHeight,
                      width: 'auto',
                      objectFit: 'contain',
                      zIndex: 2,

                      my: 'auto'
                    }}
                    onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                  />
                  </Box>

                  {/* Название команды */}
                  <Typography sx={{
                    flex: 1,
                    fontSize: '1.7rem',
                    fontWeight: 600,
                    color: textColor,
                    fontFamily: TYPOGRAPHY.family.accent,
                    textTransform: 'uppercase',
                    textAlign: 'left',
                    zIndex: 2,
                    textShadow: '1px 1px 2px rgba(0,0,0,0.3)',
                  }}>
                    {shortName}
                  </Typography>

                  {/* Контейнер для фото машины с динамическим отступом */}
                  <Box sx={{
                    flex: 1,
                    display: 'flex',
                    justifyContent: 'flex-start',
                    alignItems: 'center',
                    position: 'relative',
                    zIndex: 2,
                    ml: -22
                  }}>
                    <Box
                      component="img"
                      src={carImage}
                      crossOrigin="anonymous"
                      sx={{
                        height: 45,
                        width: 'auto',
                        objectFit: 'contain',
                        position: 'relative',
                        left: `${carMarginLeft}%`,
                        transition: 'left 0.3s ease'
                      }}
                      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                    />
                  </Box>

                  {/* Очки */}
                  <Typography sx={{
                    width: 80,
                    fontSize: '1.7rem',
                    fontWeight: 800,
                    color: textColor,
                    fontFamily: TYPOGRAPHY.family.mono,
                    textAlign: 'center',
                    zIndex: 2,
                    backgroundColor: 'rgba(255,255,255,0.2)',
                    borderRadius: 2,
                    py: 0.5,
                    mr: 1
                  }}>
                    {readText(constructor, 'Total')}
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

export default TotalChampionshipTableConstructors;