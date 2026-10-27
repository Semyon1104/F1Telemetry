import React, { useState, useEffect } from 'react';
import { API_BASE_URL } from '../../services/api';
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  LabelList,
} from 'recharts';
import {
  Box,
  Typography,
} from '@mui/material';
import { getDriverColor, getTextColor } from '../utils/driverColors';
import { getDriverEmblem } from '../../utils/driverAssets';
import type { ChartLabelProps } from '../../types/charts';

// Единый шрифт для всего графика
const CHART_FONT_FAMILY = "'Formula1-Bold_web_0'";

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
  chartData: Array<{ lap: number } & Record<string, number | null>>;
  selectedDrivers: string[];
  colorPalette: string[];
  formatTime: (seconds: number) => string;
  yDomain: [number, number];
  bestLapsSubMode: 'bars' | 'stars' | 'table';
  bestLapsTickDrivers?: string[];
  bestLapsTickTimes?: number[];
  bestBarsDomain?: [number, number] | ['auto', 'auto'];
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

// Функция для определения размера шрифта в зависимости от количества гонщиков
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

  const offset = 8;
  const labelX = Number(x) + Number(width) + offset;
  const labelY = Number(y) + Number(height) / 2;
  const fontSize = getLabelFontSize(driverCount);

  return (
    <text
      x={labelX}
      y={labelY}
      textAnchor="start"
      dominantBaseline="middle"
      fill="#ffffff"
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

const BestLapsChart: React.FC<BestLapsChartProps> = ({
  bestLapsData,
  chartData,
  selectedDrivers,
  formatTime,
  yDomain,
  bestLapsSubMode,
  bestBarsDomain = ['auto', 'auto'],
  bestLapNumByDriver = new Map(),
  raceTitle = '',
  year = '',
  sessionType = ''
}) => {
  const [fastestLapsData, setFastestLapsData] = useState<FastestLapData[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (bestLapsSubMode === 'table' && raceTitle) {
      const loadFastestLaps = async () => {
        setLoading(true);
        try {
          const raceKey = encodeURIComponent(raceTitle.split(' - ')[0]);
          const response = await fetch(
            `${API_BASE_URL}/api/fastest-laps/${raceKey}?year=${year}&session=${sessionType || 'race'}`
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

  // Динамическая толщина полос в зависимости от количества гонщиков
  const getBarSize = () => {
    const count = bestLapsData.length;
    if (count <= 3) return 80;
    if (count <= 5) return 60;
    if (count <= 8) return 45;
    if (count <= 12) return 35;
    return 25;
  };

  // Динамическая ширина YAxis в зависимости от количества гонщиков
  const getYAxisWidth = () => {
    const count = bestLapsData.length;
    if (count <= 3) return 100;
    if (count <= 5) return 90;
    if (count <= 8) return 85;
    return 80;
  };

  const renderContent = () => {
    if (bestLapsSubMode === 'table') {
      return (
        <>
          {loading ? (
            <Typography sx={{ textAlign: 'center', py: 4 }}>Загрузка...</Typography>
          ) : fastestLapsData.length === 0 ? (
            <Typography sx={{ textAlign: 'center', py: 4 }}>Нет данных о лучших кругах</Typography>
          ) : (
            <Box sx={{ bgcolor: '#ffffff', borderRadius: 2, overflow: 'hidden', border: '1px solid #ececec' }}>
              {/* Заголовки */}
              <Box sx={{ display: 'grid', gridTemplateColumns: '60px 50px 250px 1fr 100px 80px 100px 100px 100px', bgcolor: '#fafafa', borderBottom: '1px solid #ececec', px: 2, py: 0.8 }}>
                <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, fontFamily: CHART_FONT_FAMILY, letterSpacing: '0.5px', color: 'black' }}>POS</Typography>
                <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, fontFamily: CHART_FONT_FAMILY, letterSpacing: '0.5px', color: 'black' }}>No</Typography>
                <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, fontFamily: CHART_FONT_FAMILY, letterSpacing: '0.5px', color: 'black' }}>DRIVER</Typography>
                <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, fontFamily: CHART_FONT_FAMILY, letterSpacing: '0.5px', color: 'black' }}> </Typography>
                <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, fontFamily: CHART_FONT_FAMILY, letterSpacing: '0.5px', color: 'black', textAlign: 'center' }}>TIME</Typography>
                <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, fontFamily: CHART_FONT_FAMILY, letterSpacing: '0.5px', color: 'black', textAlign: 'right' }}>LAP</Typography>
                <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, fontFamily: CHART_FONT_FAMILY, letterSpacing: '0.5px', color: 'black', textAlign: 'right' }}>GAP</Typography>
                <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, fontFamily: CHART_FONT_FAMILY, letterSpacing: '0.5px', color: 'black', textAlign: 'right' }}>INT</Typography>
                <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, fontFamily: CHART_FONT_FAMILY, letterSpacing: '0.5px', color: 'black', textAlign: 'center' }}>KM/H</Typography>
              </Box>

              {/* Строки данных */}
              {fastestLapsData.map((row, idx) => {
                const driverCode = getDriverCode(row.Driver);
                const bgColor = getDriverColor(driverCode, year);
                const textColor = getTextColor(bgColor);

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
                      fontSize: '1rem',
                      fontWeight: 800,
                      fontFamily: CHART_FONT_FAMILY,
                      letterSpacing: '0rem',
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
                      fontWeight: 800,
                      fontFamily: CHART_FONT_FAMILY,
                      color: textColor,
                      lineHeight: 1,
                      py: 0,
                    }}>
                      {row.No}
                    </Typography>

                    {/* Гонщик */}
                    <Typography sx={{
                      fontSize: '1.1rem',
                      fontWeight: 700,
                      fontFamily: CHART_FONT_FAMILY,
                      letterSpacing: '-0.01em',
                      color: textColor,
                      lineHeight: 1,
                      py: 0,
                      whiteSpace: 'nowrap',
                    }}>
                      {row.Driver}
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

                    {/* Время */}
                    <Typography sx={{
                      fontSize: '1rem',
                      fontWeight: 600,
                      fontFamily: CHART_FONT_FAMILY,
                      color: textColor,
                      textAlign: 'right',
                    }}>
                      {row.Time}
                    </Typography>

                    {/* Круг */}
                    <Typography sx={{
                      fontSize: '1rem',
                      fontWeight: 600,
                      fontFamily: CHART_FONT_FAMILY,
                      color: textColor,
                      textAlign: 'right',
                    }}>
                      {row.ON}
                    </Typography>

                    {/* До лидера */}
                    <Typography sx={{
                      fontSize: '0.9rem',
                      fontWeight: 600,
                      fontFamily: CHART_FONT_FAMILY,
                      color: textColor,
                      textAlign: 'right',
                    }}>
                      {row.Gap || '-'}
                    </Typography>

                    {/* Интервал */}
                    <Typography sx={{
                      fontSize: '0.9rem',
                      fontWeight: 600,
                      fontFamily: CHART_FONT_FAMILY,
                      color: textColor,
                      textAlign: 'right',
                    }}>
                      {row.Int || '-'}
                    </Typography>

                    {/* Скорость */}
                    <Typography sx={{
                      fontSize: '0.9rem',
                      fontWeight: 600,
                      fontFamily: CHART_FONT_FAMILY,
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

          <Box sx={{ mt: 2, pt: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography sx={{ color: '#aaa', fontSize: '0.5rem', fontFamily: CHART_FONT_FAMILY }}>
              F1Party Dashboard
            </Typography>
          </Box>
        </>
      );
    }

    if (bestLapsSubMode === 'bars') {
      const preparedData = bestLapsData.map((item) => ({
        ...item,
        color: getDriverColor(getDriverCode(item.driver), year || '2026')
      }));
      preparedData.sort((a, b) => a.time - b.time);
      const driverCount = preparedData.length;
      const rightMargin = 150; // Увеличенный правый отступ для меток

      return (
        <>
          <ResponsiveContainer width="100%" height={500}>
            <ComposedChart
              data={preparedData}
              layout="vertical"
              margin={{ top: 20, right: rightMargin, left: 80, bottom: 40 }}
            >
              <CartesianGrid/>
              <XAxis
                type="number"
                tickFormatter={formatTime}
                tick={{
                  fontSize: 11,
                  fontFamily: CHART_FONT_FAMILY,
                  fontWeight: 500,
                  fill: '#666'
                }}
                tickCount={6}
                minTickGap={30}
                domain={bestBarsDomain}
                label={{
                  value: 'Lap time',
                  position: 'bottom',
                  offset: 20,
                  fontSize: 11,
                  fontFamily: CHART_FONT_FAMILY,
                  fill: '#888'
                }}
              />
              <YAxis
                type="category"
                dataKey="driver"
                tick={{
                  fontSize: 12,
                  fontWeight: 'bold',
                  fontFamily: CHART_FONT_FAMILY,
                  fill: '#333'
                }}
                width={getYAxisWidth()}
                interval={0}
                minTickGap={0}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const data = payload[0].payload;
                    return (
                      <Box sx={{ bgcolor: 'white', p: 1.5, border: '1px solid #ddd', borderRadius: 1, boxShadow: 2 }}>
                        <Typography variant="body2" fontWeight="bold" sx={{ color: data.color, fontFamily: CHART_FONT_FAMILY }}>
                          {data.driver}
                        </Typography>
                        <Typography variant="body2" sx={{ fontFamily: CHART_FONT_FAMILY }}>
                          Lap: {data.lap}
                        </Typography>
                        <Typography variant="body2" sx={{ fontWeight: 'bold', color: data.color, fontFamily: CHART_FONT_FAMILY }}>
                          Time: {data.timeFormatted}
                        </Typography>
                      </Box>
                    );
                  }
                  return null;
                }}
              />
              <Bar dataKey="time" name="Лучший круг" barSize={getBarSize()}>
                <LabelList
                  dataKey="timeFormatted"
                  content={(props) => renderCustomizedLabel({ ...props, driverCount })}
                />
                {preparedData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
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
              mt: 0,
            }}
          >
            {preparedData.map((item) => {
              const textColor = getTextColor(item.color);
              return (
                <Box
                  key={item.driver}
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
                  <Typography variant="caption" sx={{ fontFamily: CHART_FONT_FAMILY, fontSize: '0.8rem', color: textColor, fontWeight: 600 }}>
                    {item.driver}
                  </Typography>
                  <Typography variant="caption" sx={{ fontFamily: CHART_FONT_FAMILY, fontSize: '0.75rem', color: textColor }}>
                    ({item.timeFormatted})
                  </Typography>
                </Box>
              );
            })}
          </Box>
        </>
      );
    }

    // stars mode - график с эволюцией времени по кругам
    return (
      <>
        {bestLapsData.length > 0 ? (
          <>
            <ResponsiveContainer width="100%" height={500}>
              <ComposedChart data={chartData} margin={{ top: 20, right: 40, left: 30, bottom: 40 }}>
                <CartesianGrid/>
                <XAxis
                  dataKey="lap"
                  label={{
                    value: 'LAP NUMBER',
                    position: 'insideBottom',
                    offset: -10,
                    fontSize: 11,
                    fontFamily: CHART_FONT_FAMILY,
                    fontWeight: 600,
                    fill: '#333'
                  }}
                  tick={{
                    fontSize: 10,
                    fontFamily: CHART_FONT_FAMILY,
                    fontWeight: 500,
                    fill: '#555'
                  }}
                  interval={Math.floor(chartData.length / 15)}
                />
                <YAxis
                  tickFormatter={formatTime}
                  domain={yDomain}
                  label={{
                    value: 'LAP TIME',
                    angle: -90,
                    position: 'insideLeft',
                    offset: -10,
                    fontSize: 11,
                    fontFamily: CHART_FONT_FAMILY,
                    fontWeight: 600,
                    fill: '#333'
                  }}
                  tick={{
                    fontSize: 10,
                    fontFamily: CHART_FONT_FAMILY,
                    fontWeight: 500,
                    fill: '#555'
                  }}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      return (
                        <Box sx={{ bgcolor: 'white', p: 1.5, border: '1px solid #ccc', borderRadius: 1, boxShadow: 1 }}>
                          <Typography variant="body2" fontWeight="bold" sx={{ fontFamily: CHART_FONT_FAMILY, mb: 0.5 }}>
                            LAP {label}
                          </Typography>
                          {payload.map((entry, index) => (
                            <Typography key={index} variant="body2" sx={{ color: entry.color, fontFamily: CHART_FONT_FAMILY }}>
                              {entry.name}: {formatTime(Number(entry.value ?? 0))}
                            </Typography>
                          ))}
                        </Box>
                      );
                    }
                    return null;
                  }}
                />
                {(() => {
                  const driversWithColors = selectedDrivers.map((driver) => {
                    const driverCode = getDriverCode(driver);
                    const color = getDriverColor(driverCode, year || '2026');
                    return { driver, color };
                  });

                  driversWithColors.sort((a, b) => a.driver.localeCompare(b.driver));

                  const colorOccurrence: { [key: string]: number } = {};
                  const driversWithDash = driversWithColors.map(({ driver, color }) => {
                    if (!colorOccurrence[color]) {
                      colorOccurrence[color] = 0;
                    }
                    colorOccurrence[color]++;
                    const isDash = colorOccurrence[color] > 1;
                    return { driver, color, isDash };
                  });

                  return driversWithDash.map(({ driver, color, isDash }) => {
                    const needsOutline = getTextColor(color) === '#000';
                    const bestLapNum = bestLapNumByDriver.get(driver);

                    return (
                      <Line
                        key={driver}
                        type="monotone"
                        dataKey={driver}
                        stroke={color}
                        strokeWidth={2}
                        strokeDasharray={isDash ? '5 5' : 'none'}
                        dot={(dotProps: { cx?: number; cy?: number; payload?: { lap?: number } }) => {
                          const lap = dotProps?.payload?.lap;
                          if (bestLapNum === undefined || lap !== bestLapNum) return null;
                          const { cx, cy } = dotProps;
                          if (typeof cx !== 'number' || typeof cy !== 'number') return null;
                          return (
                            <g transform={`translate(${cx},${cy}) scale(1.25)`}>
                              <polygon
                                points="0,-8 2.35,-2.4 8,-2.35 3.2,1.4 4.8,7.8 0,4.8 -4.8,7.8 -3.2,1.4 -8,-2.35 -2.35,-2.4"
                                fill={color}
                                stroke={isDash ? '#333' : 'white'}
                                strokeWidth={isDash ? 1.0 : 1.0}
                                strokeDasharray={isDash ? '2 1' : 'none'}
                              />
                            </g>
                          );
                        }}
                        activeDot={{ r: 7, fill: color, stroke: needsOutline ? '#333' : 'white', strokeWidth: 2 }}
                        connectNulls={false}
                      />
                    );
                  });
                })()}
              </ComposedChart>
            </ResponsiveContainer>

            <Box
              sx={{
                width: '100%',
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'center',
                alignItems: 'center',
                gap: 1,
                mt: -1,
                pt: 1,
              }}
            >
              {(() => {
                const driversWithColors = selectedDrivers.map((driver) => {
                  const driverCode = getDriverCode(driver);
                  const color = getDriverColor(driverCode, year || '2026');
                  return { driver, color };
                });

                driversWithColors.sort((a, b) => a.driver.localeCompare(b.driver));

                const colorOccurrence: { [key: string]: number } = {};
                const driversWithDash = driversWithColors.map(({ driver, color }) => {
                  if (!colorOccurrence[color]) {
                    colorOccurrence[color] = 0;
                  }
                  colorOccurrence[color]++;
                  const isDash = colorOccurrence[color] > 1;
                  return { driver, color, isDash };
                });

                return driversWithDash.map(({ driver, color, isDash }) => {
                  const textColor = getTextColor(color);
                  const bestLapEntry = bestLapsData.find(d => d.driver === driver);

                  let borderStyle = 'none';
                  if (isDash) {
                    borderStyle = `2px dashed #333`;
                  }

                  return (
                    <Box
                      key={driver}
                      sx={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 1,
                        px: 1.5,
                        py: 0.3,
                        borderRadius: 1,
                        bgcolor: color,
                        border: borderStyle,
                        boxShadow: '0 1px 2px rgba(0,0,0,0.1)',
                      }}
                    >
                      <Typography variant="caption" sx={{ fontFamily: CHART_FONT_FAMILY, fontSize: '0.75rem', color: textColor, fontWeight: 500 }}>
                        {driver}
                      </Typography>
                      {bestLapEntry && (
                        <Typography variant="caption" sx={{ fontFamily: CHART_FONT_FAMILY, fontSize: '0.65rem', color: textColor }}>
                          ({bestLapEntry.timeFormatted})
                        </Typography>
                      )}
                    </Box>
                  );
                });
              })()}
            </Box>
          </>
        ) : (
          <Box sx={{ textAlign: 'center', py: 8 }}>
            <Typography color="text.secondary" sx={{ fontFamily: CHART_FONT_FAMILY }}>
              Нет данных о лучших кругах для выбранных гонщиков
            </Typography>
          </Box>
        )}
      </>
    );
  };

  return (
    <Box>
      {renderContent()}
    </Box>
  );
};

export default BestLapsChart;