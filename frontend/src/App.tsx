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
  Divider,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import RaceSelector from './components/RaceSelector';
import DriverSelector from './components/DriverSelector';
import LapTimeChart from './components/LapTimeChart';
import { getFiles, loadFile, getDrivers, getPlotData } from './services/api';
import type { RaceFile } from './services/api';

interface PlotData {
  laps: number[];
  [key: string]: (number | null)[] | number[];
}

function App() {
  const [files, setFiles] = useState<RaceFile[]>([]);
  const [currentFile, setCurrentFile] = useState<string | null>(null);
  const [drivers, setDrivers] = useState<string[]>([]);
  const [selectedDrivers, setSelectedDrivers] = useState<string[]>([]);
  const [chartData, setChartData] = useState<PlotData | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloading, setReloading] = useState(false);

  // Загрузка списка файлов при старте
  useEffect(() => {
    const loadFiles = async () => {
      setLoadingFiles(true);
      try {
        const data = await getFiles();
        setFiles(data.files);
        if (data.current) {
          setCurrentFile(data.current);
          await loadDriversForFile(data.current);
        } else if (data.files.length > 0) {
          await handleFileSelect(data.files[0].filename);
        }
      } catch (err) {
        setError('Ошибка загрузки списка файлов');
        console.error(err);
      } finally {
        setLoadingFiles(false);
      }
    };
    loadFiles();
  }, []);

  const loadDriversForFile = async (filename: string) => {
    try {
      await loadFile(filename);
      const driversList = await getDrivers();
      const driverNames = driversList.map((d) => d.name);
      setDrivers(driverNames);
      setSelectedDrivers(driverNames.slice(0, 3));
      setChartData(null);
      setError(null);
    } catch (err) {
      setError(`Ошибка загрузки файла ${filename}`);
      console.error(err);
    }
  };

  const handleFileSelect = async (filename: string) => {
    if (filename === currentFile) return;
    setLoading(true);
    setCurrentFile(filename);
    await loadDriversForFile(filename);
    setLoading(false);
  };

  const handleReload = async () => {
    setReloading(true);
    setError(null);
    try {
      await loadFile(currentFile!);
      const driversList = await getDrivers();
      const driverNames = driversList.map((d) => d.name);
      setDrivers(driverNames);
      setChartData(null);
      setError(null);
    } catch (err) {
      setError('Ошибка при обновлении данных');
      console.error(err);
    } finally {
      setReloading(false);
    }
  };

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
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Typography variant="h3" component="h1" gutterBottom align="center">
        Racing Telemetry Dashboard
      </Typography>
      <Typography variant="subtitle1" gutterBottom align="center" color="text.secondary" sx={{ mb: 4 }}>
        Анализ темпов гонщиков Формулы-1
      </Typography>

      <Paper sx={{ p: 3, mb: 3 }}>
        {/* Блок выбора этапа - сверху */}
        <Box sx={{ mb: 3 }}>
          <Typography variant="subtitle2" color="text.secondary" gutterBottom>
            Выберите Гран-при
          </Typography>
          <RaceSelector
            files={files}
            currentFile={currentFile}
            onSelect={handleFileSelect}
            loading={loadingFiles}
            error={null}
          />
        </Box>

        <Divider sx={{ my: 2 }} />

        {/* Блок выбора гонщиков и кнопки */}
        <Stack direction="row" spacing={3} alignItems="flex-end" flexWrap="wrap">
          <Box sx={{ flex: 2, minWidth: 300 }}>
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>
              Выберите гонщиков
            </Typography>
            <DriverSelector
              drivers={drivers}
              selectedDrivers={selectedDrivers}
              onSelect={setSelectedDrivers}
            />
          </Box>
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
            <Button
              variant="outlined"
              size="large"
              onClick={handleReload}
              disabled={reloading || !currentFile}
              startIcon={<RefreshIcon />}
            >
              {reloading ? <CircularProgress size={24} /> : 'Обновить данные'}
            </Button>
            <Button
              variant="contained"
              size="large"
              onClick={handlePlot}
              disabled={loading || drivers.length === 0}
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
          <Typography variant="h6" gutterBottom>
            Темп гонщиков по кругам - {currentFile?.replace('.csv', '').replace('темп', '').trim() || ''}
          </Typography>
          <LapTimeChart data={chartData} selectedDrivers={selectedDrivers} />
        </Paper>
      )}

      {!chartData && !loading && drivers.length > 0 && (
        <Paper sx={{ p: 4, textAlign: 'center' }}>
          <Typography color="text.secondary">
            Выберите гонщиков и нажмите "Построить график"
          </Typography>
        </Paper>
      )}
    </Container>
  );
}

export default App;