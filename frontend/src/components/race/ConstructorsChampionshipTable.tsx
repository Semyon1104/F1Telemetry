// src/components/race/ConstructorsChampionshipTable.tsx
import React from 'react';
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
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import Watermark from '../common/Watermark';
import DownloadIcon from '@mui/icons-material/Download';
import html2canvas from 'html2canvas';

import type { DataRow, DataValue } from '../../types/data';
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

interface ConstructorsChampionshipTableProps {
  data: DataRow[] | null;
  sessionType?: string;
  title?: string;
  year?: string;
  loading?: boolean;
  onRefresh?: () => void;
}

const getConstructorColor = (constructorName: string): string => {
  const name = constructorName.toLowerCase();
  if (name.includes('mclaren')) return '#FF8000';
  if (name.includes('mercedes')) return '#00D2BE';
  if (name.includes('ferrari')) return '#E3002C';
  if (name.includes('red bull')) return '#1E41B0';
  if (name.includes('alpine')) return '#FF69B4';
  if (name.includes('haas')) return '#000000';
  if (name.includes('racing bulls') || name.includes('bulls')) return '#FFFFFF';
  if (name.includes('williams')) return '#2D9CDB';
  if (name.includes('audi')) return '#808080';
  if (name.includes('cadillac')) return '#8B4513';
  if (name.includes('aston')) return '#006F62';
  return '#888888';
};

const getTextColorForBg = (bgColor: string): string => {
  const r = parseInt(bgColor.slice(1,3), 16);
  const g = parseInt(bgColor.slice(3,5), 16);
  const b = parseInt(bgColor.slice(5,7), 16);
  const brightness = (r * 299 + g * 587 + b * 114) / 1000;
  return brightness > 128 ? '#000000' : '#ffffff';
};

const getPodiumStyle = (position: string) => {
  if (!position || position === '') return null;
  const posNum = parseInt(position);
  const upperPos = position.toUpperCase();
  if (upperPos === 'NC') return { background: 'white', color: '#ff6b6b' };
  if (isNaN(posNum)) return null;
  switch(posNum) {
    case 1: return { background: '#FFD700', color: '#1a1a1a', border: '1px solid #FFA500' };
    case 2: return { background: '#E0E0E0', color: '#1a1a1a', border: '1px solid #909090' };
    case 3: return { background: '#E8A860', color: '#1a1a1a', border: '1px solid #A0522D' };
    default: return null;
  }
};

const formatPosition = (value: DataValue): string => {
  if (value === null || value === undefined || value === '') return '-';
  const strValue = String(value);
  if (!isNaN(Number(strValue)) && strValue.trim() !== '') return strValue;
  if (strValue.toUpperCase().startsWith('N')) return strValue;
  return '-';
};

