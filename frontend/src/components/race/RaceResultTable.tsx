// src/components/race/RaceResultTable.tsx
import React, { useState, useEffect, useRef } from 'react';
import {
  Box,
  Typography,
  Button,
  Paper
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import Watermark from '../common/Watermark';
import { getDriverColor, getTextColor } from '../utils/driverColors';
import { getDriverEmblem } from '../../utils/driverAssets';
import { handleExportPNG } from '../utils/exportUtils';

const TYPOGRAPHY = {
  family: {
    primary: "'Formula1-Regular_web_0'",
    mono: "'Formula1-Bold_web_0', 'JetBrains Mono', monospace",
    accent: "'Formula1-Regular_web_0', 'Titillium Web', sans-serif"
  },
  size: {
    header: '0.7rem',
    driver: '0.8rem',
    number: '0.85rem',
    time: '0.7rem',
    gap: '0.7rem'
  },
  weight: {
    header: 700,
    driver: 700,
    number: 800,
    time: 600,
    gap: 600
  },
  letterSpacing: {
    header: '0.5px',
    driver: '-0.01em',
    number: '0rem',
    time: 'normal',
    gap: 'normal'
  }
};

interface RaceResultData {
  Pos: string;
  No: string;
  Driver: string;
  Laps: string;
  'Time/Gap': string;
  Pts: string;
}

interface RaceResultTableProps {
  raceTitle?: string;
  year?: string;
  sessionType?: string;
}

const isDnfStatus = (status: string): boolean => {
  if (!status) return false;
  const upperStatus = status.toUpperCase();
  return upperStatus.includes('DNF') ||
         upperStatus.includes('DNS') ||
         upperStatus.includes('DSC') ||
         upperStatus === 'NC';
};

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

const RaceResultTable: React.FC<RaceResultTableProps> = ({
  raceTitle,
  year,
  sessionType = 'race'
}) => {
  const [raceResultData, setRaceResultData] = useState<RaceResultData[]>([]);
  const [loading, setLoading] = useState(false);
  const tableRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (raceTitle) {
      const loadRaceResult = async () => {
        setLoading(true);
        try {
          const raceKey = encodeURIComponent(raceTitle.split(' - ')[0]);
          const response = await fetch(
            `http://localhost:8000/api/race-result/${raceKey}?year=${year}&session=${sessionType}`
          );
          const data = await response.json();
          if (data.status === 'success') {
            setRaceResultData(data.data);
          }
        } catch (err) {
          console.error('Ошибка загрузки результатов гонки:', err);
        } finally {
          setLoading(false);
        }
      };
      loadRaceResult();
    }
  }, [raceTitle, year, sessionType]);

  const onExport = () => handleExportPNG(tableRef, 'race-result', undefined, 'Результаты гонки');

  return (
    <Box>
    <Box sx={{ mb: 2.5, display: 'flex', justifyContent: 'flex-end' }}>
        <Button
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
            },
            '& .MuiButton-startIcon svg': { fontSize: '1rem' }
          }}
        >
          СОХРАНИТЬ КАК PNG
        </Button>
      </Box>
      <Paper
        ref={tableRef}
        elevation={0}
        sx={{
          bgcolor: '#ffffff',
          borderRadius: 2,
          p: 2,
          position: 'relative',
          fontFamily: TYPOGRAPHY.family.primary,
          border: '1px solid #e8e8e8',
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
        }}
      >
        <Watermark opacity={0.04} color="#000" />

        <Typography variant="h6" gutterBottom sx={{ mb: 2, textAlign: 'center', color: 'black', fontSize: '1rem', fontWeight: 800, letterSpacing: '-0.02em', textTransform: 'uppercase', fontFamily: 'Formula1-Bold_web_0' }}>
          RESULTS OF {sessionType === 'sprint' ? 'SPRINT' : 'RACE'}
        </Typography>

        {loading ? (
          <Typography sx={{ textAlign: 'center', py: 4 }}>Загрузка...</Typography>
        ) : raceResultData.length === 0 ? (
          <Typography sx={{ textAlign: 'center', py: 4 }}>Нет данных о результатах</Typography>
        ) : (
          <Box sx={{ bgcolor: '#ffffff', borderRadius: 1, overflow: 'hidden', border: '1px solid #ececec' }}>
            {/* Заголовки - 6 колонок */}
            <Box sx={{ display: 'grid', gridTemplateColumns: '60px 80px 250px 1fr 80px 200px 80px 80px 60px', bgcolor: '#fafafa', borderBottom: '1px solid #ececec', px: 1, py: 0.5 }}>
              <Typography sx={{ fontSize: TYPOGRAPHY.size.header, fontWeight: TYPOGRAPHY.weight.header, fontFamily: TYPOGRAPHY.family.primary, color: 'black', textAlign: 'center' }}>POS</Typography>
              <Typography sx={{ fontSize: TYPOGRAPHY.size.header, fontWeight: TYPOGRAPHY.weight.header, fontFamily: TYPOGRAPHY.family.primary, color: 'black', textAlign: 'center' }}>No</Typography>
              <Typography sx={{ fontSize: TYPOGRAPHY.size.header, fontWeight: TYPOGRAPHY.weight.header, fontFamily: TYPOGRAPHY.family.primary, color: 'black' }}>DRIVER</Typography>
              <Typography></Typography>
              <Typography sx={{ fontSize: TYPOGRAPHY.size.header, fontWeight: TYPOGRAPHY.weight.header, fontFamily: TYPOGRAPHY.family.primary, color: 'black', textAlign: 'center' }}>LAPS</Typography>
              <Typography sx={{ fontSize: TYPOGRAPHY.size.header, fontWeight: TYPOGRAPHY.weight.header, fontFamily: TYPOGRAPHY.family.primary, color: 'black', textAlign: 'center' }}>TIME</Typography>
              <Typography sx={{ fontSize: TYPOGRAPHY.size.header, fontWeight: TYPOGRAPHY.weight.header, fontFamily: TYPOGRAPHY.family.primary, color: 'black', textAlign: 'center' }}>GAP</Typography>
               <Typography sx={{ fontSize: TYPOGRAPHY.size.header, fontWeight: TYPOGRAPHY.weight.header, fontFamily: TYPOGRAPHY.family.primary, color: 'black', textAlign: 'center' }}>INT</Typography>
              <Typography sx={{ fontSize: TYPOGRAPHY.size.header, fontWeight: TYPOGRAPHY.weight.header, fontFamily: TYPOGRAPHY.family.primary, color: 'black', textAlign: 'center' }}>POINTS</Typography>
            </Box>

            {/* Строки данных - 6 колонок */}
            {raceResultData.map((row, idx) => {
              const driverName = row.Driver || 'Unknown';
              const driverCode = getDriverCode(driverName);
              const bgColor = getDriverColor(driverCode, year);
              const textColor = getTextColor(bgColor);
              const pos = parseInt(row.Pos) || 99;
              const isPodium = pos <= 3;
              const timeValue = row.Time || '';
              const isDnf = isDnfStatus(timeValue);
              const rowBgColor = isDnf
                ? '#9e56bf'  // сиреневый цвет для DNF/DNS/DSC
                : `linear-gradient(90deg, ${bgColor}cc 0%, ${bgColor} 60%, ${bgColor} 60%, ${bgColor}ff 100%)`;

              return (
                <Box key={idx} sx={{
                  display: 'grid',
                  gridTemplateColumns: '60px 80px 250px 1fr 80px 200px 80px 80px 60px',
                  alignItems: 'center',
                  px: 2,
      py: 0.6,
      borderBottom: '1px solid black',
                  background: rowBgColor,
                }}>
                   {/* Позиция */}
  <Typography sx={{
  fontSize: '1rem',
  fontWeight: TYPOGRAPHY.weight.number,
  fontFamily: TYPOGRAPHY.family.mono,
  letterSpacing: TYPOGRAPHY.letterSpacing.number,
  color: '#fff',
  bgcolor: '#c62828',
  mx: -2,
  my: -0.6,
  py: 0.6,
  px: 2,
  height: '24px',
  width: 'calc(100% - 20px)',  // ← фон на 8px короче справа
}}>
  {isDnf ? '-' : (row.Pos || '-')}
</Typography>

                  {/* Номер */}
      <Typography sx={{
  fontSize: '1.7rem',      // ← увеличенный шрифт
  fontWeight: TYPOGRAPHY.weight.number,
  fontFamily: TYPOGRAPHY.family.mono,
  color: textColor,
  lineHeight: 0,            // ← уменьшаем межстрочный интервал
  py: 0,                    // ← убираем вертикальные отступы

}}>
  {row.No}
</Typography>

                  {/* Гонщик */}
<Typography sx={{
  fontSize: '1.2rem',
  fontWeight: TYPOGRAPHY.weight.driver,
  fontFamily: TYPOGRAPHY.family.primary,
  letterSpacing: TYPOGRAPHY.letterSpacing.driver,
  color: textColor,
  lineHeight: 1,
  py: 0,
  whiteSpace: 'nowrap',
  textAlign: 'left',
}}>
  {row.Driver}
</Typography>


                    {/* Эмблема */}
<Box
  component="img"
  src={getDriverEmblem(driverCode)}
  sx={{
    height: 24,
    width: 'auto',
    objectFit: 'contain',
    display: 'block',
    my: 'auto',
    margin: '0 auto',             // ← центрирование по горизонтали
    alignSelf: 'center',
  }}
/>

                  {/* Круги */}
                  <Typography sx={{
  fontSize: '1.1rem',
  fontWeight: TYPOGRAPHY.weight.time,
  fontFamily: TYPOGRAPHY.family.mono,
  letterSpacing: TYPOGRAPHY.letterSpacing.time,
                    color: textColor,
                    lineHeight: 0,
  py: 0,
      textAlign: 'center',   // ← добавить
}}>
                    {row.Laps || '-'}
                  </Typography>

                   {/* Время */}
                    <Typography sx={{
                      fontSize: '1.1rem',
                      fontWeight: TYPOGRAPHY.weight.gap,
                      fontFamily: TYPOGRAPHY.family.mono,
                      color: textColor,
                      lineHeight: 0,
  py: 0,
                      textAlign: 'center',
                    }}>
                      {row.Time || '-'}
                    </Typography>

                  {/* До лидера */}
                    <Typography sx={{
                      fontSize: '1.1rem',
                      fontWeight: TYPOGRAPHY.weight.gap,
                      fontFamily: TYPOGRAPHY.family.mono,
                      color: textColor,
                      lineHeight: 0,
  py: 0,
                      textAlign: 'center',
                    }}>
                      {row.Gap || '-'}
                    </Typography>

                    {/* Интервал */}
                    <Typography sx={{
                      fontSize: '1.1rem',
                      fontWeight: TYPOGRAPHY.weight.gap,
                      fontFamily: TYPOGRAPHY.family.mono,
                      color: textColor,
                      lineHeight: 0,
  py: 0,
                      textAlign: 'center',
                    }}>
                      {row.Int || '-'}
                    </Typography>

                  {/* Очки */}
                  <Typography sx={{
                    fontSize: '1.1rem',
  fontWeight: TYPOGRAPHY.weight.time,
  fontFamily: TYPOGRAPHY.family.mono,
  letterSpacing: TYPOGRAPHY.letterSpacing.time,
                    color: textColor,
                    lineHeight: 0,
  py: 0,
  textAlign: 'right',
                  }}>
                    {row.Pts || '0'}
                  </Typography>
                </Box>
              );
            })}
          </Box>
        )}

        <Box sx={{ mt: 1.5, pt: 1, borderTop: '1px solid #ececec', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography sx={{ color: '#aaa', fontSize: '0.45rem', fontFamily: TYPOGRAPHY.family.primary }}>
            F1Party Dashboard
          </Typography>
          <Typography sx={{ color: '#aaa', fontSize: '0.45rem', fontFamily: TYPOGRAPHY.family.primary }}>
            Generated by F1 Telemetry
          </Typography>
        </Box>
      </Paper>
    </Box>
  );
};

export default RaceResultTable;