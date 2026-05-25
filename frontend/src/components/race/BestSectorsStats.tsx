// src/components/race/BestSectorsStats.tsx
import React, { useState, useEffect, useMemo } from 'react';
import {
  Box,
  Typography,
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  useMediaQuery,
  useTheme,
} from '@mui/material';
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

interface BestSectorsStatsProps {
  raceTitle?: string;
  year?: string;
  sessionType?: string;
  selectedDrivers?: string[];
  dataSource: 'race' | 'qualifying';
  isLoading?: boolean;
}

const timeToSeconds = (timeVal: string | number | null | undefined): number | null => {
  if (timeVal === undefined || timeVal === null || timeVal === '') return null;
  if (typeof timeVal === 'number') return timeVal;
  const timeStr = String(timeVal).trim();
  if (timeStr === '-' || timeStr === '' || timeStr === 'INCOMPLETE') return null;
  const clean = timeStr.replace(/[^0-9:.]/g, '');
  const parts = clean.split(':');
  if (parts.length === 2) {
    const minutes = parseFloat(parts[0]);
    const seconds = parseFloat(parts[1]);
    if (!isNaN(minutes) && !isNaN(seconds)) return minutes * 60 + seconds;
  }
  const seconds = parseFloat(clean);
  return isNaN(seconds) ? null : seconds;
};

const driverCodeToFullName: Record<string, string> = {
  'VER': 'Max VERSTAPPEN',
  'NOR': 'Lando NORRIS',
  'ANT': 'Kimi ANTONELLI',
  'RUS': 'George RUSSELL',
  'HAM': 'Lewis HAMILTON',
  'LEC': 'Charles LECLERC',
  'SAI': 'Carlos SAINZ',
  'PER': 'Sergio PEREZ',
  'ALO': 'Fernando ALONSO',
  'STR': 'Lance STROLL',
  'TSU': 'Yuki TSUNODA',
  'RIC': 'Daniel RICCIARDO',
  'HUL': 'Nico HULKENBERG',
  'MAG': 'Kevin MAGNUSSEN',
  'BOT': 'Valtteri BOTTAS',
  'ZHO': 'Guanyu ZHOU',
  'ALB': 'Alexander ALBON',
  'SAR': 'Logan SARGEANT',
  'GAS': 'Pierre GASLY',
  'OCO': 'Esteban OCON',
  'PIA': 'Oscar PIASTRI',
  'LAW': 'Liam LAWSON',
  'BEA': 'Oliver BEARMAN',
  'COL': 'Franco COLAPINTO',
  'BOR': 'Gabriel BORTOLETO',
  'LIN': 'Arvid LINDBLAD',
  'HAD': 'Isack HADJAR',
};

const fullNameToCode: Record<string, string> = Object.fromEntries(
  Object.entries(driverCodeToFullName).map(([code, name]) => [name, code])
);