const ConstructorsChampionshipTable: React.FC<ConstructorsChampionshipTableProps> = ({
  data,
  title,
  year,
  loading,
  onRefresh
}) => {
  const tableRef = React.useRef<HTMLDivElement>(null);
  const exportTableRef = React.useRef<HTMLDivElement>(null);

  // Экспорт через построение независимой HTML-таблицы
  const onExportTable = async () => {
  if (!exportTableRef.current) return;
  const filtered = (data || []).filter(row => readText(row, 'Constructor').trim() !== '');
  if (filtered.length === 0) return;

  const allColumns = Object.keys(filtered[0]).filter(key => !['Pos', 'Constructor', 'Total'].includes(key));
  const roundNamesSet = new Set<string>();
  allColumns.forEach(col => {
    const match = col.match(/^(.*?)_(Points|Pos1|Pos2)$/);
    if (match) roundNamesSet.add(match[1]);
  });
  const rounds = Array.from(roundNamesSet);

  const tempDiv = document.createElement('div');
  tempDiv.style.backgroundColor = '#cfcfcf';
  tempDiv.style.padding = '20px';
  tempDiv.style.display = 'inline-block';
  tempDiv.style.fontFamily = TYPOGRAPHY.family.primary;

  const table = document.createElement('table');
  table.style.borderCollapse = 'separate';
  table.style.borderSpacing = '10px 8px'; // горизонтальные и вертикальные отступы
  table.style.fontSize = '0.9rem';

  const caption = document.createElement('div');
  caption.style.textAlign = 'center';
  caption.style.fontSize = '1rem';
  caption.style.fontWeight = '800';
  caption.style.fontFamily = 'Formula1-Bold_web_0';
  caption.style.marginBottom = '1rem';
  caption.style.textTransform = 'uppercase';
  caption.innerText = `CONSTRUCTORS CHAMPIONSHIP ${year ? `- ${year}` : ''}`;
  tempDiv.appendChild(caption);

  const thead = document.createElement('thead');
  const headerRow = document.createElement('tr');
  const headers = ['POS', 'CONSTRUCTOR', 'TOTAL', ...rounds];
  const cellPadding = '6px 10px'; // чуть уменьшили горизонтальные отступы, чтобы карточки были поуже
  headers.forEach(h => {
    const th = document.createElement('th');
    th.style.backgroundColor = '#333';
    th.style.color = '#fff';
    th.style.borderRadius = '12px';
    th.style.padding = cellPadding;
    th.style.fontFamily = TYPOGRAPHY.family.mono;
    th.style.fontWeight = 'bold';
    th.style.fontSize = '0.8rem';
    th.style.textAlign = 'center';
    th.innerText = h;
    headerRow.appendChild(th);
  });
  thead.appendChild(headerRow);
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  filtered.forEach(row => {
    const tr = document.createElement('tr');

    // POS
    const tdPos = document.createElement('td');
    tdPos.style.backgroundColor = '#c62828';
    tdPos.style.color = '#fff';
    tdPos.style.borderRadius = '12px';
    tdPos.style.padding = cellPadding;
    tdPos.style.fontFamily = TYPOGRAPHY.family.mono;
    tdPos.style.fontWeight = 'bold';
    tdPos.style.textAlign = 'center';
    tdPos.innerText = readText(row, 'Pos');
    tr.appendChild(tdPos);

    // Constructor
    const constColor = getConstructorColor(readText(row, 'Constructor'));
    const constTextColor = getTextColorForBg(constColor);
    const tdConst = document.createElement('td');
    tdConst.style.backgroundColor = constColor;
    tdConst.style.color = constTextColor;
    tdConst.style.borderRadius = '12px';
    tdConst.style.padding = cellPadding;
    tdConst.style.fontFamily = TYPOGRAPHY.family.primary;
    tdConst.style.fontWeight = '600';
    tdConst.style.textAlign = 'left';
    tdConst.style.whiteSpace = 'nowrap';
    tdConst.innerText = readText(row, 'Constructor');
    tr.appendChild(tdConst);

    // Total
    const tdTotal = document.createElement('td');
    tdTotal.style.backgroundColor = '#ffffff';
    tdTotal.style.color = '#333';
    tdTotal.style.borderRadius = '12px';
    tdTotal.style.padding = cellPadding;
    tdTotal.style.fontFamily = TYPOGRAPHY.family.mono;
    tdTotal.style.fontWeight = '800';
    tdTotal.style.fontSize = '1.2rem';
    tdTotal.style.textAlign = 'center';
    tdTotal.style.boxShadow = '2px 3px 3px rgba(0,0,0,0.3)';
    tdTotal.innerText = readText(row, 'Total');
    tr.appendChild(tdTotal);

    // Этапы
    rounds.forEach(round => {
      const points = row[`${round}_Points`] || '';
      const pos1 = row[`${round}_Pos1`] || '';
      const pos2 = row[`${round}_Pos2`] || '';
      const tdRound = document.createElement('td');
      tdRound.style.backgroundColor = '#ffffff';
      tdRound.style.borderRadius = '12px';
      tdRound.style.padding = cellPadding;
      tdRound.style.minWidth = '60px'; // уменьшили с 70px
      tdRound.style.textAlign = 'center';

      const pointsSpan = document.createElement('div');
      pointsSpan.style.fontSize = '1.1rem'; // чуть уменьшили
      pointsSpan.style.fontWeight = '800';
      pointsSpan.style.fontFamily = TYPOGRAPHY.family.mono;
      pointsSpan.style.color = '#333';
      pointsSpan.innerText = formatPosition(points);

      const posContainer = document.createElement('div');
      posContainer.style.display = 'flex';
      posContainer.style.justifyContent = 'space-between';
      posContainer.style.gap = '6px';
      posContainer.style.marginTop = '6px';

      const pos1Style = getPodiumStyle(String(pos1));
      const pos2Style = getPodiumStyle(String(pos2));

      const pos1Span = document.createElement('span');
      pos1Span.style.fontSize = '0.7rem';
      pos1Span.style.fontWeight = '600';
      pos1Span.style.fontFamily = TYPOGRAPHY.family.mono;
      pos1Span.style.borderRadius = '12px';
      pos1Span.style.padding = '2px 5px';
      pos1Span.style.minWidth = '22px';
      pos1Span.style.display = 'inline-block';
      pos1Span.style.textAlign = 'center';
      if (pos1Style) {
        pos1Span.style.background = pos1Style.background;
        pos1Span.style.color = pos1Style.color;
        if (pos1Style.border) pos1Span.style.border = pos1Style.border;
      } else {
        pos1Span.style.backgroundColor = 'rgba(0,0,0,0.1)';
        pos1Span.style.color = '#333';
      }
      pos1Span.innerText = formatPosition(pos1);

      const pos2Span = document.createElement('span');
      pos2Span.style.fontSize = '0.7rem';
      pos2Span.style.fontWeight = '600';
      pos2Span.style.fontFamily = TYPOGRAPHY.family.mono;
      pos2Span.style.borderRadius = '12px';
      pos2Span.style.padding = '2px 5px';
      pos2Span.style.minWidth = '22px';
      pos2Span.style.display = 'inline-block';
      pos2Span.style.textAlign = 'center';
      if (pos2Style) {
        pos2Span.style.background = pos2Style.background;
        pos2Span.style.color = pos2Style.color;
        if (pos2Style.border) pos2Span.style.border = pos2Style.border;
      } else {
        pos2Span.style.backgroundColor = 'rgba(0,0,0,0.1)';
        pos2Span.style.color = '#333';
      }
      pos2Span.innerText = formatPosition(pos2);

      posContainer.appendChild(pos1Span);
      posContainer.appendChild(pos2Span);

      tdRound.appendChild(pointsSpan);
      tdRound.appendChild(posContainer);
      tr.appendChild(tdRound);
    });

    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  tempDiv.appendChild(table);

  const watermark = document.createElement('div');
  watermark.style.position = 'absolute';
  watermark.style.bottom = '10px';
  watermark.style.right = '10px';
  watermark.style.fontSize = '0.45rem';
  watermark.style.color = '#aaa';
  watermark.style.fontFamily = TYPOGRAPHY.family.primary;
  watermark.innerText = 'F1Party Dashboard';
  tempDiv.style.position = 'relative';
  tempDiv.appendChild(watermark);

  document.body.appendChild(tempDiv);
  await new Promise(resolve => setTimeout(resolve, 200));

  const canvas = await html2canvas(tempDiv, {
    scale: 2,
    backgroundColor: '#cfcfcf',
    logging: false,
    useCORS: true,
    windowWidth: tempDiv.scrollWidth,
    windowHeight: tempDiv.scrollHeight,
  });

  const link = document.createElement('a');
  const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
  link.download = `constructors_championship_${timestamp}.png`;
  link.href = canvas.toDataURL();
  link.click();

  document.body.removeChild(tempDiv);
};

  if (loading) {
    return (
      <Paper sx={{ p: 3, textAlign: 'center' }}>
        <CircularProgress />
        <Typography sx={{ mt: 2 }}>Загрузка данных чемпионата конструкторов...</Typography>
      </Paper>
    );
  }

  if (!data || data.length === 0) {
    return (
      <Paper sx={{ p: 3, textAlign: 'center' }}>
        <Typography gutterBottom>Нет данных чемпионата конструкторов</Typography>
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

  const filteredData = data.filter(row => readText(row, 'Constructor').trim() !== '');

  if (filteredData.length === 0) {
    return (
      <Paper sx={{ p: 3, textAlign: 'center' }}>
        <Typography gutterBottom>Нет данных о конструкторах</Typography>
      </Paper>
    );
  }

  const allColumns = Object.keys(filteredData[0]).filter(key => !['Pos', 'Constructor', 'Total'].includes(key));
  const roundNamesSet = new Set<string>();
  allColumns.forEach(col => {
    const match = col.match(/^(.*?)_(Points|Pos1|Pos2)$/);
    if (match) roundNamesSet.add(match[1]);
  });
  const rounds = Array.from(roundNamesSet);

  const getCleanTitle = () => {
    if (!title) return 'CONSTRUCTORS CHAMPIONSHIP';
    return `CONSTRUCTORS CHAMPIONSHIP`;
  };

  // Обычный рендер для экрана (без изменений)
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
            {getCleanTitle()} {year ? `- ${year}` : ''}
          </Typography>
          <TableContainer sx={{ maxHeight: 1200, overflow: 'auto' }}>
            <Table stickyHeader size="small" sx={{ borderCollapse: 'separate', borderSpacing: '8px 0px' }}>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ bgcolor: '#cfcfcf', position: 'sticky', top: 0, minWidth: 20, border: 'none', p: 0.5 }}>
                    <Box sx={{ borderRadius: 1.5, px: 1.2, py: 0.4, display: 'inline-block', width: 'calc(100% - 12px)', textAlign: 'center', backgroundColor: '#333', color: '#fff', fontFamily: TYPOGRAPHY.family.mono }}>POS</Box>
                  </TableCell>
                  <TableCell sx={{ bgcolor: '#cfcfcf', position: 'sticky', top: 0, minWidth: 180, border: 'none', p: 0.5 }}>
                    <Box sx={{ borderRadius: 1.5, px: 1.2, py: 0.4, display: 'inline-block', width: 'calc(100% - 12px)', textAlign: 'center', backgroundColor: '#333', color: '#fff', fontFamily: TYPOGRAPHY.family.mono }}>CONSTRUCTOR</Box>
                  </TableCell>
                  <TableCell sx={{ bgcolor: '#cfcfcf', position: 'sticky', top: 0, minWidth: 60, border: 'none', p: 0.5 }}>
                    <Box sx={{ borderRadius: 1.5, px: 1.2, py: 0.4, display: 'inline-block', width: 'calc(100% - 12px)', textAlign: 'center', backgroundColor: '#333', color: '#fff', fontFamily: TYPOGRAPHY.family.mono }}>TOTAL</Box>
                  </TableCell>
                  {rounds.map((round) => (
                    <TableCell key={round} sx={{ bgcolor: '#cfcfcf', position: 'sticky', top: 0, minWidth: 85, textAlign: 'center', border: 'none', p: 0.5 }}>
                      <Box sx={{ borderRadius: 1.5, px: 1.2, py: 0.4, display: 'inline-block', width: 'calc(100% - 12px)', textAlign: 'center', backgroundColor: '#333', color: '#fff', fontSize: '0.7rem', fontFamily: TYPOGRAPHY.family.mono }}>{round}</Box>
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredData.map((row, idx) => {
                  const constructorColor = getConstructorColor(readText(row, 'Constructor'));
                  const textColor = getTextColorForBg(constructorColor);
                  return (
                    <TableRow key={idx} hover>
                      <TableCell sx={{ border: 'none', p: 0.5 }}>
                        <Box sx={{ borderRadius: 1.5, px: 1.2, py: 0.4, display: 'inline-block', width: 'calc(100% - 12px)', textAlign: 'center', backgroundColor: '#c62828', color: '#fff', fontFamily: TYPOGRAPHY.family.mono, fontSize: '0.9rem', fontWeight: 800, lineHeight: 3 }}>{readText(row, 'Pos')}</Box>
                      </TableCell>
                      <TableCell sx={{ border: 'none', p: 0.5 }}>
                        <Box sx={{ borderRadius: 1.5, px: 1.2, py: 0.4, display: 'inline-block', width: 'calc(100% - 12px)', textAlign: 'left', backgroundColor: constructorColor, color: textColor, fontFamily: TYPOGRAPHY.family.primary, whiteSpace: 'nowrap', fontSize: '0.9rem', lineHeight: 3 }}>{readText(row, 'Constructor')}</Box>
                      </TableCell>
                      <TableCell sx={{ border: 'none', p: 0.5 }}>
                        <Box data-total="true" sx={{ borderRadius: 1.5, px: 1.2, py: 0.4, display: 'inline-block', width: 'calc(100% - 12px)', textAlign: 'center', backgroundColor: '#ffffff', color: '#333', fontWeight: 800, fontSize: '1.2rem', fontFamily: TYPOGRAPHY.family.mono, boxShadow: '2px 3px 3px rgba(0,0,0,0.3)', lineHeight: 2.2 }}>{readText(row, 'Total')}</Box>
                      </TableCell>
                      {rounds.map((round) => {
                        const points = row[`${round}_Points`] || '';
                        const pos1 = row[`${round}_Pos1`] || '';
                        const pos2 = row[`${round}_Pos2`] || '';
                        const pos1Style = getPodiumStyle(String(pos1));
                        const pos2Style = getPodiumStyle(String(pos2));
                        return (
                          <TableCell key={round} sx={{ border: 'none', p: 0.5, textAlign: 'center' }}>
                            <Box sx={{ borderRadius: 1.5, px: 0.8, py: 0.2, display: 'inline-block', width: 'calc(100% - 12px)', textAlign: 'center', backgroundColor: '#ffffff', color: '#333', minWidth: 70, boxShadow: 'none' }}>
                              <Box data-points={points} sx={{ fontSize: '1.2rem', fontWeight: 800, fontFamily: TYPOGRAPHY.family.mono, lineHeight: 1.2 }}>{formatPosition(points)}</Box>
                              <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.5, gap: 1 }}>
                                <Box data-pos1={pos1} sx={{ fontSize: '0.7rem', fontWeight: 600, fontFamily: TYPOGRAPHY.family.mono, borderRadius: '12px', padding: '2px 6px', minWidth: '24px', display: 'inline-block', textAlign: 'center', ...(pos1Style ? { background: pos1Style.background, color: pos1Style.color, border: pos1Style.border } : { backgroundColor: 'rgba(0,0,0,0.1)', color: '#333' }) }}>{formatPosition(pos1)}</Box>
                                <Box data-pos2={pos2} sx={{ fontSize: '0.7rem', fontWeight: 600, fontFamily: TYPOGRAPHY.family.mono, borderRadius: '12px', padding: '2px 6px', minWidth: '24px', display: 'inline-block', textAlign: 'center', ...(pos2Style ? { background: pos2Style.background, color: pos2Style.color, border: pos2Style.border } : { backgroundColor: 'rgba(0,0,0,0.1)', color: '#333' }) }}>{formatPosition(pos2)}</Box>
                              </Box>
                            </Box>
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
            <Typography sx={{ color: '#aaa', fontSize: '0.45rem', fontFamily: TYPOGRAPHY.family.primary }}>F1Party Dashboard</Typography>
          </Box>
        </Paper>
      </div>
    </Box>
  );
};

export default ConstructorsChampionshipTable;