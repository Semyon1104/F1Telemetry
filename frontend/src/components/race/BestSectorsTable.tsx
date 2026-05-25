// src/components/race/BestSectorsTable.tsx
import React, { useState, useEffect, useRef } from 'react';
import {
  Box,
  Paper,
  Typography,
  CircularProgress,
  Button,
  Grid,
  Switch,
  FormControlLabel,
  Stack,
  ToggleButton,
  ToggleButtonGroup
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import { handleExportPNG } from '../utils/exportUtils';
import { getDriverColor, getTextColor } from '../utils/driverColors';

const TYPOGRAPHY = {
  family: {
    primary: "'Formula1-Regular_web_0'",
    mono: "'Formula1-Bold_web_0', 'JetBrains Mono', monospace",
    accent: "'Formula1-Bold_web_0', 'Titillium Web', sans-serif"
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

interface BestSectorsTableProps {
  raceTitle?: string;
  year?: string;
  sessionType?: string;
  loading?: boolean;
  onRefresh?: () => void;
}

const getDriverCode = (driverName: string): string => {
  if (!driverName) return 'UNK';
  const nameParts = driverName.split(' ');
  const lastName = nameParts[nameParts.length - 1];
  return lastName.slice(0, 3).toUpperCase();
};

const getDriverShortName = (driverName: string): string => {
  if (!driverName) return '';
  const nameParts = driverName.split(' ');
  const lastName = nameParts[nameParts.length - 1];
  return lastName.slice(0, 3).toUpperCase();
};

const formatSectorTime = (time: any): string => {
  if (!time && time !== 0) return '-';
  const timeStr = String(time);
  if (timeStr.includes(':')) return timeStr;
  const seconds = parseFloat(timeStr);
  if (!isNaN(seconds) && seconds < 60) {
    return `0:${seconds.toFixed(3).padStart(6, '0')}`;
  }
  return timeStr;
};

const timeToSeconds = (time: any): number => {
  if (!time || time === '-' || time === null || time === undefined) return 0;

  if (typeof time === 'number') {
    return time;
  }

  const timeStr = String(time);
  if (timeStr === '-') return 0;

  const parts = timeStr.split(':');
  if (parts.length === 2) {
    const minutes = parseInt(parts[0]);
    const seconds = parseFloat(parts[1]);
    if (!isNaN(minutes) && !isNaN(seconds)) {
      return minutes * 60 + seconds;
    }
  }

  const seconds = parseFloat(timeStr);
  return isNaN(seconds) ? 0 : seconds;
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

const BestSectorsTable: React.FC<BestSectorsTableProps> = ({
  raceTitle,
  year,
  sessionType = 'race',
  loading,
  onRefresh
}) => {
  const [sectorData, setSectorData] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const tableRef = useRef<HTMLDivElement>(null);
  const [displayMode, setDisplayMode] = useState<'time' | 'gap'>('time');
  const [gapMode, setGapMode] = useState<'leader' | 'previous'>('leader');

  useEffect(() => {
    const loadData = async () => {
      if (!raceTitle) return;
      setIsLoading(true);
      try {
        const raceKey = encodeURIComponent(raceTitle.split(' - ')[0]);
        const response = await fetch(
          `http://localhost:8000/api/best-sectors/${raceKey}?year=${year}&session=${sessionType}`
        );
        const data = await response.json();
        if (data.status === 'success') {
          setSectorData(data.data);
        }
      } catch (err) {
        console.error('Ошибка загрузки best sectors:', err);
      } finally {
        setIsLoading(false);
      }
    };
    loadData();
  }, [raceTitle, year, sessionType]);

  const onExport = () => handleExportPNG(tableRef, 'best-sectors', undefined, 'Лучшие сектора');

  const sector1Data = sectorData.filter(item => String(item.Sector) === '1');
  const sector2Data = sectorData.filter(item => String(item.Sector) === '2');
  const sector3Data = sectorData.filter(item => String(item.Sector) === '3');

  const getPositionGaps = (sectorDataArr: any[]) => {
    const gaps: { [key: number]: number } = {};
    if (!sectorDataArr || sectorDataArr.length === 0) return gaps;

    const sortedDrivers = [...sectorDataArr].sort((a, b) => (a.Pos || 0) - (b.Pos || 0));

    if (gapMode === 'leader') {
      const leaderTime = timeToSeconds(sortedDrivers[0]?.Time);
      if (leaderTime && leaderTime > 0) {
        for (const driver of sortedDrivers) {
          const driverTime = timeToSeconds(driver.Time);
          if (driver.Pos !== 1 && driverTime && driverTime > 0) {
            gaps[driver.Pos] = driverTime - leaderTime;
          }
        }
      }
    } else {
      let lastValidTime: number | null = null;
      for (let i = 0; i < sortedDrivers.length; i++) {
        const current = sortedDrivers[i];
        const currentTime = timeToSeconds(current.Time);
        if (currentTime === 0) {
          gaps[current.Pos] = 0;
          continue;
        }
        if (i === 0 || lastValidTime === null) {
          gaps[current.Pos] = 0;
          lastValidTime = currentTime;
        } else {
          gaps[current.Pos] = currentTime - lastValidTime;
          lastValidTime = currentTime;
        }
      }
    }
    return gaps;
  };

  const sector1Gaps = getPositionGaps(sector1Data);
  const sector2Gaps = getPositionGaps(sector2Data);
  const sector3Gaps = getPositionGaps(sector3Data);

  const getGapColor = (pos: number, sectorGaps: Record<number, number>): string => {
    const gap = sectorGaps[pos];
    if (!gap) return '#888';
    if (gap > 0) return '#2e7d32';
    if (gap < 0) return '#c62828';
    return '#888';
  };

  const getGapBgColor = (pos: number, sectorGaps: Record<number, number>): string => {
    const gap = sectorGaps[pos];
    if (!gap) return '#f0f0f0';
    if (gap > 0) return '#e8f5e9';
    if (gap < 0) return '#ffebee';
    return '#f0f0f0';
  };

  if (isLoading || loading) {
    return (
      <Paper sx={{ p: 3, textAlign: 'center' }}>
        <CircularProgress />
        <Typography sx={{ mt: 2 }}>Загрузка данных лучших секторов...</Typography>
      </Paper>
    );
  }

  if (!sectorData || sectorData.length === 0) {
    return (
      <Paper sx={{ p: 3, textAlign: 'center' }}>
        <Typography gutterBottom>Нет данных о лучших секторах</Typography>
        {onRefresh && (
          <Button
            variant="contained"
            onClick={onRefresh}
            startIcon={<RefreshIcon />}
            sx={{ mt: 2 }}
          >
            Загрузить
          </Button>
        )}
      </Paper>
    );
  }

  const bestSector1 = sector1Data[0];
  const bestSector2 = sector2Data[0];
  const bestSector3 = sector3Data[0];

  const bestTimes = {
    1: bestSector1?.Time ? parseFloat(bestSector1.Time) : Infinity,
    2: bestSector2?.Time ? parseFloat(bestSector2.Time) : Infinity,
    3: bestSector3?.Time ? parseFloat(bestSector3.Time) : Infinity,
  };
  let bestSectorNum = 1;
  let bestValue = bestTimes[1];
  for (let i = 2; i <= 3; i++) {
    if (bestTimes[i] < bestValue) {
      bestValue = bestTimes[i];
      bestSectorNum = i;
    }
  }

  const bestDriverCode = bestSectorNum === 1 ? getDriverCode(bestSector1?.Driver) :
                         bestSectorNum === 2 ? getDriverCode(bestSector2?.Driver) :
                         getDriverCode(bestSector3?.Driver);
  const bestColor = bestDriverCode ? getDriverColor(bestDriverCode, year || '2026') : '#888';

  // Определяем колонки в зависимости от режима отображения
  const getGridColumns = () => {
    if (displayMode === 'time') {
      return '50px 180px 1fr';
    }
    return '30px 130px 1fr 70px';
  };

  const SectorTable = ({ data, title, sectorGaps }: { data: any[], title: string, sectorGaps: Record<number, number> }) => (
    <Box sx={{ flex: 1, minWidth: 250 }}>
      <Typography variant="subtitle1" sx={{ mb: 1, textAlign: 'center', fontWeight: 700, color: 'black', fontFamily: TYPOGRAPHY.family.accent }}>
        {title}
      </Typography>
      <Box sx={{ bgcolor: '#ffffff', borderRadius: 2, overflow: 'hidden', border: '1px solid #ececec' }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: getGridColumns(), bgcolor: '#fafafa', borderBottom: '1px solid #ececec', px: 2, py: 0.8 }}>
          <Typography sx={{ fontSize: TYPOGRAPHY.size.header, fontWeight: TYPOGRAPHY.weight.header, fontFamily: TYPOGRAPHY.family.accent }}>POS</Typography>
          <Typography sx={{ fontSize: TYPOGRAPHY.size.header, fontWeight: TYPOGRAPHY.weight.header, fontFamily: TYPOGRAPHY.family.accent }}>DRIVER</Typography>
          <Typography sx={{ fontSize: TYPOGRAPHY.size.header, fontWeight: TYPOGRAPHY.weight.header, fontFamily: TYPOGRAPHY.family.accent, textAlign: 'center' }}>TIME</Typography>
          {displayMode === 'gap' && (
            <Typography sx={{ fontSize: TYPOGRAPHY.size.header, fontWeight: TYPOGRAPHY.weight.header, fontFamily: TYPOGRAPHY.family.accent, textAlign: 'center' }}>GAP</Typography>
          )}
        </Box>
        {data.map((row, idx) => {
          const driverCode = getDriverCode(row.Driver);
          const bgColor = getDriverColor(driverCode, year || '2026');
          const textColor = getTextColor(bgColor);
          const isBest = idx === 0;
          const gap = sectorGaps[row.Pos];

          return (
            <Box key={idx} sx={{
              display: 'grid',
              gridTemplateColumns: getGridColumns(),
              alignItems: 'center',
              px: 2,
              py: 0.6,
              borderBottom: idx === data.length - 1 ? 'none' : '1px solid black',
              background: `linear-gradient(90deg, ${bgColor}cc 0%, ${bgColor} 60%, ${bgColor} 60%, ${bgColor}ff 100%)`,
            }}>
              <Typography sx={{ fontWeight: isBest ? 'bold' : 'normal', color: textColor, fontFamily: TYPOGRAPHY.family.primary }}>{row.Pos}</Typography>
              <Typography sx={{ fontWeight: isBest ? 'bold' : 'normal', color: textColor, fontFamily: TYPOGRAPHY.family.primary }}>{getDriverShortName(row.Driver)}</Typography>
              <Typography sx={{ fontWeight: isBest ? 'bold' : 'normal', color: textColor, textAlign: 'center', fontFamily: TYPOGRAPHY.family.primary }}>{formatSectorTime(row.Time)}</Typography>
              {displayMode === 'gap' && (
                <Box sx={{ textAlign: 'center', bgcolor: getGapBgColor(row.Pos, sectorGaps), py: 0.3, borderRadius: 1.5, mx: 0.5 }}>
                  <Typography sx={{
                    fontSize: '0.7rem',
                    fontWeight: TYPOGRAPHY.weight.gap,
                    fontFamily: TYPOGRAPHY.family.mono,
                    color: getGapColor(row.Pos, sectorGaps),

                  }}>
                    {row.Pos === 1 ? '—' : (gap ? formatGap(gap) : '-')}
                  </Typography>
                </Box>
              )}
            </Box>
          );
        })}
      </Box>
    </Box>
  );

  return (
    <Box>

        {/* Панель управления */}
        <Box sx={{ mb: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <ToggleButtonGroup
            value={displayMode}
            exclusive
            onChange={(_, val) => val && setDisplayMode(val)}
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
            <ToggleButton value="time">ВРЕМЯ</ToggleButton>
            <ToggleButton value="gap">ИНТЕРВАЛ</ToggleButton>
          </ToggleButtonGroup>

          {displayMode === 'gap' && (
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
        </Box>

        <Box sx={{ display: 'flex', gap: 3, justifyContent: 'center', flexWrap: 'wrap' }}>
          <SectorTable data={sector1Data} title="SECTOR 1" sectorGaps={sector1Gaps} />
          <SectorTable data={sector2Data} title="SECTOR 2" sectorGaps={sector2Gaps} />
          <SectorTable data={sector3Data} title="SECTOR 3" sectorGaps={sector3Gaps} />
        </Box>

        <Box sx={{ mt: 2, pt: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography sx={{ color: '#aaa', fontSize: '0.5rem', fontFamily: TYPOGRAPHY.family.primary }}>
            F1Party Dashboard
          </Typography>
        </Box>
    </Box>
  );
};

export default BestSectorsTable;