import React, { useState, useEffect } from 'react';
import {
  Container,
  Typography,
  Box,
  Button,
  Paper,
  CircularProgress,
  Alert,
  Stack,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import DriverSelector from './components/DriverSelector';
import LapTimeChart from './components/LapTimeChart';
import { getDrivers, getPlotData, reloadData } from './services/api';

interface PlotData {
  laps: number[];
  [key: string]: (number | null)[] | number[];
}

function App() {
  const [drivers, setDrivers] = useState<string[]>([]);
  const [selectedDrivers, setSelectedDrivers] = useState<string[]>([]);
  const [chartData, setChartData] = useState<PlotData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloading, setReloading] = useState(false);

  // Загрузка списка гонщиков при старте
  const loadDriversList = async () => {
    try {
      const driversList = await getDrivers();
      const driverNames = driversList.map((d) => d.name);
      setDrivers(driverNames);
      // По умолчанию выбираем первых 3 гонщиков
      if (driverNames.length > 0 && selectedDrivers.length === 0) {
        setSelectedDrivers(driverNames.slice(0, 3));
      }
    } catch (err) {
      setError('Ошибка загрузки списка гонщиков');
      console.error(err);
    }
  };

  useEffect(() => {
    loadDriversList();
  }, []);

  // Обновление данных
  const handleReload = async () => {
    setReloading(true);
    setError(null);
    try {
      const result = await reloadData();
      if (result.status === 'success') {
        await loadDriversList();
        setChartData(null);
        setError(null);
      } else {
        setError('Ошибка обновления данных');
      }
    } catch (err) {
      setError('Ошибка при обновлении данных');
      console.error(err);
    } finally {
      setReloading(false);
    }
  };

  // Построение графика
  const handlePlot = async () => {
    if (selectedDrivers.length === 0) {
      setError('Выберите хотя бы одного гонщика');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const data = await getPlotData(selectedDrivers);
      setChartData(data);
    } catch (err) {
      setError('Ошибка загрузки данных для графика');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    // Изменяем Container на Box с полной шириной
    <Box sx={{ width: '100%', minHeight: '100vh', bgcolor: '#f5f5f5', p: 3 }}>
      <Typography variant="h3" component="h1" gutterBottom align="center">
        Racing Telemetry Dashboard
      </Typography>
      <Typography variant="subtitle1" gutterBottom align="center" color="text.secondary" sx={{ mb: 4 }}>
        Анализ темпов гонщиков - Гран-при Китай
      </Typography>

      <Paper sx={{ p: 3, mb: 3 }}>
        <Stack direction="row" spacing={3} alignItems="flex-end">
          <Box sx={{ flex: 2 }}>
            <DriverSelector
              drivers={drivers}
              selectedDrivers={selectedDrivers}
              onSelect={setSelectedDrivers}
            />
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              variant="outlined"
              size="large"
              onClick={handleReload}
              disabled={reloading}
              startIcon={<RefreshIcon />}
            >
              {reloading ? <CircularProgress size={24} /> : 'Обновить данные'}
            </Button>
            <Button
              variant="contained"
              size="large"
              onClick={handlePlot}
              disabled={loading}
              sx={{ px: 4 }}
            >
              {loading ? <CircularProgress size={24} /> : 'Построить график'}
            </Button>
          </Box>
        </Stack>
        {selectedDrivers.length > 0 && (
          <Box sx={{ mt: 2, pt: 1, borderTop: '1px solid #eee' }}>
            <Typography variant="body2" color="text.secondary">
              Выбрано гонщиков: <strong>{selectedDrivers.length}</strong> из {drivers.length}
            </Typography>
          </Box>
        )}
      </Paper>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {chartData && (
        <Paper sx={{ p: 3 }}>
          <LapTimeChart data={chartData} selectedDrivers={selectedDrivers} />
        </Paper>
      )}

      {!chartData && !loading && (
        <Paper sx={{ p: 4, textAlign: 'center' }}>
          <Typography color="text.secondary">
            Выберите гонщиков и нажмите "Построить график"
          </Typography>
        </Paper>
      )}
    </Box>
  );
}

export default App;