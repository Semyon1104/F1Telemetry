// src/components/race/BestSectorsMap.tsx
import React, { useState, useEffect, useMemo } from 'react';
import { Box, CircularProgress, Typography } from '@mui/material';
import { getDriverColor, getTextColor } from '../utils/driverColors';
import type { DataRow } from '../../types/data';
import { readText } from '../../utils/dataRow';

type SectorNumber = 1 | 2 | 3;

interface BestSectorAssignment {
  colors: Record<SectorNumber, string> | null;
  bestDriversPerSector: Record<SectorNumber, string | null>;
  driversWithBorder: string[];
}

const EMPTY_BEST_SECTOR_ASSIGNMENT: BestSectorAssignment = {
  colors: null,
  bestDriversPerSector: { 1: null, 2: null, 3: null },
  driversWithBorder: [],
};

interface BestSectorsMapProps {
  raceTitle?: string;
  year?: string;
  sessionType?: string;
  sectorData?: DataRow[];
  selectedDrivers?: string[];
  isLoading?: boolean;
}

// Маппинг кодов гонщиков к полным именам (как в sectorData)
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
const highlightSector = (svgContent: string, sectorColors: {1: string, 2: string, 3: string}, driversWithBorder: string[], bestDriversPerSector: {1: string | null, 2: string | null, 3: string | null}): string => {
  if (!svgContent) return '';

  const parser = new DOMParser();
  const doc = parser.parseFromString(svgContent, 'image/svg+xml');

  const parserError = doc.querySelector('parsererror');
  if (parserError) return svgContent;

  // Маппинг секторов на базовые ID и поиск всех связанных путей
  const sectorBaseIds: Record<number, string> = { 1: 'one', 2: 'two', 3: 'three' };

  for (let sector = 1; sector <= 3; sector++) {
    const baseId = sectorBaseIds[sector];
    const sectorColor = sectorColors[sector as 1|2|3];
    const driverOnSector = bestDriversPerSector[sector as 1|2|3];
    const hasBorder = driverOnSector && driversWithBorder.includes(driverOnSector);

    // Находим ВСЕ пути, которые начинаются с baseId (one, one_1, one_2, one_3 и т.д.)
    const allPaths = doc.querySelectorAll(`[id^="${baseId}"]`);

    if (allPaths.length === 0) {
      console.warn(`No paths found for sector ${sector} with base id "${baseId}"`);
      continue;
    }

    console.log(`Sector ${sector}: found ${allPaths.length} paths (${Array.from(allPaths).map(p => p.id).join(', ')})`);

    // Применяем стили ко всем найденным путям
    allPaths.forEach((path) => {
      if (sectorColor && sectorColor !== '#919191') {
        if (hasBorder) {
          // Сектор гонщика, который должен быть с каймой
          path.setAttribute('style',
            `fill:${sectorColor};` +
            `stroke:#9b59b6;` +
            `stroke-width:150;` +
            `stroke-linecap:round;` +
            `stroke-linejoin:round;` +
            `stroke-opacity:1;` +
            `fill-opacity:0.8;`
          );
          console.log(`  - ${path.id} has PURPLE border`);
        } else {
          // Обычный сектор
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
        // Серый цвет для неактивных секторов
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

const BestSectorsMap: React.FC<BestSectorsMapProps> = ({
  raceTitle,
  year,
  sectorData = [],
  selectedDrivers = [],
  isLoading = false
}) => {
  const [trackSvg, setTrackSvg] = useState<string>('');
  const [svgError, setSvgError] = useState(false);

  const getDriverCode = (driverName: string): string => {
    if (!driverName) return 'UNK';
    const nameParts = driverName.split(' ');
    const lastName = nameParts[nameParts.length - 1];
    return lastName.slice(0, 3).toUpperCase();
  };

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

  // Конвертируем коды гонщиков в полные имена
  const getFullNamesFromCodes = (codes: string[]): string[] => {
    return codes
      .map(code => driverCodeToFullName[code])
      .filter((name): name is string => name !== undefined);
  };

  // Вычисляем цвета секторов и определяем, какие гонщики получат кайму
  const sectorAssignment = useMemo<BestSectorAssignment>(() => {
    if (!sectorData.length || !selectedDrivers.length) {
      return EMPTY_BEST_SECTOR_ASSIGNMENT;
    }

    const selectedFullNames = getFullNamesFromCodes(selectedDrivers);
    const filteredData = sectorData.filter(item =>
      selectedFullNames.includes(readText(item, 'Driver'))
    );

    const sector1Data = filteredData.filter(s => readText(s, 'Sector') === '1');
    const sector2Data = filteredData.filter(s => readText(s, 'Sector') === '2');
    const sector3Data = filteredData.filter(s => readText(s, 'Sector') === '3');

    const getBestDriver = (sectorDataArr: DataRow[]) => {
      if (!sectorDataArr.length) return null;
      let best = sectorDataArr[0];
      for (let i = 1; i < sectorDataArr.length; i++) {
        const currentTime = Number.parseFloat(readText(sectorDataArr[i], 'Time'));
        const bestTime = Number.parseFloat(readText(best, 'Time'));
        if (currentTime < bestTime) {
          best = sectorDataArr[i];
        }
      }
      return best;
    };

    const best1 = getBestDriver(sector1Data);
    const best2 = getBestDriver(sector2Data);
    const best3 = getBestDriver(sector3Data);

    const bestDriversPerSector = {
      1: best1 ? getDriverCode(readText(best1, 'Driver')) : null,
      2: best2 ? getDriverCode(readText(best2, 'Driver')) : null,
      3: best3 ? getDriverCode(readText(best3, 'Driver')) : null,
    };

    const sectorColors = {
      1: best1 ? getDriverColor(getDriverCode(readText(best1, 'Driver')), year || '2026') : '#919191',
      2: best2 ? getDriverColor(getDriverCode(readText(best2, 'Driver')), year || '2026') : '#919191',
      3: best3 ? getDriverColor(getDriverCode(readText(best3, 'Driver')), year || '2026') : '#919191'
    };

    // Собираем всех гонщиков, которые есть в секторах (уникальные)
    const driversInSectors = new Set<string>();
    for (let s = 1; s <= 3; s++) {
      const driver = bestDriversPerSector[s as 1|2|3];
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
    // Если в цвете несколько гонщиков - выбираем одного (например, с наименьшим кодом) для каймы
    const driversWithBorder: string[] = [];
    for (const color in driversByColor) {
      const drivers = driversByColor[color];
      if (drivers.length > 1) {
        // Сортируем для предсказуемости и берем первого (можно любого)
        drivers.sort();
        // Первый гонщик - без каймы, остальные - с каймой
        for (let i = 1; i < drivers.length; i++) {
          driversWithBorder.push(drivers[i]);
        }
      }
    }

    return {
      colors: sectorColors,
      bestDriversPerSector,
      driversWithBorder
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
      sectorAssignment.bestDriversPerSector
    );
  }, [trackSvg, sectorAssignment.colors, sectorAssignment.driversWithBorder, sectorAssignment.bestDriversPerSector]);

  // Подготовка данных для легенды
  const legendData = useMemo(() => {
    if (!selectedDrivers.length) return [];

    const { bestDriversPerSector, driversWithBorder } = sectorAssignment;

    return selectedDrivers.map(driverCode => {
      const color = getDriverColor(driverCode, year || '2026');
      const textColor = getTextColor(color);

      // Находим сектора, где этот гонщик лучший
      const bestSectors: number[] = [];
      for (let s = 1; s <= 3; s++) {
        if (bestDriversPerSector[s as 1|2|3] === driverCode) {
          bestSectors.push(s);
        }
      }

      const hasPurpleBorder = driversWithBorder.includes(driverCode);

      return {
        driver: driverCode,
        color,
        textColor,
        bestSectors,
        hasPurpleBorder
      };
    });
  }, [selectedDrivers, sectorAssignment, year]);

  if (isLoading) {
    return (
      <Box sx={{ textAlign: 'center', py: 4 }}>
        <CircularProgress />
        <Typography sx={{ mt: 2 }}>Загрузка карты трассы...</Typography>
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

  return (
    <Box>
      <Box sx={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        bgcolor: '#cfcfcf',
        borderRadius: 2,
        p: 2,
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

      {selectedDrivers.length > 0 && (
        <Box
          sx={{
            width: '100%',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 1.0,
            mt: 2,
          }}
        >
          {legendData.map((item) => (
            <Box
              key={item.driver}
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 1,
                px: 2,
                py: 0.5,
                borderRadius: 1,
                bgcolor: item.color,
                position: 'relative',
                ...(item.hasPurpleBorder && {
                  boxShadow: '0 0 0 3px #9b59b6, 0 1px 2px rgba(0,0,0,0.3)',
                })
              }}
            >
              <Typography
                variant="caption"
                sx={{
                  fontFamily: "'Formula1-Bold_web_0'",
                  fontSize: '0.75rem',
                  color: item.textColor,
                  fontWeight: 600,
                  zIndex: 1,
                }}
              >
                {item.driver}
              </Typography>
              {item.bestSectors.length > 0 && (
                <Typography
                  variant="caption"
                  sx={{
                    fontFamily: "'Formula1-Bold_web_0'",
                    fontSize: '0.7rem',
                    color: item.textColor,
                    px: 0.8,
                    py: 0.2,
                    borderRadius: 1,
                    zIndex: 1,
                  }}
                >
                  BEST: S{item.bestSectors.join(', S')}
                </Typography>
              )}
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
};

export default BestSectorsMap;