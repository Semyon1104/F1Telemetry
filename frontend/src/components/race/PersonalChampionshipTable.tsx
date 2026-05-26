import React from 'react';
import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableRow,
  Typography,
  Paper,
} from '@mui/material';
import { getDriverColor, getTextColor } from '../utils/driverColors';
import { getDriverEmblem, getDriverPhotoPersonal, getFlags } from '../../utils/driverAssets';

const TYPOGRAPHY = {
  family: {
    primary: "'Formula1-Regular_web_0'",
    mono: "'Formula1-Bold_web_0', 'JetBrains Mono', monospace",
    accent: "'Formula1-Bold_web_0', 'Titillium Web', sans-serif",
  },
};

interface PersonalChampionshipTableProps {
  driverName: string;
  driverCode: string;
  total: string | number;
  rounds: string[];
  positions: string[];
  year?: string;
  championshipPosition?: string;
}

const formatOrdinal = (value: string): string => {
  const num = parseInt(value, 10);
  if (isNaN(num)) return value;
  if (num === 1) return '1st';
  if (num === 2) return '2nd';
  if (num === 3) return '3rd';
  return `${num}th`;
};

const getPositionColor = (position: string): string => {
  if (position === 'NC') return 'red';
  const num = parseInt(position, 10);
  if (isNaN(num)) return '#ffffff';
  if (num === 1) return '#FFD700';
  if (num === 2) return '#C0C0C0';
  if (num === 3) return '#CD7F32';
  return '#ffffff';
};

// Обрезаем название этапа до символа '_'
const trimRoundName = (round: string): string => {
  const underscoreIndex = round.indexOf('_');
  return underscoreIndex !== -1 ? round.substring(0, underscoreIndex) : round;
};

const PersonalChampionshipTable: React.FC<PersonalChampionshipTableProps> = ({
  driverName,
  driverCode,
  total,
  rounds,
  positions,
  year,
  championshipPosition,
}) => {
  const bgColor = getDriverColor(driverCode, year || '2026');
  const textColor = getTextColor(bgColor);
  const teamEmblem = getDriverEmblem(driverCode);
  const driverPhoto = getDriverPhotoPersonal(driverCode);

  const formatPosition = (value: string): string => {
    if (!value || value === '') return '-';
    if (!isNaN(Number(value)) && value.trim() !== '') return formatOrdinal(value);
    if (value.toUpperCase().startsWith('N')) return value;
    return '-';
  };

  const mid = Math.ceil(rounds.length / 2);
  const leftRounds = rounds.slice(0, mid);
  const leftPositions = positions.slice(0, mid);
  const rightRounds = rounds.slice(mid);
  const rightPositions = positions.slice(mid);

  const RoundTable = ({ roundsData, positionsData }: { roundsData: string[]; positionsData: string[] }) => (
    <TableContainer
      component={Paper}
      sx={{
        overflowX: 'hidden',
        bgcolor: 'transparent',
        boxShadow: 'none',
        height: '100%',
      }}
    >
      <Table size="small" sx={{ borderCollapse: 'collapse' }}>
        <TableBody>
          {roundsData.map((round, idx) => {
            const rawPos = positionsData[idx];
            const formatted = formatPosition(rawPos);
            const color = getPositionColor(rawPos);
            const trimmedRound = trimRoundName(round);
            return (
              <TableRow key={round} sx={{ '& td': { borderBottom: 'none' } }}>
                {/* Флаг в отдельной колонке */}
                <TableCell
                  sx={{
                    py: 0,
                    px: 0.5,
                    width: 20,
                    textAlign: 'center',
                  }}
                >
                  <Box component="img" src={getFlags(trimmedRound)} alt={trimmedRound} sx={{ height: 23, width: 'auto' }} />
                </TableCell>
                {/* Название этапа */}
                <TableCell
                  sx={{
                    fontFamily: TYPOGRAPHY.family.mono,
                    fontWeight: 500,
                    fontSize: '1rem',
                    color: '#ffffff',
                    py: 1.2,
                    px: 0.5
                  }}
                >
                  {trimmedRound}
                </TableCell>
                <TableCell align="center" sx={{ py: 0 }}>
                  <Box
                    sx={{
                      display: 'inline-block',
                      fontFamily: TYPOGRAPHY.family.mono,
                      fontWeight: 600,
                      fontSize: '1.2rem',
                      color: color,
                      px: 0.5,
                    }}
                  >
                    {formatted}
                  </Box>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );

  return (
    <Box
      sx={{
        p: 2,
        bgcolor: 'black',
        borderRadius: 2,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Верхняя плашка */}
      <Box
        sx={{
          bgcolor: bgColor,
          color: textColor,
          px: 2,
          py: 1,
          borderRadius: 2,
          mb: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexShrink: 0,
        }}
      >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Typography sx={{ fontFamily: TYPOGRAPHY.family.accent, fontWeight: 800, fontSize: '1.4rem' }}>
          {driverName}
        </Typography>
        <Typography sx={{ fontFamily: TYPOGRAPHY.family.accent, fontWeight: 800, fontSize: '1.4rem' }}>
          {year}
        </Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Typography sx={{ fontFamily: TYPOGRAPHY.family.mono, fontWeight: 600, fontSize: '1.4rem' }}>
            Total <strong>{total} pts</strong>
          </Typography>
          <Typography sx={{ fontFamily: TYPOGRAPHY.family.mono, fontWeight: 600, fontSize: '1.4rem' }}>
      WDC #{championshipPosition || '?'}
    </Typography>
          <Box component="img" src={teamEmblem} alt="team" sx={{ height: 40, width: 'auto', objectFit: 'cover' }} />
        </Box>
      </Box>

      {/* Основная область: таблицы слева, фото справа — одинаковой высоты */}
      <Box sx={{ flexGrow: 1, minHeight: 0, display: 'flex', gap: 2 }}>
        {/* Левая половина: две таблицы горизонтально */}
        <Box sx={{ flex: 1, minWidth: 0, display: 'flex', gap: 1 }}>
          <Box sx={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', height: '100%' }}>
            <RoundTable roundsData={leftRounds} positionsData={leftPositions} />
          </Box>
          <Box sx={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', height: '100%' }}>
            <RoundTable roundsData={rightRounds} positionsData={rightPositions} />
          </Box>
        </Box>

        {/* Правая половина: фото */}
        <Box
  sx={{
    flex: 0.9,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 0,            // важно для flex-контейнера
  }}
>

          <img
            src={driverPhoto}
            alt={driverName}
            style={{
              maxWidth: '100%',
              maxHeight: '105%',
              width: 'auto',
              height: 'auto',
              objectFit: 'contain',
            }}
            onError={(e) => {
              e.currentTarget.style.display = 'none';
              const parent = e.currentTarget.parentElement;
              if (parent) parent.innerHTML = '<span style="color:#666;">PHOTO NOT AVAILABLE</span>';
            }}
          />
          </Box>
      </Box>
    </Box>
  );
};

export default PersonalChampionshipTable;