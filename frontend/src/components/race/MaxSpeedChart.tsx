// src/components/race/MaxSpeedChart.tsx
import React, { useState, useMemo, useEffect } from 'react';
import {
  ComposedChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  LabelList,
} from 'recharts';
import { Box, Typography, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { getDriverColor, getTextColor } from '../utils/driverColors';
import { getDriverEmblem } from '../../utils/driverAssets';
import type { ChartLabelProps } from '../../types/charts';

const CHART_FONT_FAMILY = "'Formula1-Bold_web_0'";

const getDriverCode = (driverName: string): string => {
  const nameParts = driverName.split(' ');
  const lastName = nameParts[nameParts.length - 1];
  return lastName.slice(0, 3).toUpperCase();
};

// Маппинг команд и гонщиков
const TEAM_MAPPING: { [key: string]: string[] } = {
  'Red Bull': ['M. VERSTAPPEN', 'I. HADJAR'],
  'McLaren': ['L. NORRIS', 'O. PIASTRI'],
  'Ferrari': ['C. LECLERC', 'L. HAMILTON'],
  'Mercedes': ['G. RUSSELL', 'K. ANTONELLI'],
  'Aston Martin': ['F. ALONSO', 'L. STROLL'],
  'Alpine': ['F. COLAPINTO', 'P. GASLY'],
  'Haas': ['E. OCON', 'O. BEARMAN'],
  'Racing Bulls': ['A. LINDBLAD', 'L. LAWSON'],
  'Williams': ['A. ALBON', 'C. SAINZ'],
  'Audi': ['G. BORTOLETO', 'N. HULKENBERG'],
  'Cadillac': ['V. BOTTAS', 'S. PEREZ'],
};

// ✅ МАППИНГ РАЗМЕРОВ ЭМБЛЕМ ДЛЯ КАЖДОЙ КОМАНДЫ
const TEAM_EMBLEM_SIZES: { [key: string]: number } = {
  'Red Bull': 50,
  'McLaren': 35,
  'Ferrari': 30,
  'Mercedes': 28,
  'Aston Martin': 70,
  'Alpine': 40,
  'Haas': 35,
  'Racing Bulls': 30,
  'Williams': 35,
  'Audi': 50,
  'Cadillac': 40,
};

// Маппинг команда -> код гонщика для эмблемы
const TEAM_TO_DRIVER_CODE: { [key: string]: string } = {};
Object.keys(TEAM_MAPPING).forEach(team => {
  const driver = TEAM_MAPPING[team][0];
  TEAM_TO_DRIVER_CODE[team] = getDriverCode(driver);
});

// Обратный маппинг: гонщик -> команда
const DRIVER_TO_TEAM: { [key: string]: string } = {};
Object.keys(TEAM_MAPPING).forEach(team => {
  TEAM_MAPPING[team].forEach(driver => {
    DRIVER_TO_TEAM[driver] = team;
  });
});

// Маппинг интервалов на ID в SVG
const INTERVAL_TO_SVG_CLASSES: { [key: string]: string[] } = {
  'SPEED TRAP': ['sp'],
  'FINISH LINE': ['fin'],
  'INTERMEDIATE 1': ['int'],
  'INTERMEDIATE 2': ['int2'],
};

// Маппинг интервалов на текстовые классы
const INTERVAL_TO_TEXT_CLASSES: { [key: string]: string[] } = {
  'SPEED TRAP': ['sp_text'],
  'FINISH LINE': ['fin_text'],
  'INTERMEDIATE 1': ['int_text'],
  'INTERMEDIATE 2': ['int2_text'],
};

interface MaxSpeedDataItem {
  driver: string;
  maxSpeed: number;
  maxSpeedFormatted: string;
  color?: string;
  interval?: string;
  team?: string;
}

interface MaxSpeedChartProps {
  data: MaxSpeedDataItem[];
  colorPalette: string[];
  formatSpeed: (speed: number) => string;
  marginTop?: number;
  marginBottom?: number;
  availableIntervals?: string[];
  raceTitle?: string;
  year?: string;
  selectedDrivers?: string[];
}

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

// Функция раскраски участков на SVG
const highlightIntervals = (
  svgContent: string,
  intervalColors: { [interval: string]: string },
  driversWithBorder: string[],
  bestDriversPerInterval: { [interval: string]: string | null }
): string => {
  if (!svgContent) return '';

  const parser = new DOMParser();
  const doc = parser.parseFromString(svgContent, 'image/svg+xml');

  const parserError = doc.querySelector('parsererror');
  if (parserError) return svgContent;

  // Вычисляем подходящую толщину обводки на основе размера SVG
  const svgElement = doc.querySelector('svg');
  let strokeWidth = 10; // значение по умолчанию
  if (svgElement) {
    const viewBox = svgElement.getAttribute('viewBox');
    if (viewBox) {
      const parts = viewBox.split(' ').map(Number);
      if (parts.length === 4) {
        const width = parts[2]; // ширина viewBox
        // Чем больше ширина, тем толще обводка
        strokeWidth = Math.max(5, Math.min(25, width / 300));
      }
    }
  }

  // Раскрашиваем основные элементы
  Object.keys(INTERVAL_TO_SVG_CLASSES).forEach(interval => {
    const classes = INTERVAL_TO_SVG_CLASSES[interval];
    const color = intervalColors[interval] || '#919191';
    const driver = bestDriversPerInterval[interval];
    const hasBorder = driver && driversWithBorder.includes(driver);

    classes.forEach(className => {
      const elements = doc.querySelectorAll(`.${className}`);
      elements.forEach(element => {
        if (color && color !== '#919191') {
          if (element.tagName === 'path' || element.tagName === 'rect') {
            if (hasBorder) {
              element.setAttribute('style',
                `fill:${color};` +
                `stroke:#9b59b6;` +
                `stroke-width:${strokeWidth};` +  // ← динамическая толщина
                `stroke-linecap:round;` +
                `stroke-linejoin:round;` +
                `stroke-opacity:1;` +
                `fill-opacity:0.8;`
              );
            } else {
              element.setAttribute('style',
                `fill:${color};` +
                `stroke:${color};` +
                `stroke-linecap:round;` +
                `stroke-linejoin:round;` +
                `stroke-opacity:1;` +
                `fill-opacity:0.8`
              );
            }
          } else {
            element.setAttribute('style', `fill:${color}; font-weight: 700;`);
            if (hasBorder) {
              const currentStyle = element.getAttribute('style') || '';
              element.setAttribute('style',
                `${currentStyle} stroke:#9b59b6; stroke-width:2; paint-order:stroke;`
              );
            }
          }
        } else {
          if (element.tagName === 'path' || element.tagName === 'rect') {
            element.setAttribute('style',
              `fill:#919191;` +
              `stroke:#919191;` +
              `stroke-width:10;` +
              `stroke-linecap:round;` +
              `stroke-linejoin:round;` +
              `stroke-opacity:0.5;` +
              `fill-opacity:0.3`
            );
          } else {
            element.setAttribute('style', 'fill:#919191;');
          }
        }
      });
    });
  });

  // Раскрашиваем текстовые элементы (_text)
  Object.keys(INTERVAL_TO_TEXT_CLASSES).forEach(interval => {
  const textClasses = INTERVAL_TO_TEXT_CLASSES[interval];
  const color = intervalColors[interval] || '#919191';
  const driver = bestDriversPerInterval[interval];
  const hasBorder = driver && driversWithBorder.includes(driver);

  textClasses.forEach(className => {
    const elements = doc.querySelectorAll(`.${className}`);
    elements.forEach(element => {
      // Получаем существующий style
      const existingStyle = element.getAttribute('style') || '';

      if (color && color !== '#919191') {
        const isDark = isColorDark(color);
        const textColor = isDark ? '#ffffff' : '#000000';

        // Добавляем только fill, не трогая остальные стили
        let newStyle = existingStyle.replace(/fill:[^;]*;?/g, '');
        newStyle = `fill:${textColor}; font-weight: 700; ${newStyle}`;

        if (hasBorder) {
          newStyle += ` stroke:#9b59b6; stroke-width:2; paint-order:stroke;`;
        }
        element.setAttribute('style', newStyle);
      } else {
        element.setAttribute('style', 'fill:#919191;');
      }
    });
  });
});

  return new XMLSerializer().serializeToString(doc);
};

// Функция для определения темного цвета
const isColorDark = (color: string): boolean => {
  // Если цвет в формате #RRGGBB
  if (color.startsWith('#')) {
    const hex = color.replace('#', '');
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    // Яркость по формуле (R*299 + G*587 + B*114) / 1000
    const brightness = (r * 299 + g * 587 + b * 114) / 1000;
    return brightness < 70;
  }
  return true; // по умолчанию считаем темным
};

const getLabelFontSize = (driverCount: number): number => {
  if (driverCount <= 6) return 30;
  if (driverCount <= 12) return 25;
  if (driverCount <= 16) return 20;
  return 15;
};

// Кастомный рендерер для меток справа от бара
const renderCustomizedLabel = (props: ChartLabelProps) => {
  const { x = 0, y = 0, width = 0, height = 0, value, driverCount = 0 } = props;
  if (!value) return null;

  const offset = 1;
  const labelX = Number(x) + Number(width) + offset;
  const labelY = Number(y) + Number(height) / 2;
  const fontSize = getLabelFontSize(driverCount);

  return (
    <text
      x={labelX}
      y={labelY}
      textAnchor="start"
      dominantBaseline="middle"
      fill="black"
      fontSize={fontSize}
      fontWeight="bold"
      fontFamily={CHART_FONT_FAMILY}
      stroke="#000000"
      strokeWidth={0}
      paintOrder="stroke"
    >
      {value}
    </text>
  );
};

// Кастомный рендерер для YAxis с эмблемами в режиме TEAM
const renderYAxisTick = (props: { x?: number | string; y?: number | string; payload?: { value?: string | number }; viewMode: string; data: Array<MaxSpeedDataItem & { _bestDriver?: string }> }) => {
  const { payload, viewMode, data } = props;
  const x = Number(props.x ?? 0);
  const y = Number(props.y ?? 0);
  if (viewMode === 'team') {
    const item = data.find((d) => d.driver === payload?.value);
    if (item) {
      const driverCode = TEAM_TO_DRIVER_CODE[item.driver] || getDriverCode(item._bestDriver || item.driver);
      const emblemSize = TEAM_EMBLEM_SIZES[item.driver] || 24;
      return (
        <g transform={`translate(${x - emblemSize - 6}, ${y})`}>
          <image
            href={getDriverEmblem(driverCode)}
            x={0}
            y={-emblemSize / 2}
            width={emblemSize}
            height={emblemSize}
            preserveAspectRatio="xMidYMid meet"
            crossOrigin="anonymous"
          />
        </g>
      );
    }
  }
  return (
    <text
      x={x}
      y={y}
      textAnchor="end"
      dominantBaseline="middle"
      fontSize={12}
      fontWeight="bold"
      fontFamily={CHART_FONT_FAMILY}
      fill="#333"
    >
      {payload?.value}
    </text>
  );
};

const MaxSpeedChart: React.FC<MaxSpeedChartProps> = ({
  data,
  formatSpeed,
  marginTop = 20,
  marginBottom = 70,
  availableIntervals = [],
  raceTitle = '',
  year = '',
  selectedDrivers = []
}) => {
  const [selectedInterval, setSelectedInterval] = useState<string>(
    availableIntervals.length > 0 ? availableIntervals[0] : ''
  );
  const [viewMode, setViewMode] = useState<'driver' | 'team'>('driver');
  const [showMap, setShowMap] = useState<boolean>(false);
  const [trackSvg, setTrackSvg] = useState<string>('');
  const [svgError, setSvgError] = useState(false);

  // Загрузка SVG трассы
  // Загрузка SVG трассы - исправленный фрагмент
useEffect(() => {
  const loadTrackSvg = async () => {
    if (!raceTitle || !showMap) {
      console.log('[MaxSpeedChart] Пропуск загрузки: raceTitle или showMap = false');
      return;
    }
    const trackName = getTrackFileName(raceTitle);
    setSvgError(false);
    console.log(`[MaxSpeedChart] Загрузка трассы: ${trackName}, raceTitle: ${raceTitle}`);

    try {
      const response = await fetch(`/tracks_speeds/${trackName}.svg`);
      console.log(`[MaxSpeedChart] Ответ: ${response.status} ${response.statusText}`);

      if (response.ok) {
        let svgText = await response.text();
        console.log(`[MaxSpeedChart] SVG загружен, размер: ${svgText.length} символов`);

        // Проверяем наличие нужных ID
        const hasSp = svgText.includes('id="sp"') || svgText.includes('id="spt"');
        const hasFin = svgText.includes('id="fin"') || svgText.includes('id="fint"');
        const hasInt = svgText.includes('id="int"') || svgText.includes('id="intt"');
        const hasInt2 = svgText.includes('id="int2"') || svgText.includes('id="int2t"');

        console.log(`[MaxSpeedChart] Найдены ID: SP=${hasSp}, FIN=${hasFin}, INT1=${hasInt}, INT2=${hasInt2}`);

        if (!hasSp && !hasFin && !hasInt && !hasInt2) {
          console.warn('[MaxSpeedChart] В SVG не найдены нужные ID для раскраски!');
        }

        // Удаляем xml декларацию и лишние атрибуты
        svgText = svgText.replace(/<\?xml[^?]*\?>/, '');
        svgText = svgText.replace(/\s+width="[^"]*"/g, ' ');
        svgText = svgText.replace(/\s+height="[^"]*"/g, ' ');

        // ✅ ДОБАВЛЯЕМ overflow: visible, чтобы обводка не обрезалась
        svgText = svgText.replace(/\s+preserveAspectRatio="[^"]*"/g, ' ');
        svgText = svgText.replace(
          '<svg',
          '<svg width="100%" style="height:auto; overflow:visible;" preserveAspectRatio="xMidYMid meet"'
        );

        setTrackSvg(svgText);
      } else {
        console.error(`[MaxSpeedChart] Ошибка загрузки SVG: ${response.status}`);
        setSvgError(true);
      }
    } catch (err) {
      console.error('[MaxSpeedChart] Ошибка загрузки SVG трассы:', err);
      setSvgError(true);
    }
  };
  loadTrackSvg();
}, [raceTitle, showMap]);

  const filteredData = useMemo(() => {
    if (!selectedInterval) return data;
    return data.filter(item => item.interval === selectedInterval);
  }, [data, selectedInterval]);

  const preparedData = useMemo(() => {
    if (viewMode === 'driver') {
      return filteredData.map((item) => {
        const driverCode = getDriverCode(item.driver);
        const color = getDriverColor(driverCode, year || '2026');
        return {
          ...item,
          color: color,
          key: item.driver
        };
      });
    } else {
      const teamSpeeds: { [team: string]: { speed: number; driver: string; interval: string } } = {};

      filteredData.forEach(item => {
        const team = DRIVER_TO_TEAM[item.driver];
        if (team) {
          if (!teamSpeeds[team] || item.maxSpeed > teamSpeeds[team].speed) {
            teamSpeeds[team] = {
              speed: item.maxSpeed,
              driver: item.driver,
              interval: item.interval || ''
            };
          }
        }
      });

      return Object.keys(teamSpeeds).map(team => {
        const driverCode = getDriverCode(teamSpeeds[team].driver);
        const color = getDriverColor(driverCode, year || '2026');
        return {
          driver: team,
          maxSpeed: teamSpeeds[team].speed,
          maxSpeedFormatted: `${teamSpeeds[team].speed.toFixed(1)} km/h`,
          interval: teamSpeeds[team].interval,
          color: color,
          key: team,
          _bestDriver: teamSpeeds[team].driver
        };
      });
    }
  }, [filteredData, viewMode, year]);

  // Вычисляем лучших гонщиков для каждого интервала
  const bestDriversPerInterval = useMemo(() => {
    const result: { [interval: string]: string | null } = {};
    const intervalData: { [interval: string]: { driver: string; speed: number }[] } = {};

    // ✅ ФИЛЬТРУЕМ ТОЛЬКО ВЫБРАННЫХ ГОНЩИКОВ
    const filteredData = data.filter(item => {
      const driverCode = getDriverCode(item.driver);
      return selectedDrivers.includes(driverCode);
    });

    // Группируем по интервалам только для выбранных гонщиков
    filteredData.forEach(item => {
      if (!item.interval) return;
      const interval = item.interval;
      if (!intervalData[interval]) {
        intervalData[interval] = [];
      }
      intervalData[interval].push({
        driver: item.driver,
        speed: item.maxSpeed
      });
    });

    // Находим лучшего для каждого интервала среди выбранных
    Object.keys(intervalData).forEach(interval => {
      let best = intervalData[interval][0];
      intervalData[interval].forEach(item => {
        if (item.speed > best.speed) {
          best = item;
        }
      });
      result[interval] = getDriverCode(best.driver);
    });

    return result;
  }, [data, selectedDrivers]);

  // Вычисляем цвета для каждого интервала
  const intervalColors = useMemo(() => {
    const colors: { [interval: string]: string } = {};
    Object.keys(bestDriversPerInterval).forEach(interval => {
      const driverCode = bestDriversPerInterval[interval];
      if (driverCode) {
        colors[interval] = getDriverColor(driverCode, year || '2026');
      } else {
        colors[interval] = '#919191';
      }
    });
    return colors;
  }, [bestDriversPerInterval, year]);

  // Определяем, какие гонщики получат кайму (если один гонщик лучший в нескольких интервалах)
  const driversWithBorder = useMemo(() => {
  // ✅ Используем Set для уникальных гонщиков
  const bestDrivers = [...new Set(
    Object.values(bestDriversPerInterval).filter(d => d !== null) as string[]
  )];

  // Группируем по КОМАНДЕ
  const driversByTeam: Record<string, string[]> = {};
  bestDrivers.forEach(driver => {
    let team = 'Unknown';
    Object.keys(TEAM_MAPPING).forEach(teamName => {
      if (TEAM_MAPPING[teamName].some(d => getDriverCode(d) === driver)) {
        team = teamName;
      }
    });
    if (!driversByTeam[team]) {
      driversByTeam[team] = [];
    }
    driversByTeam[team].push(driver);
  });

  const withBorder: string[] = [];
  Object.keys(driversByTeam).forEach(team => {
    const drivers = driversByTeam[team];
    if (drivers.length > 1) {
      drivers.sort();
      for (let i = 1; i < drivers.length; i++) {
        withBorder.push(drivers[i]);
      }
    }
  });

  return withBorder;
}, [bestDriversPerInterval]);

  // Получаем раскрашенный SVG
  const coloredSvg = useMemo(() => {
    if (!trackSvg || !showMap) return '';
    return highlightIntervals(
      trackSvg,
      intervalColors,
      driversWithBorder,
      bestDriversPerInterval
    );
  }, [trackSvg, intervalColors, driversWithBorder, bestDriversPerInterval, showMap]);

  const sortedData = useMemo(() => {
    const copy = [...preparedData];
    copy.sort((a, b) => b.maxSpeed - a.maxSpeed);
    return copy;
  }, [preparedData]);

  // Используем sortedData вместо preparedData для дальнейшей работы
  const driverCount = sortedData.length;

  const computeDomain = () => {
    if (sortedData.length === 0) return [0, 100];

    const speeds = sortedData.map(d => d.maxSpeed);
    const minSpeed = Math.min(...speeds);
    const maxSpeed = Math.max(...speeds);
    const range = maxSpeed - minSpeed;

    const minRange = 5;
    let domainMin, domainMax;

    if (range < minRange) {
      const mid = (minSpeed + maxSpeed) / 2;
      domainMin = mid - minRange / 2;
      domainMax = mid + minRange / 2;
    } else {
      const padding = range * 0.05;
      domainMin = Math.max(0, minSpeed - padding);
      domainMax = maxSpeed + padding;
    }

    const textPadding = (domainMax - domainMin) * 0.1;
    domainMax = domainMax + textPadding;

    return [domainMin, domainMax];
  };

  const computedDomain = computeDomain();

  const getBarSize = () => {
    const count = sortedData.length;
    if (count <= 3) return 80;
    if (count <= 5) return 60;
    if (count <= 8) return 45;
    if (count <= 12) return 35;
    return 25;
  };

  const barSize = getBarSize();

  const getMaxEmblemWidth = () => {
    if (viewMode !== 'team') return 0;
    let maxWidth = 0;
    sortedData.forEach(item => {
      const size = TEAM_EMBLEM_SIZES[item.driver] || 24;
      if (size > maxWidth) maxWidth = size;
    });
    return maxWidth;
  };

  const maxEmblemWidth = getMaxEmblemWidth();
  const leftMargin = viewMode === 'team' ? maxEmblemWidth + 20 : 80;

  const getYAxisWidth = () => {
    if (viewMode === 'team') return maxEmblemWidth + 10;
    const count = sortedData.length;
    if (count <= 3) return 120;
    if (count <= 5) return 110;
    if (count <= 8) return 100;
    return 90;
  };

  const handleIntervalChange = (_: React.MouseEvent<HTMLElement>, newInterval: string | null) => {
    if (newInterval !== null) {
      setSelectedInterval(newInterval);
    }
  };

  const handleViewModeChange = (_: React.MouseEvent<HTMLElement>, newMode: 'driver' | 'team' | null) => {
    if (newMode !== null) {
      setViewMode(newMode);
    }
  };

  const colorUsage: { [key: string]: number } = {};

  if (sortedData.length === 0) {
    return (
      <Box>
        <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2, flexWrap: 'wrap', gap: 1 }}>
          <ToggleButtonGroup
            value={selectedInterval}
            exclusive
            onChange={handleIntervalChange}
            size="small"
            sx={{
              bgcolor: '#f5f5f5',
              borderRadius: 1.5,
              border: '1px solid #e0e0e0',
              '& .MuiToggleButton-root': {
                fontSize: '0.6rem',
                fontWeight: 600,
                letterSpacing: '0.3px',
                px: 1.5,
                py: 0.5,
                color: '#888',
                border: 'none',
                textTransform: 'none',
                fontFamily: CHART_FONT_FAMILY,
                '&.Mui-selected': {
                  bgcolor: '#1a1a1a',
                  color: '#ffffff',
                  '&:hover': { bgcolor: '#333' }
                },
                '&:hover': { bgcolor: '#e8e8e8' }
              }
            }}
          >
            {availableIntervals.map((interval) => (
              <ToggleButton key={interval} value={interval}>
                {interval}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>

          <ToggleButtonGroup
            value={viewMode}
            exclusive
            onChange={handleViewModeChange}
            size="small"
            sx={{
              bgcolor: '#f5f5f5',
              borderRadius: 1.5,
              border: '1px solid #e0e0e0',
              '& .MuiToggleButton-root': {
                fontSize: '0.6rem',
                fontWeight: 600,
                letterSpacing: '0.3px',
                px: 1.5,
                py: 0.5,
                color: '#888',
                border: 'none',
                textTransform: 'none',
                fontFamily: CHART_FONT_FAMILY,
                '&.Mui-selected': {
                  bgcolor: '#1a1a1a',
                  color: '#ffffff',
                  '&:hover': { bgcolor: '#333' }
                },
                '&:hover': { bgcolor: '#e8e8e8' }
              }
            }}
          >
            <ToggleButton value="driver">DRIVER</ToggleButton>
            <ToggleButton value="team">TEAM</ToggleButton>
          </ToggleButtonGroup>

          <ToggleButtonGroup
            value={showMap}
            exclusive
            onChange={(_, val) => val !== null && setShowMap(val)}
            size="small"
            sx={{
              bgcolor: '#f5f5f5',
              borderRadius: 1.5,
              border: '1px solid #e0e0e0',
              '& .MuiToggleButton-root': {
                fontSize: '0.6rem',
                fontWeight: 600,
                letterSpacing: '0.3px',
                px: 1.5,
                py: 0.5,
                color: '#888',
                border: 'none',
                textTransform: 'none',
                fontFamily: CHART_FONT_FAMILY,
                '&.Mui-selected': {
                  bgcolor: '#1a1a1a',
                  color: '#ffffff',
                  '&:hover': { bgcolor: '#333' }
                },
                '&:hover': { bgcolor: '#e8e8e8' }
              }
            }}
          >
            <ToggleButton value={false}>CHART</ToggleButton>
            <ToggleButton value={true}>MAP</ToggleButton>
          </ToggleButtonGroup>
        </Box>
        <Box sx={{ textAlign: 'center', py: 4 }}>
          <Typography sx={{ fontFamily: CHART_FONT_FAMILY }}>
            Нет данных для выбранного интервала
          </Typography>
        </Box>
      </Box>
    );
  }

  // В возврате используем sortedData вместо preparedData
  return (
    <>
      {/* Переключатели */}
      <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2, flexWrap: 'wrap', gap: 1 }}>
        <ToggleButtonGroup
          value={selectedInterval}
          exclusive
          onChange={handleIntervalChange}
          size="small"
          sx={{
            bgcolor: '#f5f5f5',
            borderRadius: 1.5,
            border: '1px solid #e0e0e0',
            '& .MuiToggleButton-root': {
              fontSize: '0.6rem',
              fontWeight: 600,
              letterSpacing: '0.3px',
              px: 1.5,
              py: 0.5,
              color: '#888',
              border: 'none',
              textTransform: 'none',
              fontFamily: CHART_FONT_FAMILY,
              '&.Mui-selected': {
                bgcolor: '#1a1a1a',
                color: '#ffffff',
                '&:hover': { bgcolor: '#333' }
              },
              '&:hover': { bgcolor: '#e8e8e8' }
            }
          }}
        >
          {availableIntervals.map((interval) => (
            <ToggleButton key={interval} value={interval}>
              {interval}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>

        <ToggleButtonGroup
          value={viewMode}
          exclusive
          onChange={handleViewModeChange}
          size="small"
          sx={{
            bgcolor: '#f5f5f5',
            borderRadius: 1.5,
            border: '1px solid #e0e0e0',
            '& .MuiToggleButton-root': {
              fontSize: '0.6rem',
              fontWeight: 600,
              letterSpacing: '0.3px',
              px: 1.5,
              py: 0.5,
              color: '#888',
              border: 'none',
              textTransform: 'none',
              fontFamily: CHART_FONT_FAMILY,
              '&.Mui-selected': {
                bgcolor: '#1a1a1a',
                color: '#ffffff',
                '&:hover': { bgcolor: '#333' }
              },
              '&:hover': { bgcolor: '#e8e8e8' }
            }
          }}
        >
          <ToggleButton value="driver">DRIVER</ToggleButton>
          <ToggleButton value="team">TEAM</ToggleButton>
        </ToggleButtonGroup>

        <ToggleButtonGroup
          value={showMap}
          exclusive
          onChange={(_, val) => val !== null && setShowMap(val)}
          size="small"
          sx={{
            bgcolor: '#f5f5f5',
            borderRadius: 1.5,
            border: '1px solid #e0e0e0',
            '& .MuiToggleButton-root': {
              fontSize: '0.6rem',
              fontWeight: 600,
              letterSpacing: '0.3px',
              px: 1.5,
              py: 0.5,
              color: '#888',
              border: 'none',
              textTransform: 'none',
              fontFamily: CHART_FONT_FAMILY,
              '&.Mui-selected': {
                bgcolor: '#1a1a1a',
                color: '#ffffff',
                '&:hover': { bgcolor: '#333' }
              },
              '&:hover': { bgcolor: '#e8e8e8' }
            }
          }}
        >
          <ToggleButton value={false}>CHART</ToggleButton>
          <ToggleButton value={true}>MAP</ToggleButton>
        </ToggleButtonGroup>
      </Box>

      {showMap ? (
        // Отображение карты
        <>
          {svgError || !trackSvg ? (
            <Box sx={{ textAlign: 'center', py: 4 }}>
              <Typography>Карта трассы временно недоступна</Typography>
            </Box>
          ) : (
            <Box sx={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              bgcolor: '#cfcfcf',
              borderRadius: 2,
              p: 2,
              overflow: 'visible'
            }}>
              <div
                dangerouslySetInnerHTML={{ __html: coloredSvg }}
                style={{
                  width: '100%',
                  maxWidth: '1200px',
                  height: 'auto',
                  margin: '0 auto',
                  overflow: 'visible'
                }}
              />
            </Box>
          )}

          {/* Легенда для карты */}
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
            {Object.keys(bestDriversPerInterval).map(interval => {
              const driverCode = bestDriversPerInterval[interval];
              if (!driverCode) return null;
              const color = getDriverColor(driverCode, year || '2026');
              const textColor = getTextColor(color);
              const hasBorder = driversWithBorder.includes(driverCode);

              // ✅ В режиме TEAM показываем название команды
              let displayName = driverCode;
              if (viewMode === 'team') {
                // Находим команду гонщика
                let teamName = 'Unknown';
                Object.keys(TEAM_MAPPING).forEach(team => {
                  if (TEAM_MAPPING[team].some(d => getDriverCode(d) === driverCode)) {
                    teamName = team;
                  }
                });
                displayName = teamName;
              }

              return (
                <Box
                  key={interval}
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 1,
                    px: 2,
                    py: 0.5,
                    borderRadius: 1,
                    bgcolor: color,
                    position: 'relative',
                    ...(hasBorder && {
                      boxShadow: '0 0 0 3px #9b59b6, 0 1px 2px rgba(0,0,0,0.3)',
                    })
                  }}
                >
                  <Typography
                    variant="caption"
                    sx={{
                      fontFamily: CHART_FONT_FAMILY,
                      fontSize: '0.75rem',
                      color: textColor,
                      fontWeight: 600,
                      zIndex: 1,
                    }}
                  >
                    {interval}
                  </Typography>
                  <Typography
                    variant="caption"
                    sx={{
                      fontFamily: CHART_FONT_FAMILY,
                      fontSize: '0.7rem',
                      color: textColor,
                      px: 0.8,
                      py: 0.2,
                      borderRadius: 1,
                      zIndex: 1,
                    }}
                  >
                    {displayName}
                  </Typography>
                </Box>
              );
            })}
          </Box>
        </>
      ) : (
        // Отображение диаграммы
        <>
          <ResponsiveContainer width="100%" height={500}>
            <ComposedChart
              key={`${selectedInterval}-${viewMode}`}
              data={preparedData}
              layout="vertical"
              margin={{ top: marginTop, right: 150, left: leftMargin, bottom: marginBottom }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#666" strokeWidth={0.0}/>
              <XAxis
                type="number"
                tickFormatter={formatSpeed}
                tick={{
                  fontSize: 11,
                  fontFamily: CHART_FONT_FAMILY,
                  fontWeight: 500
                }}
                tickCount={6}
                minTickGap={30}
                domain={computedDomain}
              />
              <YAxis
                type="category"
                dataKey="driver"
                tick={(props) => renderYAxisTick({ ...props, viewMode, data: preparedData })}
                width={getYAxisWidth()}
                interval={0}
                minTickGap={0}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const d = payload[0].payload;
                    return (
                      <Box sx={{ bgcolor: 'white', p: 1.5, border: '1px solid #ccc', borderRadius: 1, boxShadow: 1 }}>
                        <Typography variant="body2" fontWeight="bold" sx={{ color: d.color, fontFamily: CHART_FONT_FAMILY }}>
                          {d.driver}
                        </Typography>
                        {d._bestDriver && (
                          <Typography variant="caption" sx={{ fontFamily: CHART_FONT_FAMILY, color: '#666' }}>
                            Best: {d._bestDriver}
                          </Typography>
                        )}
                        <Typography variant="body2" sx={{ fontFamily: CHART_FONT_FAMILY }}>
                          Max Speed: {d.maxSpeedFormatted}
                        </Typography>
                        {d.interval && (
                          <Typography variant="caption" sx={{ fontFamily: CHART_FONT_FAMILY, color: '#666' }}>
                            Interval: {d.interval}
                          </Typography>
                        )}
                      </Box>
                    );
                  }
                  return null;
                }}
              />
              <Bar
                dataKey="maxSpeed"
                name="Max Speed"
                barSize={barSize}
                minPointSize={10}
              >
                <LabelList
                  dataKey="maxSpeedFormatted"
                  content={(props) => renderCustomizedLabel({ ...props, driverCount })}
                />
                {preparedData.map((entry, index) => {
                  const colorCount = colorUsage[entry.color] || 0;
                  colorUsage[entry.color] = colorCount + 1;
                  const isDuplicate = colorCount > 0;

                  return (
                    <Cell
                      key={`maxspeed-cell-${entry.key || entry.driver}-${index}`}
                      fill={isDuplicate ? `${entry.color}aa` : entry.color}
                    />
                  );
                })}
              </Bar>
            </ComposedChart>
          </ResponsiveContainer>

          <Box
            sx={{
              width: '100%',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              alignItems: 'center',
              gap: 1.0,
              mt: -6,
            }}
          >
            {preparedData.map((item) => {
              const textColor = getTextColor(item.color);
              return (
                <Box
                  key={item.key || item.driver}
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 1,
                    px: 2,
                    py: 0.3,
                    borderRadius: 1,
                    bgcolor: item.color,
                    boxShadow: '0 1px 2px rgba(0,0,0,0.3)',
                  }}
                >
                  <Typography variant="caption" sx={{ fontFamily: CHART_FONT_FAMILY, fontSize: '0.8rem', color: textColor }}>
                    {item.driver}
                  </Typography>
                </Box>
              );
            })}
          </Box>
        </>
      )}
    </>
  );
};

export default MaxSpeedChart;