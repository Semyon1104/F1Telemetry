import React, { useState, useEffect, useRef } from 'react';
import {
  ComposedChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import {
  Box,
  Typography,
  Button,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Paper
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import Watermark from '../common/Watermark';
import { getDriverColor, getTextColor } from '../utils/driverColors';
import { getDriverEmblem } from '../../utils/driverAssets';
import { handleExportPNG } from '../utils/exportUtils';

// ============================================================
// 🎨 ЦЕНТРАЛИЗОВАННЫЕ СТИЛИ ШРИФТОВ (как в QualifyingDashboard)
// ============================================================
const TYPOGRAPHY = {
  family: {
    primary: "'Formula1-Regular_web_0'",
    mono: "'Formula1-Bold_web_0', 'JetBrains Mono', monospace",
    accent: "'Formula1-Regular_web_0', 'Titillium Web', sans-serif"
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

interface BestLapData {
  driver: string;
  lap: number;
  time: number;
  timeFormatted: string;
  color: string;
}

interface FastestLapData {
  Pos: string;
  No: string;
  Driver: string;
  Time: string;
  ON: string;
  Gap: string;
  Int: string;
  'KM/H': string;
}

interface BestLapsChartProps {
  bestLapsData: BestLapData[];
  chartData: any[];
  selectedDrivers: string[];
  colorPalette: string[];
  formatTime: (seconds: number) => string;
  yDomain: [number, number];
  bestLapsSubMode: 'bars' | 'stars' | 'table';
  setBestLapsSubMode: (mode: 'bars' | 'stars' | 'table') => void;
  bestLapsTickDrivers?: string[];
  bestLapsTickTimes?: number[];
  bestBarsDomain?: any;
  bestLapsUniqueTimes?: number[];
  bestLapNumByDriver?: Map<string, number>;
  raceTitle?: string;
  year?: string;
  sessionType?: string;
}

const getDriverCode = (driverName: string): string => {
  const nameParts = driverName.split(' ');
  const lastName = nameParts[nameParts.length - 1];
  return lastName.slice(0, 3).toUpperCase();
};

const BestLapsChart: React.FC<BestLapsChartProps> = ({
  bestLapsData,
  chartData,
  selectedDrivers,
  colorPalette,
  formatTime,
  yDomain,
  bestLapsSubMode,
  setBestLapsSubMode,
  bestLapsTickDrivers = [],
  bestLapsTickTimes = [],
  bestBarsDomain = ['auto', 'auto'],
  bestLapsUniqueTimes = [],
  bestLapNumByDriver = new Map(),
  raceTitle = '',
  year = '',
  sessionType = ''
}) => {
  const [fastestLapsData, setFastestLapsData] = useState<FastestLapData[]>([]);
  const [loading, setLoading] = useState(false);
  const tableRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (bestLapsSubMode === 'table' && raceTitle) {
      const loadFastestLaps = async () => {
        setLoading(true);
        try {
          const raceKey = encodeURIComponent(raceTitle.split(' - ')[0]);
          const response = await fetch(
            `http://localhost:8000/api/fastest-laps/${raceKey}?year=${year}&session=${sessionType || 'race'}`
          );
          const data = await response.json();
          if (data.status === 'success') {
            setFastestLapsData(data.data);
          }
        } catch (err) {
          console.error('Ошибка загрузки fastest laps:', err);
        } finally {
          setLoading(false);
        }
      };
      loadFastestLaps();
    }
  }, [bestLapsSubMode, raceTitle, year, sessionType]);

  const onExport = () => handleExportPNG(tableRef, 'fastest-laps', undefined, 'Лучшие круги');

  if (bestLapsSubMode === 'table') {
    return (
      <Box>

        <Paper
          ref={tableRef}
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

          <Typography variant="h6" gutterBottom sx={{ mb: 3, textAlign: 'center', color: '#1a1a1a', fontSize: '1.2rem', fontWeight: 800, letterSpacing: '-0.02em', textTransform: 'uppercase', fontFamily: TYPOGRAPHY.family.accent }}>
            Лучшие круги
          </Typography>

          {loading ? (
            <Typography sx={{ textAlign: 'center', py: 4 }}>Загрузка...</Typography>
          ) : fastestLapsData.length === 0 ? (
            <Typography sx={{ textAlign: 'center', py: 4 }}>Нет данных о лучших кругах</Typography>
          ) : (
            <Box sx={{ bgcolor: '#ffffff', borderRadius: 2, overflow: 'hidden', border: '1px solid #ececec' }}>
              {/* Заголовки - как в QualifyingDashboard */}
              <Box sx={{ display: 'grid', gridTemplateColumns: '60px 50px 250px 1fr 100px 80px 100px 100px 100px', bgcolor: '#fafafa', borderBottom: '1px solid #ececec', px: 2, py: 0.8 }}>
                <Typography sx={{ fontSize: TYPOGRAPHY.size.header, fontWeight: TYPOGRAPHY.weight.header, fontFamily: TYPOGRAPHY.family.primary, letterSpacing: TYPOGRAPHY.letterSpacing.header, color: 'black' }}>POS</Typography>
                <Typography sx={{ fontSize: TYPOGRAPHY.size.header, fontWeight: TYPOGRAPHY.weight.header, fontFamily: TYPOGRAPHY.family.primary, letterSpacing: TYPOGRAPHY.letterSpacing.header, color: 'black' }}>No</Typography>
                <Typography sx={{ fontSize: TYPOGRAPHY.size.header, fontWeight: TYPOGRAPHY.weight.header, fontFamily: TYPOGRAPHY.family.primary, letterSpacing: TYPOGRAPHY.letterSpacing.header, color: 'black' }}>DRIVER</Typography>
                <Typography sx={{ fontSize: TYPOGRAPHY.size.header, fontWeight: TYPOGRAPHY.weight.header, fontFamily: TYPOGRAPHY.family.primary, letterSpacing: TYPOGRAPHY.letterSpacing.header, color: 'black8' }}> </Typography>
                <Typography sx={{ fontSize: TYPOGRAPHY.size.header, fontWeight: TYPOGRAPHY.weight.header, fontFamily: TYPOGRAPHY.family.primary, letterSpacing: TYPOGRAPHY.letterSpacing.header, color: 'black', textAlign: 'center' }}>TIME</Typography>
                <Typography sx={{ fontSize: TYPOGRAPHY.size.header, fontWeight: TYPOGRAPHY.weight.header, fontFamily: TYPOGRAPHY.family.primary, letterSpacing: TYPOGRAPHY.letterSpacing.header, color: 'black', textAlign: 'right' }}>LAP</Typography>
                <Typography sx={{ fontSize: TYPOGRAPHY.size.header, fontWeight: TYPOGRAPHY.weight.header, fontFamily: TYPOGRAPHY.family.primary, letterSpacing: TYPOGRAPHY.letterSpacing.header, color: 'black', textAlign: 'right' }}>GAP</Typography>
                <Typography sx={{ fontSize: TYPOGRAPHY.size.header, fontWeight: TYPOGRAPHY.weight.header, fontFamily: TYPOGRAPHY.family.primary, letterSpacing: TYPOGRAPHY.letterSpacing.header, color: 'black', textAlign: 'right' }}>INT</Typography>
                <Typography sx={{ fontSize: TYPOGRAPHY.size.header, fontWeight: TYPOGRAPHY.weight.header, fontFamily: TYPOGRAPHY.family.primary, letterSpacing: TYPOGRAPHY.letterSpacing.header, color: 'black', textAlign: 'center' }}>KM/H</Typography>
              </Box>

              {/* Строки данных */}
              {fastestLapsData.map((row, idx) => {
                const driverCode = getDriverCode(row.Driver);
                const bgColor = getDriverColor(driverCode, year);
                const textColor = getTextColor(bgColor);
                const pos = parseInt(row.Pos);

                return (
                  <Box key={idx} sx={{
                    display: 'grid',
                    gridTemplateColumns: '60px 50px 250px 1fr 100px 80px 100px 100px 100px',
                    alignItems: 'center',
                    px: 2,
                    py: 0.6,
                    borderBottom: idx === fastestLapsData.length - 1 ? 'none' : '1px solid black',
                    background: `linear-gradient(90deg, ${bgColor}cc 0%, ${bgColor} 60%, ${bgColor} 60%, ${bgColor}ff 100%)`,
                  }}>
                    {/* Позиция */}
                    <Typography sx={{
                      fontSize: TYPOGRAPHY.size.number,
                      fontWeight: TYPOGRAPHY.weight.number,
                      fontFamily: TYPOGRAPHY.family.mono,
                      letterSpacing: TYPOGRAPHY.letterSpacing.number,
                      color: '#fff',
                      bgcolor: '#c62828',
                      mx: -2,
                      my: -0.6,
                      py: 0.6,
                      px: 2,
                      width: 'calc(100% - 20px)',
                    }}>
                      {row.Pos}
                    </Typography>

                    {/* Номер */}
                    <Typography sx={{
                      fontSize: '1.2rem',
                      fontWeight: TYPOGRAPHY.weight.number,
                      fontFamily: TYPOGRAPHY.family.mono,
                      color: textColor,
                      lineHeight: 1,
                      py: 0,
                    }}>
                      {row.No}
                    </Typography>

                    {/* Гонщик */}
                    <Typography sx={{
                      fontSize: '1.1rem',
                      fontWeight: TYPOGRAPHY.weight.driver,
                      fontFamily: TYPOGRAPHY.family.primary,
                      letterSpacing: TYPOGRAPHY.letterSpacing.driver,
                      color: textColor,
                      lineHeight: 1,
                      py: 0,
                      whiteSpace: 'nowrap',
                    }}>
                      {row.Driver}
                    </Typography>

                    {/* Эмблема - отдельная колонка */}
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

                    {/* Время */}
                    <Typography sx={{
                      fontSize: '1rem',
                      fontWeight: TYPOGRAPHY.weight.time,
                      fontFamily: TYPOGRAPHY.family.mono,
                      color: textColor,
                      textAlign: 'right',
                    }}>
                      {row.Time}
                    </Typography>

                    {/* Круг */}
                    <Typography sx={{
                      fontSize: '1rem',
                      fontWeight: TYPOGRAPHY.weight.time,
                      fontFamily: TYPOGRAPHY.family.mono,
                      color: textColor,
                      textAlign: 'right',
                    }}>
                      {row.ON}
                    </Typography>

                    {/* До лидера */}
                    <Typography sx={{
                      fontSize: '0.9rem',
                      fontWeight: TYPOGRAPHY.weight.gap,
                      fontFamily: TYPOGRAPHY.family.mono,
                      color: textColor,
                      textAlign: 'right',
                    }}>
                      {row.Gap || '-'}
                    </Typography>

                    {/* Интервал */}
                    <Typography sx={{
                      fontSize: '0.9rem',
                      fontWeight: TYPOGRAPHY.weight.gap,
                      fontFamily: TYPOGRAPHY.family.mono,
                      color: textColor,
                      textAlign: 'right',
                    }}>
                      {row.Int || '-'}
                    </Typography>

                    {/* Скорость */}
                    <Typography sx={{
                      fontSize: '0.9rem',
                      fontWeight: TYPOGRAPHY.weight.gap,
                      fontFamily: TYPOGRAPHY.family.mono,
                      color: textColor,
                      textAlign: 'right',
                    }}>
                      {row['KM/H'] || '-'}
                    </Typography>
                  </Box>
                );
              })}
            </Box>
          )}

          {/* Футер как в QualifyingDashboard */}
          <Box sx={{ mt: 2, pt: 1.5, borderTop: '1px solid #ececec', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography sx={{ color: '#aaa', fontSize: '0.5rem', fontFamily: TYPOGRAPHY.family.primary }}>
              F1Party Dashboard
            </Typography>
            <Typography sx={{ color: '#aaa', fontSize: '0.5rem', fontFamily: TYPOGRAPHY.family.primary }}>
              Generated by F1 Telemetry
            </Typography>
          </Box>
        </Paper>

        {/* Переключатели режимов */}
        <Box sx={{ mt: 2, display: 'flex', justifyContent: 'center' }}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <ToggleButtonGroup
              value={bestLapsSubMode}
              exclusive
              onChange={(_, val) => val && setBestLapsSubMode(val)}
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
              <ToggleButton value="bars">ДИАГРАММА</ToggleButton>
              <ToggleButton value="stars">ГРАФИК</ToggleButton>
              <ToggleButton value="table">ТАБЛИЦА</ToggleButton>
            </ToggleButtonGroup>
          </Stack>
        </Box>
      </Box>
    );
  }

  // Остальной код для диаграммы и графика (без изменений)
  return (
    <Box>
      <Typography variant="h6" gutterBottom sx={{ mb: 2, textAlign: 'center' }}>
        Лучшие круги
      </Typography>

      {bestLapsData.length > 0 ? (
        <>
          {bestLapsSubMode === 'bars' ? (
            <ResponsiveContainer width="100%" height={500}>
              <ComposedChart
                data={bestLapsData}
                layout="vertical"
                margin={{ top: 20, right: 80, left: 80, bottom: 70 }}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  type="number"
                  tickFormatter={formatTime}
                  label={{ value: 'Время круга', position: 'bottom', offset: 25, fontSize: 12 }}
                  interval="preserveStartEnd"
                  minTickGap={30}
                  ticks={bestLapsTickTimes}
                  tickCount={bestLapsTickTimes ? undefined : Math.min(6, bestLapsUniqueTimes.length)}
                  domain={bestBarsDomain}
                />
                <YAxis
                  type="category"
                  dataKey="driver"
                  tick={{ fontSize: 12, fontWeight: 'bold' }}
                  width={70}
                  interval={0}
                  minTickGap={0}
                  ticks={bestLapsTickDrivers}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <Box sx={{ bgcolor: 'white', p: 1.5, border: '1px solid #ccc', borderRadius: 1, boxShadow: 1 }}>
                          <Typography variant="body2" fontWeight="bold">{data.driver}</Typography>
                          <Typography variant="body2">Круг: {data.lap}</Typography>
                          <Typography variant="body2" sx={{ color: data.color, fontWeight: 'bold' }}>
                            Время: {data.timeFormatted}
                          </Typography>
                        </Box>
                      );
                    }
                    return null;
                  }}
                />
                <Bar dataKey="time" name="Лучший круг" barSize={40}>
                  {bestLapsData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </ComposedChart>
            </ResponsiveContainer>
          ) : (
            <ResponsiveContainer width="100%" height={600}>
              <ComposedChart data={chartData} margin={{ top: 20, right: 40, left: 30, bottom: 40 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="lap"
                  label={{ value: 'Номер круга', position: 'insideBottom', offset: -15, fontSize: 12 }}
                  tick={{ fontSize: 11 }}
                  interval={Math.floor(chartData.length / 15)}
                />
                <YAxis
                  tickFormatter={formatTime}
                  domain={yDomain}
                  label={{ value: 'Время круга', angle: -90, position: 'insideLeft', offset: -15, fontSize: 12 }}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      return (
                        <Box sx={{ bgcolor: 'white', p: 1.5, border: '1px solid #ccc', borderRadius: 1, boxShadow: 1 }}>
                          <Typography variant="body2" fontWeight="bold" mb={0.5}>Круг {label}</Typography>
                          {payload.map((entry: any, index: number) => (
                            <Typography key={index} variant="body2" sx={{ color: entry.color }}>
                              {entry.name}: {formatTime(entry.value)}
                            </Typography>
                          ))}
                        </Box>
                      );
                    }
                    return null;
                  }}
                />
                {selectedDrivers.map((driver, index) => {
                  const color = colorPalette[index % colorPalette.length];
                  const bestLapNum = bestLapNumByDriver.get(driver);
                  return (
                    <Line
                      key={driver}
                      type="monotone"
                      dataKey={driver}
                      stroke={color}
                      strokeWidth={2.5}
                      connectNulls={false}
                      dot={(dotProps: any) => {
                        const lap = dotProps?.payload?.lap;
                        if (bestLapNum === undefined || lap !== bestLapNum) return null;
                        const { cx, cy } = dotProps;
                        if (typeof cx !== 'number' || typeof cy !== 'number') return null;
                        return (
                          <g transform={`translate(${cx},${cy}) scale(1.25)`}>
                            <polygon
                              points="0,-8 2.35,-2.4 8,-2.35 3.2,1.4 4.8,7.8 0,4.8 -4.8,7.8 -3.2,1.4 -8,-2.35 -2.35,-2.4"
                              fill={color}
                              stroke="white"
                              strokeWidth={1.5}
                            />
                          </g>
                        );
                      }}
                    />
                  );
                })}
              </ComposedChart>
            </ResponsiveContainer>
          )}

          <Box
            sx={{
              width: '100%',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              alignItems: 'center',
              gap: 1.5,
              mt: 3,
              pt: 1,
              borderTop: '1px solid',
              borderColor: 'divider',
            }}
          >
            {bestLapsData.map((lap) => (
              <Box
                key={lap.driver}
                sx={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 1,
                  px: 1.5,
                  py: 0.5,
                  borderRadius: 1,
                  bgcolor: `${lap.color}10`,
                  border: `1px solid ${lap.color}30`,
                }}
              >
                <Box sx={{ width: 12, height: 12, backgroundColor: lap.color, borderRadius: '2px' }} />
                <Typography variant="caption" sx={{ fontWeight: 'medium', fontSize: '0.75rem' }}>
                  {lap.driver}
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.7rem' }}>
                  ({lap.timeFormatted})
                </Typography>
              </Box>
            ))}
          </Box>

          <Box sx={{ mt: 2, display: 'flex', justifyContent: 'center' }}>
            <Stack direction="row" spacing={1.5} alignItems="center">
              <ToggleButtonGroup
                value={bestLapsSubMode}
                exclusive
                onChange={(_, val) => val && setBestLapsSubMode(val)}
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
                <ToggleButton value="bars">ДИАГРАММА</ToggleButton>
                <ToggleButton value="stars">ГРАФИК</ToggleButton>
                <ToggleButton value="table">ТАБЛИЦА</ToggleButton>
              </ToggleButtonGroup>
            </Stack>
          </Box>
        </>
      ) : (
        <Box sx={{ textAlign: 'center', py: 8 }}>
          <Typography color="text.secondary">
            Нет данных о лучших кругах для выбранных гонщиков
          </Typography>
        </Box>
      )}
    </Box>
  );
};

export default BestLapsChart;