const BestSectorsStats: React.FC<BestSectorsStatsProps> = ({
  raceTitle,
  year,
  sessionType,
  selectedDrivers = [],
  dataSource,
  isLoading: externalLoading,
}) => {
  const [sectorData, setSectorData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const getCsvUrl = () => {
    if (!raceTitle || !year) return null;
    const raceKey = encodeURIComponent(raceTitle.split(' - ')[0]);
    let apiSession = sessionType;
    if (dataSource === 'qualifying') {
      if (sessionType === 'race') apiSession = 'qualifying';
      else if (sessionType === 'sprint') apiSession = 'sprint_qualifying';
    }
    return `http://localhost:8000/api/sector-analysis/${raceKey}?year=${year}&session=${apiSession}`;
  };

  useEffect(() => {
    const loadData = async () => {
      const url = getCsvUrl();
      if (!url) return;
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const json = await response.json();
        if (json.status === 'success' && Array.isArray(json.data)) {
          setSectorData(json.data);
        } else {
          setSectorData([]);
        }
      } catch (err) {
        console.error('Error loading sector analysis:', err);
        setError('Не удалось загрузить данные секторов');
        setSectorData([]);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [raceTitle, year, sessionType, dataSource]);

  const dominationStats = useMemo(() => {
    if (!sectorData.length || !selectedDrivers.length) return [];

    const selectedFullNames = selectedDrivers
      .map(code => driverCodeToFullName[code])
      .filter(Boolean);

    const filteredData = sectorData.filter(row => {
      const driverName = row.Driver;
      return driverName && selectedFullNames.includes(driverName);
    });

    if (filteredData.length === 0) return [];

    const driversData: Record<string, Map<number, { s1: number | null; s2: number | null; s3: number | null; lapTime: number | null }>> = {};

    for (const row of filteredData) {
      const fullName = row.Driver;
      const driverCode = fullNameToCode[fullName];
      if (!driverCode) continue;
      const lapNum = parseInt(row.Lap, 10);
      if (isNaN(lapNum)) continue;
      if (!driversData[driverCode]) driversData[driverCode] = new Map();
      const s1 = timeToSeconds(row.Col_1);
      const s2 = timeToSeconds(row.Col_3);
      const s3 = timeToSeconds(row.Col_5);
      const lapTime = timeToSeconds(row.Col_7);
      driversData[driverCode].set(lapNum, { s1, s2, s3, lapTime });
    }

    const allLaps = new Set<number>();
    for (const driverCode in driversData) {
      for (const lap of driversData[driverCode].keys()) allLaps.add(lap);
    }
    const totalLaps = allLaps.size;
    if (totalLaps === 0) return [];

    const wins: Record<string, { s1: number; s2: number; s3: number; lap: number }> = {};
    for (const driverCode of selectedDrivers) {
      wins[driverCode] = { s1: 0, s2: 0, s3: 0, lap: 0 };
    }

    for (const lap of allLaps) {
      const s1Times: { code: string; time: number }[] = [];
      const s2Times: { code: string; time: number }[] = [];
      const s3Times: { code: string; time: number }[] = [];
      const lapTimes: { code: string; time: number }[] = [];

      for (const driverCode of selectedDrivers) {
        const data = driversData[driverCode]?.get(lap);
        if (data) {
          if (data.s1 !== null) s1Times.push({ code: driverCode, time: data.s1 });
          if (data.s2 !== null) s2Times.push({ code: driverCode, time: data.s2 });
          if (data.s3 !== null) s3Times.push({ code: driverCode, time: data.s3 });
          if (data.lapTime !== null) lapTimes.push({ code: driverCode, time: data.lapTime });
        }
      }

      if (s1Times.length > 0) {
        const min = Math.min(...s1Times.map(t => t.time));
        s1Times.filter(t => t.time === min).forEach(t => wins[t.code].s1++);
      }
      if (s2Times.length > 0) {
        const min = Math.min(...s2Times.map(t => t.time));
        s2Times.filter(t => t.time === min).forEach(t => wins[t.code].s2++);
      }
      if (s3Times.length > 0) {
        const min = Math.min(...s3Times.map(t => t.time));
        s3Times.filter(t => t.time === min).forEach(t => wins[t.code].s3++);
      }
      if (lapTimes.length > 0) {
        const min = Math.min(...lapTimes.map(t => t.time));
        lapTimes.filter(t => t.time === min).forEach(t => wins[t.code].lap++);
      }
    }

    const result = selectedDrivers.map(code => {
      const s1p = (wins[code].s1 / totalLaps) * 100;
      const s2p = (wins[code].s2 / totalLaps) * 100;
      const s3p = (wins[code].s3 / totalLaps) * 100;
      const lapp = (wins[code].lap / totalLaps) * 100;
      return {
        driverCode: code,
        s1: s1p,
        s2: s2p,
        s3: s3p,
        lap: lapp,
        s1Formatted: s1p.toFixed(1),
        s2Formatted: s2p.toFixed(1),
        s3Formatted: s3p.toFixed(1),
        lapFormatted: lapp.toFixed(1),
      };
    });
    result.sort((a, b) => b.lap - a.lap);
    return result;
  }, [sectorData, selectedDrivers]);

  // Таблица "BEST DOMINATION" (лучший процент каждого гонщика, без нулевых)
  const bestDomination = useMemo(() => {
    if (!dominationStats.length) return [];
    return dominationStats
      .map(row => {
        const entries = [
          { name: 'SECTOR 1', value: row.s1 },
          { name: 'SECTOR 2', value: row.s2 },
          { name: 'SECTOR 3', value: row.s3 },
          { name: 'TOTAL TIME', value: row.lap },
        ];
        const best = entries.reduce((max, curr) => (curr.value > max.value ? curr : max), entries[0]);
        if (best.value <= 0) return null;
        return {
          driverCode: row.driverCode,
          bestName: best.name,
          bestValue: best.value,
          bestFormatted: best.value.toFixed(1),
        };
      })
      .filter(Boolean);
  }, [dominationStats]);

  // Таблица "BEST DOMINATOR" (лучший гонщик по каждой метрике)
  const bestPerMetric = useMemo(() => {
    if (!dominationStats.length) return [];
    const metrics = [
      { key: 's1', label: 'SECTOR 1' },
      { key: 's2', label: 'SECTOR 2' },
      { key: 's3', label: 'SECTOR 3' },
      { key: 'lap', label: 'LAP TIME' },
    ];
    return metrics.map(metric => {
      let bestDriver = null;
      let bestValue = -1;
      for (const row of dominationStats) {
        const value = row[metric.key];
        if (value > bestValue) {
          bestValue = value;
          bestDriver = row.driverCode;
        }
      }
      return {
        metric: metric.label,
        driverCode: bestDriver,
        value: bestValue,
        formatted: bestValue.toFixed(1),
      };
    });
  }, [dominationStats]);

  // Компонент таблицы для унификации
  const renderTable = (
    title: string | null,
    headers: string[],
    rows: { cells: React.ReactNode[]; driverCode?: string }[],
    alignRight: boolean[] = []
  ) => (
    <TableContainer component={Paper} sx={{ bgcolor: '#cfcfcf', borderRadius: 2, overflow: 'hidden', height: '100%' }}>
      {title && (
        <Box sx={{ bgcolor: '#1a1a1a', py: 0.8, px: 2 }}>
          <Typography sx={{ color: '#fff', fontWeight: TYPOGRAPHY.weight.header, fontSize: TYPOGRAPHY.size.header, fontFamily: TYPOGRAPHY.family.accent }}>
            {title}
          </Typography>
        </Box>
      )}
      <Table size="small">
        <TableHead>
          <TableRow sx={{ bgcolor: '#1a1a1a' }}>
            {headers.map((h, idx) => (
              <TableCell
                key={idx}
                align={alignRight[idx] ? 'right' : 'left'}
                sx={{ color: '#fff', fontWeight: TYPOGRAPHY.weight.header, fontSize: TYPOGRAPHY.size.header, fontFamily: TYPOGRAPHY.family.accent, letterSpacing: TYPOGRAPHY.letterSpacing.header }}
              >
                {h}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row, idx) => {
            const bgColor = row.driverCode ? getDriverColor(row.driverCode, year || '2026') : '#cfcfcf';
            const textColor = getTextColor(bgColor);
            return (
              <TableRow
                key={idx}
                sx={{
                  background: row.driverCode ? `linear-gradient(90deg, ${bgColor}cc 0%, ${bgColor} 60%, ${bgColor} 60%, ${bgColor}ff 100%)` : '#cfcfcf',
                  '&:last-child td, &:last-child th': { border: 0 },
                }}
              >
                {row.cells.map((cell, i) => (
                  <TableCell
                    key={i}
                    align={alignRight[i] ? 'right' : 'left'}
                    sx={{ color: textColor, fontSize: TYPOGRAPHY.size.time, fontFamily: TYPOGRAPHY.family.mono, fontWeight: TYPOGRAPHY.weight.time }}
                  >
                    {cell}
                  </TableCell>
                ))}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );

  if (externalLoading || loading) {
    return (
      <Box sx={{ textAlign: 'center', py: 4 }}>
        <CircularProgress />
        <Typography sx={{ fontFamily: TYPOGRAPHY.family.primary, mt: 2 }}>
          Загрузка статистики секторов...
        </Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ textAlign: 'center', py: 4 }}>
        <Typography color="error" sx={{ fontFamily: TYPOGRAPHY.family.primary }}>
          {error}
        </Typography>
      </Box>
    );
  }

  if (!dominationStats.length) {
    return (
      <Box sx={{ textAlign: 'center', py: 4 }}>
        <Typography sx={{ fontFamily: TYPOGRAPHY.family.primary }}>
          Нет данных для выбранных гонщиков.
        </Typography>
        {sectorData.length > 0 && (
          <Typography variant="caption" sx={{ mt: 1, display: 'block', fontFamily: TYPOGRAPHY.family.primary }}>
            Загружено {sectorData.length} записей. Доступные гонщики: {Array.from(new Set(sectorData.map(r => r.Driver))).join(', ')}
          </Typography>
        )}
      </Box>
    );
  }

  // Подготовка данных для трёх таблиц
  const fullTableHeaders = ['DRIVER', 'SECTOR 1 (%)', 'SECTOR 2 (%)', 'SECTOR 3 (%)', 'LAP TIME (%)'];
  const fullTableRows = dominationStats.map(row => ({
    driverCode: row.driverCode,
    cells: [
      row.driverCode,
      `${row.s1Formatted}%`,
      `${row.s2Formatted}%`,
      `${row.s3Formatted}%`,
      `${row.lapFormatted}%`,
    ],
  }));
  const fullAlignRight = [false, true, true, true, true];

  const bestPerMetricHeaders = ['BEST DOMINATOR', 'DRIVER', 'VALUE (%)'];
  const bestPerMetricRows = bestPerMetric.map(m => ({
    driverCode: m.driverCode,
    cells: [m.metric, m.driverCode, `${m.formatted}%`],
  }));
  const bestPerMetricAlign = [false, false, true];

  const bestDominationHeaders = ['DRIVER', 'BEST DOMINATION', 'VALUE (%)'];
  const bestDominationRows = bestDomination.map(d => ({
    driverCode: d.driverCode,
    cells: [d.driverCode, d.bestName, `${d.bestFormatted}%`],
  }));
  const bestDominationAlign = [false, false, true];

  return (
    <Box>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr',
          gap: 3,
        }}
      >
        {/* Левый верхний: полная таблица */}
        <Box sx={{ gridColumn: isMobile ? 'auto' : '1 / 2', gridRow: isMobile ? 'auto' : '1 / 2' }}>
          {renderTable(null, fullTableHeaders, fullTableRows, fullAlignRight)}
        </Box>

        {/* Правый верхний: BEST DOMINATOR */}
        <Box sx={{ gridColumn: isMobile ? 'auto' : '2 / 3', gridRow: isMobile ? 'auto' : '1 / 2' }}>
          {renderTable('BEST DOMINATOR', bestPerMetricHeaders, bestPerMetricRows, bestPerMetricAlign)}
        </Box>

        {/* Левый нижний: пустой (можно оставить для будущего) */}
        <Box sx={{ gridColumn: isMobile ? 'auto' : '1 / 2', gridRow: isMobile ? 'auto' : '2 / 3' }}>
          {/* Пустая ячейка – ничего не отображаем */}
        </Box>

        {/* Правый нижний: BEST DOMINATION (по гонщикам) */}
        <Box sx={{ gridColumn: isMobile ? 'auto' : '2 / 3', gridRow: isMobile ? 'auto' : '2 / 3' }}>
          {renderTable('BEST DOMINATION', bestDominationHeaders, bestDominationRows, bestDominationAlign)}
        </Box>
      </Box>

      {/* Подпись */}
      <Box sx={{ mt: 2, pt: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography sx={{ color: '#aaa', fontSize: '0.5rem', fontFamily: TYPOGRAPHY.family.primary }}>
          F1Party Dashboard
        </Typography>
      </Box>
    </Box>
  );
};

export default BestSectorsStats;