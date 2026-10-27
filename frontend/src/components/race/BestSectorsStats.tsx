// src/components/race/BestSectorsStats.tsx
import { API_BASE_URL } from '../../services/api';
import React, { useCallback, useState, useEffect, useMemo } from 'react';
import {
  Box,
  Typography,
  CircularProgress,
} from '@mui/material';
import { getDriverColor, getTextColor } from '../utils/driverColors';
import type { DataRow } from '../../types/data';
import { readInteger, readText } from '../../utils/dataRow';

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

interface DominationStat {
  driverCode: string;
  s1: number;
  s2: number;
  s3: number;
  lap: number;
  s1Formatted: string;
  s2Formatted: string;
  s3Formatted: string;
  lapFormatted: string;
}

interface BestSectorsStatsProps {
  raceTitle?: string;
  year?: string;
  sessionType?: string;
  selectedDrivers?: string[];
  dataSource: 'race' | 'qualifying';
  isLoading?: boolean;
}

const timeToSeconds = (timeVal: unknown): number | null => {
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
  const [sectorData, setSectorData] = useState<DataRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getCsvUrl = useCallback(() => {
    if (!raceTitle || !year) return null;
    const raceKey = encodeURIComponent(raceTitle.split(' - ')[0]);
    let apiSession = sessionType;
    if (dataSource === 'qualifying') {
      if (sessionType === 'race') apiSession = 'qualifying';
      else if (sessionType === 'sprint') apiSession = 'sprint_qualifying';
    }
    return `${API_BASE_URL}/api/sector-analysis/${raceKey}?year=${year}&session=${apiSession}`;
  }, [raceTitle, year, sessionType, dataSource]);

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
  }, [getCsvUrl]);

  const dominationStats = useMemo<DominationStat[]>(() => {
    if (!sectorData.length || !selectedDrivers.length) return [];

    const selectedFullNames = selectedDrivers
      .map(code => driverCodeToFullName[code])
      .filter(Boolean);

    const filteredData = sectorData.filter(row => {
      const driverName = readText(row, 'Driver');
      return driverName && selectedFullNames.includes(driverName);
    });

    if (filteredData.length === 0) return [];

    const driversData: Record<string, Map<number, { s1: number | null; s2: number | null; s3: number | null; lapTime: number | null }>> = {};

    for (const row of filteredData) {
      const fullName = readText(row, 'Driver');
      const driverCode = fullNameToCode[fullName];
      if (!driverCode) continue;
      const lapNum = readInteger(row, 'Lap');
      if (lapNum <= 0) continue;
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

  const bestPerMetric = useMemo(() => {
    if (!dominationStats.length) return [];
    const metrics: { key: 's1' | 's2' | 's3' | 'lap'; label: string }[] = [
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

  const getGridTemplate = (headersCount: number): string => {
    if (headersCount === 5) {
      return '0.4fr 0.8fr 0.8fr 0.8fr 0.8fr';
    }
    if (headersCount === 3) {
      return '0.5fr 1fr 0.9fr';
    }
    return `repeat(${headersCount}, 1fr)`;
  };

  const renderTable = (
    headers: string[],
    rows: { cells: React.ReactNode[]; driverCode?: string | null }[]
  ) => {
    const gridTemplate = getGridTemplate(headers.length);
    const gap = 4;

    return (
      <Box sx={{ mb: 3 }}>

        <Box sx={{ maxWidth: '650px', mr: 'auto' }}>
          {/* Заголовки таблицы */}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: gridTemplate,
              gap: `${gap}px`,
              bgcolor: '#1a1a1a',
              borderRadius: 2,
              mb: 1,
              px: 2,
              py: 0.8,
            }}
          >
            {headers.map((h, idx) => (
              <Typography
                key={idx}
                sx={{
                  color: '#fff',
                  fontWeight: TYPOGRAPHY.weight.header,
                  fontSize: TYPOGRAPHY.size.header,
                  fontFamily: TYPOGRAPHY.family.accent,
                  letterSpacing: TYPOGRAPHY.letterSpacing.header,
                  textAlign: 'center',
                }}
              >
                {h}
              </Typography>
            ))}
          </Box>

          {/* Строки данных */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: `${gap}px` }}>
            {rows.map((row, idx) => {
              const bgColor = row.driverCode ? getDriverColor(row.driverCode, year || '2026') : '#cfcfcf';
              const textColor = getTextColor(bgColor);

              return (
                <Box
                  key={idx}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: gridTemplate,
                    gap: `${gap}px`,
                    bgcolor: bgColor,
                    px: 1,
                    py: 1,
                    borderRadius: 2,
                    background: row.driverCode ? `linear-gradient(90deg, ${bgColor}cc 0%, ${bgColor} 60%, ${bgColor} 60%, ${bgColor}ff 100%)` : bgColor,
                  }}
                >
                  {row.cells.map((cell, i) => (
                    <Typography
                      key={i}
                      sx={{
                        color: textColor,
                        fontSize: i === 0 ? TYPOGRAPHY.size.driver : TYPOGRAPHY.size.time,
                        fontFamily: TYPOGRAPHY.family.mono,
                        fontWeight: i === 0 ? TYPOGRAPHY.weight.driver : TYPOGRAPHY.weight.time,
                        textAlign: 'center',
                      }}
                    >
                      {cell}
                    </Typography>
                  ))}
                </Box>
              );
            })}
          </Box>
        </Box>
      </Box>
    );
  };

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
            Загружено {sectorData.length} записей. Доступные гонщики: {Array.from(new Set(sectorData.map(r => readText(r, 'Driver')))).join(', ')}
          </Typography>
        )}
      </Box>
    );
  }

  const fullTableHeaders = ['DRIVER', 'SECTOR 1', 'SECTOR 2', 'SECTOR 3', 'LAP TIME'];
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

  const bestPerMetricHeaders = ['BEST DOMINATOR', 'DRIVER', 'DOMINATION'];
  const bestPerMetricRows = bestPerMetric.map(m => ({
    driverCode: m.driverCode,
    cells: [m.metric, m.driverCode, `${m.formatted}%`],
  }));

  return (
    <Box>
      {renderTable(fullTableHeaders, fullTableRows)}
      {renderTable(bestPerMetricHeaders, bestPerMetricRows)}

      <Box sx={{ mt: 2, pt: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography sx={{ color: '#aaa', fontSize: '0.5rem', fontFamily: TYPOGRAPHY.family.primary }}>
          F1Party Dashboard
        </Typography>
      </Box>
    </Box>
  );
};

export default BestSectorsStats;