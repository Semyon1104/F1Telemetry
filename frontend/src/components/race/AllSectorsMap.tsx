// src/components/race/AllSectorsMap.tsx
import { API_BASE_URL } from '../../services/api';
import React, { useState, useEffect, useMemo } from 'react';
import { Box, CircularProgress, Typography } from '@mui/material';
import { getDriverColor, getTextColor } from '../utils/driverColors';
import type { DataRow } from '../../types/data';
import { readInteger, readText } from '../../utils/dataRow';

type SectorNumber = 1 | 2 | 3;
interface DriverPercentage {
  driver: string;
  s1: number;
  s2: number;
  s3: number;
  s1Formatted: string;
  s2Formatted: string;
  s3Formatted: string;
}

interface SectorAssignment {
  colors: Record<SectorNumber, string> | null;
  dominantDriversPerSector: Record<SectorNumber, string | null>;
  driversWithBorder: string[];
  sectorPercentages: Record<SectorNumber, number>;
  allDriversPercentages: DriverPercentage[];
}

const EMPTY_SECTOR_ASSIGNMENT: SectorAssignment = {
  colors: null,
  dominantDriversPerSector: { 1: null, 2: null, 3: null },
  driversWithBorder: [],
  sectorPercentages: { 1: 0, 2: 0, 3: 0 },
  allDriversPercentages: [],
};

interface AllSectorsMapProps {
  raceTitle?: string;
  year?: string;
  sessionType?: string;
  selectedDrivers?: string[];
  dataSource: 'race' | 'qualifying';
  isLoading?: boolean;
}

// Маппинг кодов гонщиков к полным именам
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

// Функция для конвертации времени в секунды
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

const getTrackFileName = (raceTitle: string): string => {
  if (!raceTitle) return 'default';
  const title = raceTitle.toLowerCase();

  if (title.includes('australia')) return 'australia';
  if (title.includes('china')) return 'china';
  if (title.includes('japan')) return 'japan';
  if (title.includes('bahrain')) return 'bahrain';
  if (title.includes('saudi')) return 'jeddah';
  if (title.includes('miami')) return 'usa_miami';
  if (title.includes('usa') && title.includes('austin')) return 'usa_austin';
  if (title.includes('vegas')) return 'las_vegas';
  if (title.includes('monza')) return 'italy_monza';
  if (title.includes('monaco')) return 'monaco';
  if (title.includes('barcelona')) return 'spain_barcelona';
  if (title.includes('madrid')) return 'spain_madrid';
  if (title.includes('canada')) return 'canada';
  if (title.includes('austria')) return 'austria';
  if (title.includes('silverstone')) return 'great_britain';
  if (title.includes('spa')) return 'belgium';
  if (title.includes('hungary')) return 'hungary';
  if (title.includes('netherlands')) return 'netherlands';
  if (title.includes('azerbaijan')) return 'azerbaijan';
  if (title.includes('singapore')) return 'singapore';
  if (title.includes('mexico')) return 'mexico';
  if (title.includes('brazil')) return 'brazil';
  if (title.includes('qatar')) return 'qatar';
  if (title.includes('abu dhabi')) return 'abu_dhabi';

  return 'default';
};

// Функция раскраски секторов
const highlightSector = (svgContent: string, sectorColors: {1: string, 2: string, 3: string}, driversWithBorder: string[], dominantDriversPerSector: {1: string | null, 2: string | null, 3: string | null}): string => {
  if (!svgContent) return '';

  const parser = new DOMParser();
  const doc = parser.parseFromString(svgContent, 'image/svg+xml');

  const parserError = doc.querySelector('parsererror');
  if (parserError) return svgContent;

  const sectorBaseIds: Record<number, string> = { 1: 'one', 2: 'two', 3: 'three' };

  for (let sector = 1; sector <= 3; sector++) {
    const baseId = sectorBaseIds[sector];
    const sectorColor = sectorColors[sector as 1|2|3];
    const driverOnSector = dominantDriversPerSector[sector as 1|2|3];
    const hasBorder = driverOnSector && driversWithBorder.includes(driverOnSector);

    const allPaths = doc.querySelectorAll(`[id^="${baseId}"]`);

    if (allPaths.length === 0) {
      console.warn(`No paths found for sector ${sector} with base id "${baseId}"`);
      continue;
    }

    allPaths.forEach((path) => {
      if (sectorColor && sectorColor !== '#919191') {
        if (hasBorder) {
          path.setAttribute('style',
            `fill:${sectorColor};` +
            `stroke:#9b59b6;` +
            `stroke-width:20;` +
            `stroke-linecap:round;` +
            `stroke-linejoin:round;` +
            `stroke-opacity:1;` +
            `fill-opacity:0.8;`
          );
        } else {
          path.setAttribute('style',
            `fill:${sectorColor};` +
            `stroke:${sectorColor};` +
            `stroke-linecap:round;` +
            `stroke-linejoin:round;` +
            `stroke-opacity:1;` +
            `fill-opacity:0.8`
          );
        }
      } else {
        path.setAttribute('style',
          `fill:#919191;` +
          `stroke:#919191;` +
          `stroke-width:45;` +
          `stroke-linecap:round;` +
          `stroke-linejoin:round;` +
          `stroke-opacity:0.5;` +
          `fill-opacity:0.3`
        );
      }
    });
  }

  return new XMLSerializer().serializeToString(doc);
};

