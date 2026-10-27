// src/components/race/DriversChampionshipTable.tsx
import React, { useState } from 'react';
import {
  Box,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  CircularProgress,
  Button,
  Dialog,
  DialogContent,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import Watermark from '../common/Watermark';
import DownloadIcon from '@mui/icons-material/Download';
import { getDriverColor, getTextColor } from '../utils/driverColors';
import PersonalChampionshipTable from './PersonalChampionshipTable';
import html2canvas from 'html2canvas';
import type { DataRow } from '../../types/data';
import { readText } from '../../utils/dataRow';

const TYPOGRAPHY = {
  family: {
    primary: "'Formula1-Regular_web_0'",
    mono: "'Formula1-Bold_web_0', 'JetBrains Mono', monospace",
    accent: "'Formula1-Regular_web_0', 'Titillium Web', sans-serif"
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

interface DriversChampionshipTableProps {
  data: DataRow[] | null;
  sessionType?: string;
  title?: string;
  year?: string;
  loading?: boolean;
  onRefresh?: () => void;
}

// Функция для получения кода гонщика из имени
const getDriverCode = (driverName: string): string => {
  if (!driverName) return 'UNK';
  const nameParts = driverName.split(' ');
  const lastName = nameParts[nameParts.length - 1];
  return lastName.slice(0, 3).toUpperCase();
};

// Функция для форматирования позиции
const formatPosition = (value: string): string => {
  if (!value || value === '') return '-';
  if (!isNaN(Number(value)) && value.trim() !== '') {
    return value;
  }
  if (value.toUpperCase().startsWith('N')) {
    return value;
  }
  return '-';
};

const getPodiumStyle = (position: string) => {
  const posNum = parseInt(position);

  if (position?.toUpperCase() === 'NC') {
    return {
      background: 'white',
      color: '#ff6b6b',
    };
  }
  if (isNaN(posNum)) return null;

  switch(posNum) {
    case 1:
      return {
        background: 'repeating-linear-gradient(45deg, #FFD700, #FFD700 10px, #FFC107 10px, #FFC107 20px)',
        color: '#1a1a1a',
        border: '1px solid #FFA500'
      };
    case 2:
      return {
        background: 'repeating-linear-gradient(45deg, #E0E0E0, #E0E0E0 10px, #B0B0B0 10px, #B0B0B0 20px)',
        color: '#1a1a1a',
        border: '1px solid #909090'
      };
    case 3:
      return {
        background: 'repeating-linear-gradient(45deg, #E8A860, #E8A860 10px, #B87333 10px, #B87333 20px)',
        color: '#1a1a1a',
        border: '1px solid #A0522D'
      };
    default:
      return null;
  }
};

// Общий стиль карточки с шрифтами
const cardStyle = {
  borderRadius: 1.5,
  px: 1.2,
  py: 0.4,
  display: 'inline-block',
  width: 'calc(100% - 12px)',
  textAlign: 'center',
  fontWeight: TYPOGRAPHY.weight.driver,
  fontFamily: TYPOGRAPHY.family.primary,
  fontSize: '0.9rem'
} as const;

const DriversChampionshipTable: React.FC<DriversChampionshipTableProps> = ({
  data,
  year,
  loading,
  onRefresh
}) => {
  const tableRef = React.useRef<HTMLDivElement>(null);
  const exportTableRef = React.useRef<HTMLDivElement>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
const [selectedDriver, setSelectedDriver] = useState<{
  name: string;
  code: string;
  total: string;
  positions: string[];
  pos: string;
} | null>(null);

const handleDriverClick = (driverName: string, driverCode: string, total: string, positions: string[], pos: string) => {
  setSelectedDriver({ name: driverName, code: driverCode, total, positions, pos });
  setDialogOpen(true);
};

  const onExportTable = async () => {
  if (!exportTableRef.current) return;

  const originalElement = exportTableRef.current;
  const clone = originalElement.cloneNode(true) as HTMLElement;

  // 1. Проходим по всем ячейкам подиума и заменяем фон
  const podiumCells = clone.querySelectorAll<HTMLElement>('[data-podium="true"]');
  podiumCells.forEach((cell) => {
    const pos = cell.getAttribute('data-position');
    if (pos === '1') {
      cell.style.background = '#FFD700'; // золото
      cell.style.border = '1px solid #FFA500';
    } else if (pos === '2') {
      cell.style.background = '#E0E0E0'; // серебро
      cell.style.border = '1px solid #909090';
    } else if (pos === '3') {
      cell.style.background = '#E8A860'; // бронза
      cell.style.border = '1px solid #A0522D';
    }
    cell.style.color = '#1a1a1a';
  });

  // 2. Явно задаём box-shadow для Total (ищем ячейки с текстом Total)
  const totalBoxes = clone.querySelectorAll<HTMLElement>('[data-total="true"]');
  totalBoxes.forEach((box) => {
    box.style.boxShadow = '2px 3px 3px rgba(0, 0, 0, 0.3)';
    box.style.backgroundColor = '#ffffff';
  });

  // 3. Временный div для рендера
  const tempDiv = document.createElement('div');
  tempDiv.style.position = 'fixed';
  tempDiv.style.top = '0';
  tempDiv.style.left = '0';
  tempDiv.style.zIndex = '10000';
  tempDiv.style.backgroundColor = '#cfcfcf';
  tempDiv.style.padding = '20px';
  tempDiv.appendChild(clone);
  document.body.appendChild(tempDiv);

  // Даём браузеру отрисовать стили
  await new Promise(resolve => setTimeout(resolve, 300));

  const canvas = await html2canvas(tempDiv, {
    scale: 2, // уменьшите до 2 – тени и градиенты работают стабильнее
    backgroundColor: '#cfcfcf',
    logging: false,
    useCORS: true,
    windowWidth: tempDiv.scrollWidth,
    windowHeight: tempDiv.scrollHeight,
  });

  // Скачивание...
  const link = document.createElement('a');
  const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
  link.download = `drivers_championship_${timestamp}.png`;
  link.href = canvas.toDataURL();
  link.click();

  document.body.removeChild(tempDiv);
};

  if (loading) {
    return (
      <Paper sx={{ p: 3, textAlign: 'center' }}>
        <CircularProgress />
        <Typography sx={{ mt: 2 }}>Загрузка данных чемпионата...</Typography>
      </Paper>
    );
  }

  if (!data || data.length === 0) {
    return (
      <Paper sx={{ p: 3, textAlign: 'center' }}>
        <Typography gutterBottom>Нет данных чемпионата</Typography>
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

  // Фильтруем данные: оставляем только строки, где в имени Driver есть точка
  const filteredData = data.filter(row => readText(row, 'Driver').includes('.'));

  if (filteredData.length === 0) {
    return (
      <Paper sx={{ p: 3, textAlign: 'center' }}>
        <Typography gutterBottom>Нет данных о гонщиках</Typography>
      </Paper>
    );
  }

  // Получаем названия колонок - только позиции (заканчиваются на _Pos)
  const allColumns = Object.keys(filteredData[0]).filter(key => !['Pos', 'Driver', 'Total'].includes(key));
  const positionColumns = allColumns.filter(col => col.endsWith('_Pos'));

  // Извлекаем названия этапов (убираем суффикс _Pos)
  const rounds = positionColumns.map(col => col.replace('_Pos', ''));

  return (
    <Box>
      <Box sx={{ mb: 2.5, display: 'flex', justifyContent: 'flex-end' }}>
        <Button
          variant="outlined"
          startIcon={<DownloadIcon />}
          onClick={onExportTable}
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

      <div ref={exportTableRef}>
        <Paper
          ref={tableRef}
          elevation={0}
          sx={{
            bgcolor: '#cfcfcf',
            borderRadius: 2,
            p: 2,
            position: 'relative',
            fontFamily: TYPOGRAPHY.family.primary,
            border: '1px solid #e8e8e8',
            boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
          }}
        >
          <Watermark opacity={0.12} color="#000" />

          <Typography variant="h6" gutterBottom sx={{ mb: 2, textAlign: 'center', color: 'black', fontSize: '1rem', fontWeight: 800, letterSpacing: '-0.02em', textTransform: 'uppercase', fontFamily: 'Formula1-Bold_web_0' }}>
            {'DRIVERS CHAMPIONSHIP'} {year ? `- ${year}` : ''}
          </Typography>

          <TableContainer sx={{ maxHeight: 1200, overflow: 'auto' }}>
            <Table stickyHeader size="small" sx={{ borderCollapse: 'separate', borderSpacing: '14px 0px' }}>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ bgcolor: '#cfcfcf', position: 'sticky', top: 0, minWidth: 20, border: 'none', p: 0.5 }}>
                    <Box sx={{ ...cardStyle, backgroundColor: '#333', color: '#fff', fontFamily: TYPOGRAPHY.family.mono }}>POS</Box>
                  </TableCell>
                  <TableCell sx={{ bgcolor: '#cfcfcf', position: 'sticky', top: 0, minWidth: 150, border: 'none', p: 0.5 }}>
                    <Box sx={{ ...cardStyle, backgroundColor: '#333', color: '#fff', fontFamily: TYPOGRAPHY.family.mono }}>DRIVER</Box>
                  </TableCell>
                  <TableCell sx={{ bgcolor: '#cfcfcf', position: 'sticky', top: 0, minWidth: 50, border: 'none', p: 0.5 }}>
                    <Box sx={{ ...cardStyle, backgroundColor: '#333', color: '#fff', fontFamily: TYPOGRAPHY.family.mono }}>TOTAL</Box>
                  </TableCell>
                  {rounds.map((round) => (
                    <TableCell
                      key={round}
                      sx={{ bgcolor: '#cfcfcf', position: 'sticky', top: 0, minWidth: 45, textAlign: 'center', border: 'none', p: 0.5 }}
                    >
                      <Box sx={{ ...cardStyle, backgroundColor: '#333', color: '#fff', fontSize: '0.8rem', fontFamily: TYPOGRAPHY.family.mono }}>{round}</Box>
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredData.map((row, idx) => {
                  const driverCode = getDriverCode(readText(row, 'Driver'));
                  const bgColor = getDriverColor(driverCode, year || '2026');
                  const textColor = getTextColor(bgColor);

                  return (
                    <TableRow key={idx} hover>
                      <TableCell sx={{ border: 'none', p: 0.5 }}>
                        <Box sx={{
                          ...cardStyle,
                          backgroundColor: '#c62828',
                          color: '#fff',
                          fontFamily: TYPOGRAPHY.family.mono,
                          fontSize: '0.9rem',
                          fontWeight: 800
                        }}>
                          {readText(row, 'Pos')}
                        </Box>
                      </TableCell>
                     <TableCell sx={{ border: 'none', p: 0.5, cursor: 'pointer' }} onClick={() => handleDriverClick(readText(row, 'Driver'), driverCode, readText(row, 'Total'), rounds.map(round => readText(row, round + '_Pos')), (idx + 1).toString())}>
                        <Box sx={{
                          ...cardStyle,
                          backgroundColor: bgColor,
                          color: textColor,
                          textAlign: 'left',
                          fontFamily: TYPOGRAPHY.family.primary,
                          whiteSpace: 'nowrap',
                          lineHeight: 1.3,
                          fontSize: '1.0rem',
                        }}>
                          {readText(row, 'Driver')}
                        </Box>
                      </TableCell>
                      <TableCell sx={{ border: 'none', p: 0.5 }}>
                        <Box data-total="true"
                         sx={{
                          ...cardStyle,
                          backgroundColor: '#ffffff',
                          color: '#333',
                          fontWeight: 800,
                          lineHeight: 1.0,
                          fontSize: '1.2rem',
                          fontFamily: TYPOGRAPHY.family.primary,
                          boxShadow: '2px 3px 3px rgba(0, 0, 0, 0.3)',
                        }}>
                          {readText(row, 'Total')}
                        </Box>
                      </TableCell>
                      {rounds.map((round) => {
                        const positionValue = readText(row, round + '_Pos');
                        const formattedPosition = formatPosition(positionValue);
                        const podiumStyle = getPodiumStyle(readText(row, round + '_Pos'));

                        return (
                          <TableCell key={round} sx={{ border: 'none', p: 0.5, textAlign: 'center' }}>
                            {podiumStyle ? (
                              <Box data-podium="true"
    data-position={readText(row, round + '_Pos')}
    sx={{
                                ...cardStyle,
                                ...podiumStyle,
                                minWidth: 30,
                                fontFamily: TYPOGRAPHY.family.mono
                              }}>
                                {formattedPosition}
                              </Box>
                            ) : (
                              <Box sx={{
                                ...cardStyle,
                                backgroundColor: '#ffffff',
                                color: '#333',
                                minWidth: 30,
                                fontFamily: TYPOGRAPHY.family.mono,
                                boxShadow: 'none'
                              }}>
                                {formattedPosition}
                              </Box>
                            )}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>

          <Box sx={{ mt: 1.5, pt: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography sx={{ color: '#aaa', fontSize: '0.45rem', fontFamily: TYPOGRAPHY.family.primary }}>
              F1Party Dashboard
            </Typography>
          </Box>
        </Paper>
      </div>
      <Dialog
  open={dialogOpen}
  onClose={() => setDialogOpen(false)}
  maxWidth="xs"          // ← "xs" вместо "md" (самый узкий)
  fullWidth
  PaperProps={{ sx: { height: 'auto', maxHeight: '80vh', maxWidth: '650px' } }}
>
  <DialogContent sx={{ p: 0, height: '100%' }}>
    {selectedDriver && (
      <PersonalChampionshipTable
        driverName={selectedDriver.name}
        driverCode={selectedDriver.code}
        total={selectedDriver.total}
        rounds={rounds}
        positions={selectedDriver.positions}
        year={year}
        championshipPosition={selectedDriver.pos}
      />
    )}
  </DialogContent>
</Dialog>
    </Box>
  );
};

export default DriversChampionshipTable;