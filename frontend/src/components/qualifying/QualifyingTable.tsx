import React, { useRef, useState } from 'react';
import {
  Box,
  Typography,
  Grid,
  Button,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Switch,
  FormControlLabel,
  Paper
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import Watermark from '../common/Watermark';
import { getDriverColor, getTextColor } from '../utils/driverColors';
import { handleExportPNG } from '../utils/exportUtils';
import { getDriverEmblem } from '../../utils/driverAssets';
import type { DataRow } from '../../types/data';
import { readInteger, readText } from '../../utils/dataRow';

// ============================================================
// 🎨 ЦЕНТРАЛИЗОВАННЫЕ СТИЛИ ШРИФТОВ
// ============================================================
const TYPOGRAPHY = {
  family: {
    primary: "'Formula1-Regular_web_0'",
    mono: "'Formula1-Bold_web_0', 'JetBrains Mono', monospace",
    accent: "'Formula1-Bold_web_0', 'Titillium Web', sans-serif"
  },
  size: {
    header: '0.8rem',
    driver: '0.9rem',
    number: '1rem',
    time: '0.75rem',
    gap: '0.7rem',
    chip: '0.6rem'
  },
  weight: {
    header: 700,
    driver: 700,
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

interface QualifyingDashboardProps {
  data: DataRow[];
  title: string;
  year?: string;
  circuitName?: string;
  date?: string;
}

const getDriverCode = (driverName: string): string => {
  const nameParts = driverName.split(' ');
  const lastName = nameParts[nameParts.length - 1];
  return lastName.slice(0, 3).toUpperCase();
};

const isValidTime = (timeStr: string): boolean => {
  if (!timeStr || timeStr === '-') return false;
  if (timeStr === '') return false;
  const num = parseFloat(timeStr);
  return !isNaN(num);
};

const timeToSeconds = (timeStr: string): number => {
  if (!isValidTime(timeStr)) return 0;
  const parts = timeStr.split(':');
  const minutes = parseInt(parts[0]);
  const seconds = parseFloat(parts[1]);
  return minutes * 60 + seconds;
};

const parseOptionalLapTime = (value: string): number | null =>
  isValidTime(value) ? timeToSeconds(value) : null;

const formatTimeFromSeconds = (seconds: number): string => {
  if (!seconds || seconds === 0) return '-';
  const minutes = Math.floor(seconds / 60);
  const secs = (seconds % 60).toFixed(3);
  return `${minutes}:${secs.padStart(6, '0')}`;
};

const formatTimeForTable = (timeStr: string): string => {
  if (!isValidTime(timeStr)) return '-';
  if (timeStr.includes(':')) {
    return timeStr;
  }
  const seconds = parseFloat(timeStr);
  if (!isNaN(seconds) && seconds < 60) {
    return `0:${seconds.toFixed(3).padStart(6, '0')}`;
  }
  return timeStr;
};

const formatGap = (gap: number): string => {
  if (gap === 0) return '—';
  const absGap = Math.abs(gap);
  if (absGap < 60) {
    return `+${absGap.toFixed(3)}с`;
  }
  const minutes = Math.floor(absGap / 60);
  const seconds = (absGap % 60).toFixed(3);
  return `+${minutes}:${seconds.padStart(6, '0')}`;
};

const QualifyingDashboard: React.FC<QualifyingDashboardProps> = ({
  data,
  title,
  year
}) => {
  const dashboardRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<'table' | 'gap'>('table');
  const [gapMode, setGapMode] = useState<'previous' | 'leader'>('previous');

  // ✅ Функция проверки лучшего времени — теперь ВНУТРИ компонента
  const isBestInSession = (timeStr: string, session: string): boolean => {
    if (!isValidTime(timeStr)) return false;

    const currentTime = timeToSeconds(timeStr);
    const sessionTimes = data
      .map(row => readText(row, `${session}_Time`))
      .filter(isValidTime)
      .map(timeToSeconds);

    if (sessionTimes.length === 0) return false;
    const bestTime = Math.min(...sessionTimes);

    return currentTime === bestTime;
  };

  const getPositionGaps = () => {
    const gaps: { [key: number]: number } = {};

    const sortedDrivers = [...data]
      .map(row => ({
        pos: readInteger(row, 'Pos'),
        driver: readText(row, 'Driver'),
        q1Time: parseOptionalLapTime(readText(row, 'Q1_Time')),
        q2Time: parseOptionalLapTime(readText(row, 'Q2_Time')),
        q3Time: parseOptionalLapTime(readText(row, 'Q3_Time'))
      }))
      .sort((a, b) => a.pos - b.pos);

    if (sortedDrivers.length === 0) return gaps;

    const driversWithBestTime = sortedDrivers.map(driver => ({
      pos: driver.pos,
      driver: driver.driver,
      bestTime: driver.q3Time !== null ? driver.q3Time : (driver.q2Time !== null ? driver.q2Time : driver.q1Time)
    }));

    if (gapMode === 'leader') {
      const leaderTime = driversWithBestTime.find(d => d.pos === 1)?.bestTime;
      if (leaderTime !== undefined && leaderTime !== null) {
        for (const driver of driversWithBestTime) {
          if (driver.bestTime !== null && driver.pos !== 1) {
            gaps[driver.pos] = driver.bestTime - leaderTime;
          }
        }
      }
    } else {
      for (let i = 0; i < driversWithBestTime.length; i++) {
        const current = driversWithBestTime[i];
        if (current.bestTime === null) continue;

        let prevBestTime = null;
        for (let j = i - 1; j >= 0; j--) {
          const prev = driversWithBestTime[j];
          if (prev.bestTime !== null) {
            prevBestTime = prev.bestTime;
            break;
          }
        }

        if (prevBestTime !== null) {
          gaps[current.pos] = current.bestTime - prevBestTime;
        }
      }
    }

    return gaps;
  };

  const positionGaps = getPositionGaps();

  const findBestTime = (session: string): { time: number; driver: string } => {
    const validTimes = data
      .map(row => ({
        time: readText(row, `${session}_Time`),
        driver: readText(row, 'Driver')
      }))
      .filter(item => isValidTime(item.time))
      .map(item => ({ ...item, time: timeToSeconds(item.time) }));

    if (validTimes.length === 0) return { time: 0, driver: '' };
    const best = validTimes.reduce((min, curr) => curr.time < min.time ? curr : min, validTimes[0]);
    return best;
  };

  const bestQ3 = findBestTime('Q3');
  const bestQ2 = findBestTime('Q2');
  const bestQ1 = findBestTime('Q1');

  const onExport = () => handleExportPNG(dashboardRef, 'qualifying-dashboard', undefined, title);

  const getGapColor = (pos: number): string => {
    const gap = positionGaps[pos];
    if (!gap) return '#888';
    if (gap > 0) return '#2e7d32';
    if (gap < 0) return '#c62828';
    return '#888';
  };

  const getGapBgColor = (pos: number): string => {
  const gap = positionGaps[pos];
  if (!gap) return '#f0f0f0';
  if (gap > 0) return '#e8f5e9';   // ← светло-зелёный фон для положительного интервала
  if (gap < 0) return '#ffebee';   // ← светло-красный фон для отрицательного интервала
  return '#f0f0f0';
};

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
        ref={dashboardRef}
        elevation={0}
        sx={{
          bgcolor: '#ffffff',
          borderRadius: 2,
          p: 3,
          position: 'relative',
          fontFamily: TYPOGRAPHY.family.primary,
          border: '1px solid #e8e8e8',
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
        }}
      >
        <Watermark opacity={0.04} color="#000" />

        <Box sx={{ mb: 3, textAlign: 'center' }}>
          <Typography
            variant="h5"
            sx={{
              color: '#1a1a1a',
              fontSize: '1.2rem',
              fontWeight: 800,
              letterSpacing: '-0.02em',
              fontFamily: TYPOGRAPHY.family.accent
            }}
          >
            {title.replace(/ - (sprint_qualifying|qualifying)$/, '')}
          </Typography>
          <Typography sx={{
            color: '#666',
            fontSize: '0.65rem',
            mt: 0.5,
            letterSpacing: '0.3px',
            fontFamily: TYPOGRAPHY.family.primary
          }}>
          </Typography>
        </Box>

        {/* Best times cards */}
        <Grid container spacing={1.5} sx={{ mb: 3 }}>
          <Grid size={4}>
            <Box sx={{ textAlign: 'center', bgcolor: '#fafafa', borderRadius: 2, p: 1, borderTop: '3px solid #e53935' }}>
              <Typography sx={{ color: '#e53935', fontSize: '0.55rem', fontWeight: 700, letterSpacing: '1px', textTransform: 'uppercase', fontFamily: TYPOGRAPHY.family.primary }}>
                BEST Q3
              </Typography>
              <Typography sx={{ color: '#1a1a1a', fontSize: '0.9rem', fontWeight: 700, fontFamily: TYPOGRAPHY.family.mono }}>
                {bestQ3.time ? formatTimeFromSeconds(bestQ3.time) : '-'}
              </Typography>
              <Typography sx={{ color: '#888', fontSize: '0.55rem', fontWeight: 500, fontFamily: TYPOGRAPHY.family.primary }}>
                {bestQ3.driver}
              </Typography>
            </Box>
          </Grid>
          <Grid size={4}>
            <Box sx={{ textAlign: 'center', bgcolor: '#fafafa', borderRadius: 2, p: 1, borderTop: '3px solid #ff9800' }}>
              <Typography sx={{ color: '#ff9800', fontSize: '0.55rem', fontWeight: 700, letterSpacing: '1px', textTransform: 'uppercase', fontFamily: TYPOGRAPHY.family.primary }}>
                BEST Q2
              </Typography>
              <Typography sx={{ color: '#1a1a1a', fontSize: '0.9rem', fontWeight: 700, fontFamily: TYPOGRAPHY.family.mono }}>
                {bestQ2.time ? formatTimeFromSeconds(bestQ2.time) : '-'}
              </Typography>
              <Typography sx={{ color: '#888', fontSize: '0.55rem', fontWeight: 500, fontFamily: TYPOGRAPHY.family.primary }}>
                {bestQ2.driver}
              </Typography>
            </Box>
          </Grid>
          <Grid size={4}>
            <Box sx={{ textAlign: 'center', bgcolor: '#fafafa', borderRadius: 2, p: 1, borderTop: '3px solid #4caf50' }}>
              <Typography sx={{ color: '#4caf50', fontSize: '0.55rem', fontWeight: 700, letterSpacing: '1px', textTransform: 'uppercase', fontFamily: TYPOGRAPHY.family.primary }}>
                BEST Q1
              </Typography>
              <Typography sx={{ color: '#1a1a1a', fontSize: '0.9rem', fontWeight: 700, fontFamily: TYPOGRAPHY.family.mono }}>
                {bestQ1.time ? formatTimeFromSeconds(bestQ1.time) : '-'}
              </Typography>
              <Typography sx={{ color: '#888', fontSize: '0.55rem', fontWeight: 500, fontFamily: TYPOGRAPHY.family.primary }}>
                {bestQ1.driver}
              </Typography>
            </Box>
          </Grid>
        </Grid>

        {/* Controls */}
        <Box sx={{ mb: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography sx={{
            color: '#1a1a1a',
            fontSize: TYPOGRAPHY.size.header,
            fontWeight: TYPOGRAPHY.weight.header,
            letterSpacing: TYPOGRAPHY.letterSpacing.header,
            fontFamily: TYPOGRAPHY.family.primary
          }}>
          </Typography>

          <Stack direction="row" spacing={1.5} alignItems="center">
            <ToggleButtonGroup
              value={viewMode}
              exclusive
              onChange={(_, val) => val && setViewMode(val)}
              size="small"
              sx={{
                bgcolor: '#f5f5f5',
                borderRadius: 1.5,
                border: '1px solid #e0e0e0',
                '& .MuiToggleButton-root': {
                  fontSize: '0.6rem',
                  fontWeight: 600,
                  letterSpacing: '0.3px',
                  px: 1.2,
                  py: 0.3,
                  color: '#888',
                  border: 'none',
                  textTransform: 'none',
                  fontFamily: TYPOGRAPHY.family.primary,
                  '&.Mui-selected': {
                    bgcolor: '#1a1a1a',
                    color: '#ffffff',
                    '&:hover': { bgcolor: '#333' }
                  },
                  '&:hover': { bgcolor: '#e8e8e8' }
                }
              }}
            >
              <ToggleButton value="table">ВРЕМЯ</ToggleButton>
              <ToggleButton value="gap">ИНТЕРВАЛ</ToggleButton>
            </ToggleButtonGroup>

            {viewMode === 'gap' && (
              <FormControlLabel
                control={
                  <Switch
                    checked={gapMode === 'leader'}
                    onChange={(e) => setGapMode(e.target.checked ? 'leader' : 'previous')}
                    size="small"
                    sx={{
                      '& .MuiSwitch-switchBase.Mui-checked': { color: '#1a1a1a' },
                      '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { bgcolor: '#1a1a1a' },
                      '& .MuiSwitch-track': { bgcolor: '#ccc' }
                    }}
                  />
                }
                label="ОТ ЛИДЕРА"
                sx={{
                  '& .MuiFormControlLabel-label': {
                    fontSize: '0.6rem',
                    fontWeight: 600,
                    letterSpacing: '0.3px',
                    color: '#666',
                    fontFamily: TYPOGRAPHY.family.primary
                  }
                }}
              />
            )}
          </Stack>
        </Box>

        {/* Table */}
        <Box sx={{ bgcolor: '#ffffff', borderRadius: 2, overflow: 'hidden', border: '1px solid #ececec' }}>
          {/* Заголовки */}
          <Box sx={{ display: 'grid', gridTemplateColumns: viewMode === 'gap' ? '30px 80px 250px 1fr 100px 100px 100px 110px' : '60px 50px 250px 1fr 100px 100px 100px', bgcolor: '#fafafa', borderBottom: '1px solid #ececec', px: 2, py: 0.8 }}>
            <Typography sx={{ fontSize: TYPOGRAPHY.size.header, fontWeight: TYPOGRAPHY.weight.header, fontFamily: TYPOGRAPHY.family.primary, letterSpacing: TYPOGRAPHY.letterSpacing.header, color: 'black' }}>POS</Typography>
            <Typography sx={{ fontSize: TYPOGRAPHY.size.header, fontWeight: TYPOGRAPHY.weight.header, fontFamily: TYPOGRAPHY.family.primary, letterSpacing: TYPOGRAPHY.letterSpacing.header, color: 'black' }}>No</Typography>
            <Typography sx={{ fontSize: TYPOGRAPHY.size.header, fontWeight: TYPOGRAPHY.weight.header, fontFamily: TYPOGRAPHY.family.primary, letterSpacing: TYPOGRAPHY.letterSpacing.header, color: 'black' }}>DRIVER</Typography>
            <Typography> </Typography>
            <Typography sx={{ fontSize: TYPOGRAPHY.size.header, fontWeight: TYPOGRAPHY.weight.header, fontFamily: TYPOGRAPHY.family.primary, letterSpacing: TYPOGRAPHY.letterSpacing.header, color: 'black' }}>Q1</Typography>
            <Typography sx={{ fontSize: TYPOGRAPHY.size.header, fontWeight: TYPOGRAPHY.weight.header, fontFamily: TYPOGRAPHY.family.primary, letterSpacing: TYPOGRAPHY.letterSpacing.header, color: 'black' }}>Q2</Typography>
            <Typography sx={{ fontSize: TYPOGRAPHY.size.header, fontWeight: TYPOGRAPHY.weight.header, fontFamily: TYPOGRAPHY.family.primary, letterSpacing: TYPOGRAPHY.letterSpacing.header, color: 'black' }}>Q3</Typography>
            {viewMode === 'gap' && <Typography sx={{ fontSize: TYPOGRAPHY.size.header, fontWeight: TYPOGRAPHY.weight.header, fontFamily: TYPOGRAPHY.family.primary, letterSpacing: TYPOGRAPHY.letterSpacing.header, color: 'black', textAlign: 'center' }}>INT</Typography>}
          </Box>

          {/* Строки данных */}
{data.map((row, idx) => {
  const driverCode = getDriverCode(readText(row, 'Driver'));
  const bgColor = getDriverColor(driverCode, year);
  const textColor = getTextColor(bgColor);
  const pos = readInteger(row, 'Pos');
  const isPodium = pos <= 3;
  const q1Time = readText(row, 'Q1_Time');
  const q2Time = readText(row, 'Q2_Time');
  const q3Time = readText(row, 'Q3_Time');
  const hasQ1 = isValidTime(q1Time);
  const hasQ2 = isValidTime(q2Time);
  const hasQ3 = isValidTime(q3Time);
  const gap = positionGaps[pos];
  const hasGap = gap !== undefined && pos !== 1;

  return (
    <Box key={idx} sx={{
      display: 'grid',
      gridTemplateColumns: viewMode === 'gap' ? '30px 150px 250px 1fr 100px 100px 100px 110px' : '30px 150px 250px 1fr 100px 100px 100px',
      alignItems: 'center',
      px: 2,
      py: 0.6,
      borderBottom: '1px solid black',
      background: `linear-gradient(90deg, ${bgColor}cc 0%, ${bgColor} 60%, ${bgColor} 60%, ${bgColor}ff 100%)`,
      //'& > *': { outline: '1px solid rgba(255,0,0,0.5)' }

    }}>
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
  {pos}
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
  {readText(row, 'No')}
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
  {readText(row, 'Driver')}
</Typography>

{/* Эмблема - исправлено как в RaceResultTable */}
<Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
  <Box
    component="img"
    src={getDriverEmblem(driverCode)}
    sx={{
      height: 24,
      width: 'auto',
      objectFit: 'contain',
    }}
  />
</Box>

     {/* Q1 */}
<Typography sx={{
  fontSize: '1.1rem',
  fontWeight: TYPOGRAPHY.weight.time,
  fontFamily: TYPOGRAPHY.family.mono,
  letterSpacing: TYPOGRAPHY.letterSpacing.time,
  color: hasQ1 ? (isBestInSession(q1Time, 'Q1') ? '#9c27b0' : textColor) : '#ccc',
  lineHeight: 0,
  py: 0,
  textAlign: 'right',   // ← добавить
}}>
  {hasQ1 ? formatTimeForTable(q1Time) : '-'}
</Typography>

{/* Q2 */}
<Typography sx={{
  fontSize: '1.1rem',
  fontWeight: TYPOGRAPHY.weight.time,
  fontFamily: TYPOGRAPHY.family.mono,
  letterSpacing: TYPOGRAPHY.letterSpacing.time,
  color: hasQ2 ? (isBestInSession(q2Time, 'Q2') ? '#9c27b0' : textColor) : '#ccc',
  lineHeight: 0,
  py: 0,
  textAlign: 'right',   // ← добавить
}}>
  {hasQ2 ? formatTimeForTable(q2Time) : '-'}
</Typography>

{/* Q3 */}
<Typography sx={{
  fontSize: '1.1rem',
  fontWeight: TYPOGRAPHY.weight.time,
  fontFamily: TYPOGRAPHY.family.mono,
  letterSpacing: TYPOGRAPHY.letterSpacing.time,
  color: hasQ3 ? (isBestInSession(q3Time, 'Q3') ? '#9c27b0' : (isPodium ? '#ffd700' : textColor)) : '#ccc',
  lineHeight: 0,
  py: 0,
  textAlign: 'right',   // ← добавить
}}>
  {hasQ3 ? formatTimeForTable(q3Time) : '-'}
</Typography>

      {/* Интервал */}
      {viewMode === 'gap' && (
        <Box sx={{ textAlign: 'center', bgcolor: getGapBgColor(pos), py: 0.3, borderRadius: 1.5, mx: 1 }}>
          <Typography sx={{
            fontSize: '0.9rem',
            fontWeight: TYPOGRAPHY.weight.gap,
            fontFamily: TYPOGRAPHY.family.mono,
            letterSpacing: TYPOGRAPHY.letterSpacing.gap,
            color: getGapColor(pos),
        lineHeight: 1,            // ← уменьшаем межстрочный интервал
  py: 0,
          }}>
            {pos === 1 ? '—' : (hasGap ? formatGap(gap) : '-')}
          </Typography>
        </Box>
      )}
    </Box>
  );
})}
        </Box>

        {/* Footer */}
        <Box sx={{ mt: 2, pt: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography sx={{ color: '#aaa', fontSize: '0.5rem', fontFamily: TYPOGRAPHY.family.primary }}>
            F1Party Dashboard
          </Typography>
          <Typography sx={{ color: '#aaa', fontSize: '0.5rem', fontFamily: TYPOGRAPHY.family.primary }}>
            Generated by F1 Telemetry
          </Typography>
        </Box>
      </Paper>
    </Box>
  );
};

export default QualifyingDashboard;