import React, { useState, useEffect } from 'react';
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
import { Box, Typography, Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper } from '@mui/material';
import { getDriverColor, getTextColor } from '../utils/driverColors';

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

  // Загрузка данных из race_fastest_laps.csv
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
  }, [bestLapsSubMode, raceTitle, year]);

  const getDriverCodeFromName = (driverName: string): string => {
    const parts = driverName.split(' ');
    return parts[parts.length - 1].slice(0, 3).toUpperCase();
  };

  if (bestLapsSubMode === 'table') {
    return (
      <Box>
        <Typography variant="h6" gutterBottom sx={{ mb: 2, textAlign: 'center' }}>
          Лучшие круги гонки
        </Typography>

        {loading ? (
          <Typography sx={{ textAlign: 'center', py: 4 }}>Загрузка...</Typography>
        ) : fastestLapsData.length === 0 ? (
          <Typography sx={{ textAlign: 'center', py: 4 }}>Нет данных о лучших кругах</Typography>
        ) : (
          <TableContainer component={Paper} sx={{ maxHeight: 900, overflow: 'auto' }}>
            <Table stickyHeader size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 'bold', fontSize: '0.7rem', padding: '4px 6px' }}>Поз.</TableCell>
                  <TableCell sx={{ fontWeight: 'bold', fontSize: '0.7rem', padding: '4px 6px' }}>№</TableCell>
                  <TableCell sx={{ fontWeight: 'bold', fontSize: '0.7rem', padding: '4px 6px' }}>Гонщик</TableCell>
                  <TableCell sx={{ fontWeight: 'bold', fontSize: '0.7rem', padding: '4px 6px' }}>Время</TableCell>
                  <TableCell sx={{ fontWeight: 'bold', fontSize: '0.7rem', padding: '4px 6px' }}>Круг</TableCell>
                  <TableCell sx={{ fontWeight: 'bold', fontSize: '0.7rem', padding: '4px 6px' }}>До лидера</TableCell>
                  <TableCell sx={{ fontWeight: 'bold', fontSize: '0.7rem', padding: '4px 6px' }}>Интервал</TableCell>
                  <TableCell sx={{ fontWeight: 'bold', fontSize: '0.7rem', padding: '4px 6px' }}>Средняя скорость, км/ч</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {fastestLapsData.map((row, idx) => {
                  const driverCode = getDriverCodeFromName(row.Driver);
                  const bgColor = getDriverColor(driverCode, year);
                  const textColor = getTextColor(bgColor);

                  return (
                    <TableRow key={idx} hover sx={{ backgroundColor: bgColor }}>
                      <TableCell sx={{ fontWeight: 'bold', fontSize: '0.7rem', padding: '4px 6px', color: textColor, fontWeight: 'bold' , borderRight: '1px solid rgba(0,0,0,0.1)'}}>
                        {row.Pos}
                      </TableCell>
                      <TableCell sx={{ fontWeight: 'bold', fontSize: '0.7rem', padding: '4px 6px', color: textColor , borderRight: '1px solid rgba(0,0,0,0.1)'}}>
                        {row.No}
                      </TableCell>
                      <TableCell sx={{ fontWeight: 'bold', fontSize: '0.7rem', padding: '4px 6px', color: textColor, fontWeight: 500 , borderRight: '1px solid rgba(0,0,0,0.1)'}}>
                        {row.Driver}
                      </TableCell>
                      <TableCell sx={{ fontWeight: 'bold', fontSize: '0.7rem', padding: '4px 6px', fontFamily: 'monospace', color: textColor , borderRight: '1px solid rgba(0,0,0,0.1)'}}>
                        {row.Time}
                      </TableCell>
                      <TableCell sx={{ fontWeight: 'bold', fontSize: '0.7rem', padding: '4px 6px', fontFamily: 'monospace', color: textColor , borderRight: '1px solid rgba(0,0,0,0.1)'}}>
                        {row.ON}
                      </TableCell>
                      <TableCell sx={{ fontWeight: 'bold', fontSize: '0.7rem', padding: '4px 6px', fontFamily: 'monospace', color: textColor , borderRight: '1px solid rgba(0,0,0,0.1)'}}>
                        {row.Gap || '-'}
                      </TableCell>
                      <TableCell sx={{ fontWeight: 'bold', fontSize: '0.7rem', padding: '4px 6px', fontFamily: 'monospace', color: textColor , borderRight: '1px solid rgba(0,0,0,0.1)'}}>
                        {row.Int || '-'}
                      </TableCell>
                      <TableCell sx={{ fontWeight: 'bold', fontSize: '0.7rem', padding: '4px 6px', fontFamily: 'monospace', color: textColor , borderRight: '1px solid rgba(0,0,0,0.1)'}}>
                        {row['KM/H'] || '-'}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}

        <Box sx={{ mt: 2, display: 'flex', justifyContent: 'center' }}>
          <Box sx={{ display: 'flex', gap: 1, p: 0.5, border: '1px solid', borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper' }}>
            <Button size="small" variant={bestLapsSubMode === 'bars' ? 'contained' : 'text'} onClick={() => setBestLapsSubMode('bars')}>
              Диаграмма
            </Button>
            <Button size="small" variant={bestLapsSubMode === 'stars' ? 'contained' : 'text'} onClick={() => setBestLapsSubMode('stars')}>
              График
            </Button>
            <Button size="small" variant={bestLapsSubMode === 'table' ? 'contained' : 'text'} onClick={() => setBestLapsSubMode('table')}>
              Таблица
            </Button>
          </Box>
        </Box>
      </Box>
    );
  }

  // Существующий код для диаграммы и графика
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
            <Box sx={{ display: 'flex', gap: 1, p: 0.5, border: '1px solid', borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper' }}>
              <Button size="small" variant={bestLapsSubMode === 'bars' ? 'contained' : 'text'} onClick={() => setBestLapsSubMode('bars')}>
                Диаграмма
              </Button>
              <Button size="small" variant={bestLapsSubMode === 'stars' ? 'contained' : 'text'} onClick={() => setBestLapsSubMode('stars')}>
                График
              </Button>
              <Button size="small" variant={bestLapsSubMode === 'table' ? 'contained' : 'text'} onClick={() => setBestLapsSubMode('table')}>
                Таблица
              </Button>
            </Box>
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