import React from 'react';
import { Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';

interface BestLap {
  driver: string;
  lap: number;
  time: number;
  timeFormatted: string;
}

interface BestLapsTableProps {
  bestLaps: BestLap[];
}

const BestLapsTable: React.FC<BestLapsTableProps> = ({ bestLaps }) => {
  if (bestLaps.length === 0) return null;

  return (
    <TableContainer component={Paper} sx={{ maxWidth: 400, bgcolor: 'background.paper' }}>
      <Table size="small">
        <TableHead>
          <TableRow sx={{ bgcolor: 'background.default' }}>
            <TableCell><Typography fontWeight="bold">Гонщик</Typography></TableCell>
            <TableCell align="right"><Typography fontWeight="bold">Круг</Typography></TableCell>
            <TableCell align="right"><Typography fontWeight="bold">Время</Typography></TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {bestLaps.map((lap, idx) => (
            <TableRow key={lap.driver} hover>
              <TableCell>
                <Typography variant="body2">{lap.driver}</Typography>
              </TableCell>
              <TableCell align="right">
                <Typography variant="body2">{lap.lap}</Typography>
              </TableCell>
              <TableCell align="right">
                <Typography variant="body2" fontFamily="monospace">
                  {lap.timeFormatted}
                </Typography>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
};

export default BestLapsTable;