const AllSectorsMap: React.FC<AllSectorsMapProps> = ({
  raceTitle,
  year,
  sessionType,
  selectedDrivers = [],
  dataSource,
  isLoading: externalLoading = false
}) => {
  const [sectorData, setSectorData] = useState<DataRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [trackSvg, setTrackSvg] = useState<string>('');
  const [svgError, setSvgError] = useState(false);

  // Загрузка данных секторов
  useEffect(() => {
    const loadData = async () => {
      if (!raceTitle || !year || !selectedDrivers.length) return;

      const raceKey = encodeURIComponent(raceTitle.split(' - ')[0]);
      let apiSession = sessionType;
      if (dataSource === 'qualifying') {
        if (sessionType === 'race') apiSession = 'qualifying';
        else if (sessionType === 'sprint') apiSession = 'sprint_qualifying';
      }

      const url = `${API_BASE_URL}/api/sector-analysis/${raceKey}?year=${year}&session=${apiSession}`;

      setLoading(true);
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
        setSectorData([]);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [raceTitle, year, sessionType, dataSource, selectedDrivers.length]);

  // Загрузка SVG трассы
  useEffect(() => {
    const loadTrackSvg = async () => {
      if (!raceTitle) return;
      const trackName = getTrackFileName(raceTitle);
      setSvgError(false);

      try {
        const response = await fetch(`/tracks/${trackName}.svg`);
        if (response.ok) {
          let svgText = await response.text();
          svgText = svgText.replace(/<\?xml[^?]*\?>/, '');
          svgText = svgText.replace(/\s+width="[^"]*"/g, ' ');
          svgText = svgText.replace(/\s+height="[^"]*"/g, ' ');
          svgText = svgText.replace(/\s+preserveAspectRatio="[^"]*"/g, ' ');
          svgText = svgText.replace('<svg', '<svg width="100%" style="height:auto;" preserveAspectRatio="xMidYMid meet"');
          setTrackSvg(svgText);
        } else {
          setSvgError(true);
        }
      } catch (err) {
        console.error('Ошибка загрузки SVG трассы:', err);
        setSvgError(true);
      }
    };
    loadTrackSvg();
  }, [raceTitle]);

  // Вычисляем доминирующих гонщиков на каждом секторе и проценты
  const sectorAssignment = useMemo<SectorAssignment>(() => {
    if (!sectorData.length || !selectedDrivers.length) {
      return EMPTY_SECTOR_ASSIGNMENT;
    }

    const selectedFullNames = selectedDrivers
      .map(code => driverCodeToFullName[code])
      .filter(Boolean);

    const filteredData = sectorData.filter(row => {
      const driverName = readText(row, 'Driver');
      return driverName && selectedFullNames.includes(driverName);
    });

    if (filteredData.length === 0) {
      return EMPTY_SECTOR_ASSIGNMENT;
    }

    // Группируем данные по гонщикам и кругам
    const driversData: Record<string, Map<number, { s1: number | null; s2: number | null; s3: number | null }>> = {};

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
      driversData[driverCode].set(lapNum, { s1, s2, s3 });
    }

    // Собираем все круги
    const allLaps = new Set<number>();
    for (const driverCode in driversData) {
      for (const lap of driversData[driverCode].keys()) allLaps.add(lap);
    }
    const totalLaps = allLaps.size;
    if (totalLaps === 0) return EMPTY_SECTOR_ASSIGNMENT;

    // Подсчитываем победы на каждом секторе
    const wins: Record<string, { s1: number; s2: number; s3: number }> = {};
    for (const driverCode of selectedDrivers) {
      wins[driverCode] = { s1: 0, s2: 0, s3: 0 };
    }

    for (const lap of allLaps) {
      const s1Times: { code: string; time: number }[] = [];
      const s2Times: { code: string; time: number }[] = [];
      const s3Times: { code: string; time: number }[] = [];

      for (const driverCode of selectedDrivers) {
        const data = driversData[driverCode]?.get(lap);
        if (data) {
          if (data.s1 !== null) s1Times.push({ code: driverCode, time: data.s1 });
          if (data.s2 !== null) s2Times.push({ code: driverCode, time: data.s2 });
          if (data.s3 !== null) s3Times.push({ code: driverCode, time: data.s3 });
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
    }

    // Вычисляем проценты для всех гонщиков по каждому сектору
    const allDriversPercentages = selectedDrivers.map(driverCode => {
      const p1 = (wins[driverCode].s1 / totalLaps) * 100;
      const p2 = (wins[driverCode].s2 / totalLaps) * 100;
      const p3 = (wins[driverCode].s3 / totalLaps) * 100;
      return {
        driver: driverCode,
        s1: p1,
        s2: p2,
        s3: p3,
        s1Formatted: p1.toFixed(1),
        s2Formatted: p2.toFixed(1),
        s3Formatted: p3.toFixed(1),
      };
    });

    // Определяем доминирующих гонщиков на каждом секторе
    let bestSector1Driver: string | null = null;
    let bestSector1Percent = -1;
    let bestSector2Driver: string | null = null;
    let bestSector2Percent = -1;
    let bestSector3Driver: string | null = null;
    let bestSector3Percent = -1;

    for (const driverCode of selectedDrivers) {
      const p1 = (wins[driverCode].s1 / totalLaps) * 100;
      const p2 = (wins[driverCode].s2 / totalLaps) * 100;
      const p3 = (wins[driverCode].s3 / totalLaps) * 100;

      if (p1 > bestSector1Percent) {
        bestSector1Percent = p1;
        bestSector1Driver = driverCode;
      }
      if (p2 > bestSector2Percent) {
        bestSector2Percent = p2;
        bestSector2Driver = driverCode;
      }
      if (p3 > bestSector3Percent) {
        bestSector3Percent = p3;
        bestSector3Driver = driverCode;
      }
    }

    const dominantDriversPerSector = {
      1: bestSector1Percent > 0 ? bestSector1Driver : null,
      2: bestSector2Percent > 0 ? bestSector2Driver : null,
      3: bestSector3Percent > 0 ? bestSector3Driver : null,
    };

    const sectorPercentages = {
      1: bestSector1Percent > 0 ? bestSector1Percent : 0,
      2: bestSector2Percent > 0 ? bestSector2Percent : 0,
      3: bestSector3Percent > 0 ? bestSector3Percent : 0,
    };

    const sectorColors = {
      1: bestSector1Driver ? getDriverColor(bestSector1Driver, year || '2026') : '#919191',
      2: bestSector2Driver ? getDriverColor(bestSector2Driver, year || '2026') : '#919191',
      3: bestSector3Driver ? getDriverColor(bestSector3Driver, year || '2026') : '#919191'
    };

    // Собираем всех гонщиков, которые доминируют в секторах
    const driversInSectors = new Set<string>();
    for (let s = 1; s <= 3; s++) {
      const driver = dominantDriversPerSector[s as 1|2|3];
      if (driver) {
        driversInSectors.add(driver);
      }
    }

    // Группируем гонщиков по цвету их команды
    const driversByColor: Record<string, string[]> = {};
    for (const driver of driversInSectors) {
      const color = getDriverColor(driver, year || '2026');
      if (color !== '#919191') {
        if (!driversByColor[color]) {
          driversByColor[color] = [];
        }
        driversByColor[color].push(driver);
      }
    }

    // Определяем, какие гонщики получат кайму
    const driversWithBorder: string[] = [];
    for (const color in driversByColor) {
      const drivers = driversByColor[color];
      if (drivers.length > 1) {
        drivers.sort();
        for (let i = 1; i < drivers.length; i++) {
          driversWithBorder.push(drivers[i]);
        }
      }
    }

    return {
      colors: sectorColors,
      dominantDriversPerSector,
      driversWithBorder,
      sectorPercentages,
      allDriversPercentages
    };
  }, [sectorData, selectedDrivers, year]);

  // Получаем раскрашенный SVG
  const coloredSvg = useMemo(() => {
    if (!trackSvg) return '';
    if (!sectorAssignment.colors) return trackSvg;

    return highlightSector(
      trackSvg,
      sectorAssignment.colors,
      sectorAssignment.driversWithBorder,
      sectorAssignment.dominantDriversPerSector
    );
  }, [trackSvg, sectorAssignment]);

  if (externalLoading || loading) {
    return (
      <Box sx={{ textAlign: 'center', py: 4 }}>
        <CircularProgress />
        <Typography sx={{ mt: 2 }}>Загрузка данных секторов...</Typography>
      </Box>
    );
  }

  if (svgError || !trackSvg) {
    return (
      <Box sx={{ textAlign: 'center', py: 4 }}>
        <Typography>Карта трассы временно недоступна</Typography>
      </Box>
    );
  }

  // Стили для таблицы с выравниванием по центру
  const tableStyles = {
    wrapper: {
      maxWidth: '750px',
      marginRight: 'auto',
      marginTop: '16px',
    },
    header: {
      display: 'grid',
      gridTemplateColumns: '0.5fr 1fr 1fr 1fr',
      gap: '4px',
      bgcolor: '#1a1a1a',
      borderRadius: '8px',
      mb: '2px',
      px: '16px',
      py: '6px',
    },
    headerCell: {
      color: '#fff',
      fontWeight: 700,
      fontSize: '0.7rem',
      fontFamily: "'Formula1-Bold_web_0', 'Titillium Web', sans-serif",
      letterSpacing: '0.5px',
      textAlign: 'center' as const,
    },
    row: {
      display: 'grid',
      gridTemplateColumns: '0.5fr 1fr 1fr 1fr',
      gap: '0px',
      px: '16px',
      py: '5px',
      borderRadius: '8px',
      mb: '2px',
    },
    cell: {
      fontFamily: "'Formula1-Bold_web_0', 'JetBrains Mono', monospace",
      fontSize: '0.75rem',
      fontWeight: 600,
      textAlign: 'center' as const,
    }
  };

  return (
    <Box>
      <Box sx={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        bgcolor: '#cfcfcf',
        borderRadius: 2,
        p: 1,
        overflow: 'auto'
      }}>
        <div
          dangerouslySetInnerHTML={{ __html: coloredSvg }}
          style={{
            width: '100%',
            maxWidth: '1200px',
            height: 'auto',
            margin: '0 auto',
          }}
        />
      </Box>

      {/* Мини-таблица с процентами доминирования */}
      {selectedDrivers.length > 0 && sectorAssignment.allDriversPercentages.length > 0 ? (
        <Box sx={tableStyles.wrapper}>
          <Box sx={tableStyles.header}>
            <Typography sx={tableStyles.headerCell}>DRIVER</Typography>
            <Typography sx={tableStyles.headerCell}>SECTOR 1 (%)</Typography>
            <Typography sx={tableStyles.headerCell}>SECTOR 2 (%)</Typography>
            <Typography sx={tableStyles.headerCell}>SECTOR 3 (%)</Typography>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: '0px' }}>
            {sectorAssignment.allDriversPercentages.map((item) => {
              const bgColor = getDriverColor(item.driver, year || '2026');
              const textColor = getTextColor(bgColor);
              const isDominantOnAnySector =
                sectorAssignment.dominantDriversPerSector[1] === item.driver ||
                sectorAssignment.dominantDriversPerSector[2] === item.driver ||
                sectorAssignment.dominantDriversPerSector[3] === item.driver;

              return (
                <Box
                  key={item.driver}
                  sx={{
                    ...tableStyles.row,
                    bgcolor: bgColor,
                    background: `linear-gradient(90deg, ${bgColor}cc 0%, ${bgColor} 60%, ${bgColor} 60%, ${bgColor}ff 100%)`,
                    border: isDominantOnAnySector ? '2px solid #9b59b6' : 'none',
                  }}
                >
                  <Typography sx={{ ...tableStyles.cell, color: textColor, fontWeight: 700 }}>
                    {item.driver}
                  </Typography>
                  <Typography sx={{ ...tableStyles.cell, color: textColor }}>
                    {item.s1Formatted}%
                  </Typography>
                  <Typography sx={{ ...tableStyles.cell, color: textColor }}>
                    {item.s2Formatted}%
                  </Typography>
                  <Typography sx={{ ...tableStyles.cell, color: textColor }}>
                    {item.s3Formatted}%
                  </Typography>
                </Box>
              );
            })}
          </Box>
        </Box>
      ) : (
        <Box sx={{ textAlign: 'center', mt: 2 }}>
          <Typography variant="caption" sx={{ color: '#666' }}>
            Нет данных для отображения доминирования на секторах
          </Typography>
        </Box>
      )}
    </Box>
  );
};

export default AllSectorsMap;