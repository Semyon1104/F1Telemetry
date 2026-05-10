import { useState, useEffect } from 'react';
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
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  ToggleButton,
  ToggleButtonGroup,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  LinearProgress,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import InsertDriveFileIcon from '@mui/icons-material/InsertDriveFile';
import CloudDownloadIcon from '@mui/icons-material/CloudDownload';
import RefreshIcon from '@mui/icons-material/Refresh';
import DriverSelector from './components/DriverSelector';
import LapTimeChart from './components/LapTimeChart';
import QualifyingTable from './components/qualifying/QualifyingTable';
import RaceResultTable from './components/race/RaceResultTable';
import FastResultTable from './components/race/FastResultTable';
import StartingGrid from './components/qualifying/StartingGrid';
import {
  getYears, getRaces, getSessions, loadRace, getCurrent,
  getDrivers, getPlotData, reloadData
} from './services/api';
import type { RaceInfo, SessionInfo, CurrentInfo } from './services/api';

interface PlotData {
  laps: number[];
  [key: string]: (number | null)[] | number[];
}

function App() {
  const [years, setYears] = useState<string[]>([]);
  const [selectedYear, setSelectedYear] = useState<string>('');
  const [races, setRaces] = useState<RaceInfo[]>([]);
  const [selectedRace, setSelectedRace] = useState<string>('');
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [selectedSession, setSelectedSession] = useState<string>('');
  const [currentInfo, setCurrentInfo] = useState<CurrentInfo | null>(null);
  const [drivers, setDrivers] = useState<string[]>([]);
  const [selectedDrivers, setSelectedDrivers] = useState<string[]>([]);
  const [chartData, setChartData] = useState<PlotData | null>(null);
  const [chartMode, setChartMode] = useState<'pace' | 'bestLaps'>('pace');
  const [loading, setLoading] = useState(false);
  const [loadingYears, setLoadingYears] = useState(false);
  const [loadingRaces, setLoadingRaces] = useState(false);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [qualifyingTableData, setQualifyingTableData] = useState<any[] | null>(null);
  const [displayMode, setDisplayMode] = useState<'chart' | 'result'>('result'); // по умолчанию показываем результат
const [fastResultData, setFastResultData] = useState<any[] | null>(null);
const [fastResultLoading, setFastResultLoading] = useState(false);
const [qualifyingMode, setQualifyingMode] = useState<'table' | 'grid'>('table');

  // Состояния для диалога обновления
  const [updateDialogOpen, setUpdateDialogOpen] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [updateResult, setUpdateResult] = useState<any>(null);

  // Загрузка списка годов
  useEffect(() => {
    const loadYears = async () => {
      setLoadingYears(true);
      try {
        const data = await getYears();
        setYears(data.years);
        if (data.years.length > 0) {
          setSelectedYear(data.years[0]);
        }
      } catch (err) {
        setError('Ошибка загрузки списка годов');
      } finally {
        setLoadingYears(false);
      }
    };
    loadYears();
  }, []);

  // Загрузка списка этапов при смене года
  useEffect(() => {
    if (!selectedYear) return;

    const loadRaces = async () => {
      setLoadingRaces(true);
      setSelectedRace('');
      setRaces([]);
      setSessions([]);
      setSelectedSession('');
      try {
        const data = await getRaces(selectedYear);
        setRaces(data.races);
        if (data.races.length > 0) {
          setSelectedRace(data.races[0].folder);
        }
      } catch (err) {
        setError('Ошибка загрузки списка этапов');
      } finally {
        setLoadingRaces(false);
      }
    };
    loadRaces();
  }, [selectedYear]);

  // Загрузка типов сессий при смене этапа
  useEffect(() => {
    if (!selectedYear || !selectedRace) return;

    const loadSessions = async () => {
      setLoadingSessions(true);
      setSelectedSession('');
      setSessions([]);
      try {
        const data = await getSessions(selectedYear, selectedRace);
        setSessions(data.sessions);
        if (data.sessions.length > 0) {
          setSelectedSession(data.sessions[0].id);
        }
      } catch (err) {
        setError('Ошибка загрузки типов сессий');
      } finally {
        setLoadingSessions(false);
      }
    };
    loadSessions();
  }, [selectedYear, selectedRace]);

  // Загрузка данных выбранной сессии
  useEffect(() => {
  if (!selectedYear || !selectedRace || !selectedSession) return;

  const loadData = async () => {
    setLoading(true);
    setError(null);
    setChartData(null);
    setQualifyingTableData(null);
    setDrivers([]);
    setSelectedDrivers([]);

    try {
      const result = await loadRace(selectedYear, selectedRace, selectedSession);
      if (result.status === 'success') {
        setCurrentInfo(result.current);

        if (selectedSession === 'race' || selectedSession === 'sprint') {
          const driversList = await getDrivers();
          const driverNames = driversList.map((d) => d.name);
          setDrivers(driverNames);
          setSelectedDrivers(driverNames.slice(0, 3));
          const raceKey = encodeURIComponent(selectedRace);
          const fastResultResponse = await fetch(`http://localhost:8000/api/fast-result/${raceKey}?year=${selectedYear}&session=${selectedSession}`);
          const fastResultDataJson = await fastResultResponse.json();
          if (fastResultDataJson.status === 'success' && fastResultDataJson.data && fastResultDataJson.data.length > 0) {
            setFastResultData(fastResultDataJson.data);
          }
        } else if (selectedSession === 'qualifying' || selectedSession === 'sprint_qualifying') {
          if (result.current.qualifying_data) {
            setQualifyingTableData(result.current.qualifying_data);
          }
        }
      }
    } catch (err) {
      setError('Ошибка загрузки данных');
    } finally {
      setLoading(false);
    }
  };
  loadData();
}, [selectedYear, selectedRace, selectedSession]);

useEffect(() => {
  const loadFastResult = async () => {
    if (displayMode === 'fastResult' && (selectedSession === 'race' || selectedSession === 'sprint') && selectedYear && selectedRace) {
      // Не запускаем распознавание, только загружаем существующий файл
      try {
        const raceKey = encodeURIComponent(selectedRace);
        const response = await fetch(
          `http://localhost:8000/api/fast-result/${raceKey}?year=${selectedYear}&session=${selectedSession}`
        );
        const data = await response.json();
        if (data.status === 'success' && data.data && data.data.length > 0) {
          setFastResultData(data.data);
        } else {
          setFastResultData(null);
        }
      } catch (err) {
        console.error('Ошибка загрузки быстрого результата:', err);
        setFastResultData(null);
      }
    }
  };

  loadFastResult();
}, [displayMode, selectedSession, selectedYear, selectedRace]);

const handlePlotQualifying = async () => {
  setLoading(true);
  try {
    // Данные квалификации уже загружены в currentInfo.qualifying_data
    if (currentInfo?.qualifying_data && currentInfo.qualifying_data.length > 0) {
      setQualifyingTableData(currentInfo.qualifying_data);
    } else {
      setError('Нет данных для отображения. Убедитесь, что файл квалификации существует.');
    }
  } catch (err) {
    console.error('Ошибка загрузки данных квалификации:', err);
    setError('Ошибка загрузки данных квалификации');
  } finally {
    setLoading(false);
  }
};

  const handleUpdateData = async () => {
    setUpdateDialogOpen(true);
    setUpdateStatus('loading');
    setUpdateResult(null);

    try {
      const response = await fetch('http://localhost:8000/api/update-data', {
        method: 'POST',
      });
      const data = await response.json();

      if (response.ok && data.status === 'success') {
        setUpdateStatus('success');
        setUpdateResult(data);

        // После успешного обновления перезагружаем текущие данные
        if (currentInfo) {
          try {
            await reloadData();
            const driversList = await getDrivers();
            setDrivers(driversList.map((d) => d.name));
            setChartData(null);
          } catch (err) {
            console.error('Ошибка перезагрузки данных:', err);
          }
        }
      } else {
        setUpdateStatus('error');
        setUpdateResult(data);
      }
    } catch (err) {
      setUpdateStatus('error');
      setUpdateResult({ message: 'Ошибка соединения с сервером', error: String(err) });
    }
  };

  const handleReload = async () => {
    if (!currentInfo) return;
    setLoading(true);
    setError(null);

    try {
      await reloadData();
      const driversList = await getDrivers();
      setDrivers(driversList.map((d) => d.name));
      setChartData(null);

      const notification = document.createElement('div');
      notification.textContent = '✅ Данные успешно обновлены';
      notification.style.cssText = `
        position: fixed;
        bottom: 20px;
        right: 20px;
        background: #4caf50;
        color: white;
        padding: 12px 24px;
        border-radius: 4px;
        z-index: 9999;
        animation: fadeOut 3s forwards;
      `;
      document.body.appendChild(notification);
      setTimeout(() => notification.remove(), 3000);

    } catch (err) {
      setError('Ошибка обновления данных');
    } finally {
      setLoading(false);
    }
  };

  const handlePlot = async () => {
    if (selectedDrivers.length === 0) {
      setError('Выберите хотя бы одного гонщика');
      return;
    }
    setLoading(true);
    try {
      const data = await getPlotData(selectedDrivers);
      setChartData(data);
    } catch (err) {
      setError('Ошибка загрузки данных для графика');
    } finally {
      setLoading(false);
    }
  };

const handleFastResult = async () => {
  if (!selectedYear || !selectedRace || !selectedSession) {
    setError('Не выбраны год, этап и сессия');
    return;
  }

  setFastResultLoading(true);
  setError(null);

  try {
    const raceKey = encodeURIComponent(selectedRace);

    // Запускаем распознавание
    const response = await fetch('http://localhost:8000/api/parse-fast-result', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        year: selectedYear,
        race_folder: selectedRace,
        session_type: selectedSession
      })
    });

    const data = await response.json();

    if (data.status === 'success') {
      // После распознавания загружаем данные
      const finalResponse = await fetch(
        `http://localhost:8000/api/fast-result/${raceKey}?year=${selectedYear}&session=${selectedSession}`
      );
      const finalData = await finalResponse.json();
      if (finalData.status === 'success') {
        setFastResultData(finalData.data);
      }
    } else {
      setError(data.message || 'Ошибка распознавания');
    }
  } catch (err) {
    console.error('Ошибка:', err);
    setError('Ошибка при распознавании');
  } finally {
    setFastResultLoading(false);
  }
};

  const UpdateDialog = () => (
  <Dialog open={updateDialogOpen} onClose={() => setUpdateDialogOpen(false)} maxWidth="sm" fullWidth>
    <DialogTitle>
      {updateStatus === 'loading' && '🔄 Преобразование данных...'}
      {updateStatus === 'success' && '✅ Данные успешно преобразованы'}
      {updateStatus === 'error' && '❌ Ошибка при преобразовании'}
    </DialogTitle>
    <DialogContent>
      {updateStatus === 'loading' && (
        <>
          <DialogContentText sx={{ mb: 2 }}>
            Идет обработка PDF файлов и создание CSV. Пожалуйста, подождите...
          </DialogContentText>
          <LinearProgress />
          <Box sx={{ mt: 2, display: 'flex', justifyContent: 'center' }}>
            <CircularProgress size={40} />
          </Box>
        </>
      )}

      {updateStatus === 'success' && updateResult && (
        <>
          <Alert severity="success" sx={{ mb: 2 }}>
            {updateResult.message || 'Данные успешно обработаны'}
          </Alert>

          {updateResult.csv_files && updateResult.csv_files.length > 0 && (
            <>
              <Typography variant="subtitle2" sx={{ mt: 2, mb: 1 }}>
                📄 Созданные CSV файлы ({updateResult.csv_files.length}):
              </Typography>
              <List dense sx={{ maxHeight: 300, overflow: 'auto' }}>
                {updateResult.csv_files.slice(0, 10).map((file: string, idx: number) => (
                  <ListItem key={idx}>
                    <ListItemIcon>
                      <InsertDriveFileIcon fontSize="small" color="success" />
                    </ListItemIcon>
                    <ListItemText primary={file} />
                    <CheckCircleIcon color="success" fontSize="small" />
                  </ListItem>
                ))}
                {updateResult.csv_files.length > 10 && (
                  <ListItem>
                    <ListItemText
                      primary={`... и еще ${updateResult.csv_files.length - 10} файлов`}
                      primaryTypographyProps={{ color: 'text.secondary' }}
                    />
                  </ListItem>
                )}
              </List>
            </>
          )}
        </>
      )}

      {updateStatus === 'error' && updateResult && (
        <Alert severity="error" sx={{ mt: 1 }}>
          <Typography variant="body2">
            {updateResult.message || 'Ошибка при обработке данных'}
          </Typography>
        </Alert>
      )}
    </DialogContent>
    <DialogActions>
      <Button onClick={() => setUpdateDialogOpen(false)}>Закрыть</Button>
      {updateStatus === 'success' && (
        <Button
          onClick={() => {
            setUpdateDialogOpen(false);
            window.location.reload();
          }}
          variant="contained"
        >
          Обновить страницу
        </Button>
      )}
    </DialogActions>
  </Dialog>
);

 return (
  <Container maxWidth={false} disableGutters sx={{ py: 4, px: 2 }}>
    {/* Верхняя строка с заголовком и кнопкой */}
    <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 3 }}>
      <Typography variant="h3" component="h1">
        F1Party
      </Typography>
      <Button
        variant="outlined"
        onClick={handleUpdateData}
        disabled={loading}
        startIcon={<CloudDownloadIcon />}
        color="secondary"
        size="large"
      >
        Преобразовать данные с FIA
      </Button>
    </Stack>

    <Paper sx={{ p: 3, mb: 3 }}>
      {/* Верхняя строка: Сезон | Гран-при | Сессия */}
      <Stack direction="row" spacing={3} alignItems="flex-start" sx={{ mb: 2, flexWrap: 'wrap', gap: 2 }}>
        {/* Сезон */}
        <Box sx={{ minWidth: 140 }}>
          <Typography variant="subtitle2" color="text.secondary" gutterBottom>
            Сезон
          </Typography>
          <ToggleButtonGroup
            value={selectedYear}
            exclusive
            onChange={(_, value) => value && setSelectedYear(value)}
            disabled={loadingYears}
            size="small"
          >
            {years.map((year) => (
              <ToggleButton key={year} value={year} sx={{ fontSize: '0.75rem', px: 1.5 }}>
                {year}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
          {loadingYears && <CircularProgress size={20} sx={{ ml: 1 }} />}
        </Box>

        {/* Гран-при */}
        <Box sx={{ minWidth: 250, flex: 1 }}>
          <Typography variant="subtitle2" color="text.secondary" gutterBottom>
            Гран-при
          </Typography>
          <FormControl fullWidth size="small">
            <Select
              value={selectedRace}
              onChange={(e) => setSelectedRace(e.target.value)}
              disabled={loadingRaces || races.length === 0}
              size="small"
            >
              {races.map((race) => (
                <MenuItem key={race.folder} value={race.folder}>
                  {race.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          {loadingRaces && <CircularProgress size={20} sx={{ ml: 1 }} />}
        </Box>
      </Stack>

      {/* Сессия - отдельная строка */}
      <Box sx={{ mb: 3 }}>
        <Typography variant="subtitle2" color="text.secondary" gutterBottom>
          Сессия
        </Typography>
        <ToggleButtonGroup
          value={selectedSession}
          exclusive
          onChange={(_, value) => value && setSelectedSession(value)}
          disabled={loadingSessions || sessions.length === 0}
          size="small"
          sx={{
            flexWrap: 'wrap',
            gap: 1,
          }}
        >
          {sessions.map((session) => (
            <ToggleButton
              key={session.id}
              value={session.id}
              sx={{
                fontSize: '0.75rem',
                px: 2,
                py: 0.5,
              }}
            >
              {session.name === "Гонка" ? "🏁 Гонка" :
               session.name === "Квалификация" ? "🏎️ Квалификация" :
               session.name === "Спринт" ? "⚡ Спринт" :
               session.name === "Спринт-квалификация" ? "🏎️ Спринт-квалификация" :
               session.name}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        {loadingSessions && <CircularProgress size={20} sx={{ ml: 2 }} />}
      </Box>

      <Divider sx={{ my: 2 }} />

      {/* Гонщики (только для гонки/спринта) */}
      {(selectedSession === 'race' || selectedSession === 'sprint') && drivers.length > 0 && (
        <>
          <Typography variant="subtitle2" color="text.secondary" gutterBottom>
            Гонщики
          </Typography>
          <DriverSelector
            drivers={drivers}
            selectedDrivers={selectedDrivers}
            onSelect={setSelectedDrivers}
            year={selectedYear}
            raceKey={selectedRace}
          />
          <Divider sx={{ my: 2 }} />
        </>
      )}

      {/* Кнопки управления для гонки/спринта */}
      {(selectedSession === 'race' || selectedSession === 'sprint') && (
        <Stack direction="row" spacing={2} alignItems="center" justifyContent="space-between" sx={{ mb: 2, flexWrap: 'wrap', gap: 2 }}>
          <Stack direction="row" spacing={2} alignItems="center">
            {/* Переключатель: Графики / Результат */}
            <ToggleButtonGroup
              value={displayMode}
              exclusive
              onChange={(_, val) => val && setDisplayMode(val)}
              size="small"
              sx={{
                bgcolor: '#f5f5f5',
                borderRadius: 1.5,
                border: '1px solid #e0e0e0',
                '& .MuiToggleButton-root': {
                  fontSize: '0.7rem',
                  fontWeight: 600,
                  letterSpacing: '0.3px',
                  px: 1.5,
                  py: 0.5,
                  color: '#888',
                  border: 'none',
                  textTransform: 'none',
                  '&.Mui-selected': {
                    bgcolor: '#1a1a1a',
                    color: '#ffffff',
                  }
                }
              }}
            >
              <ToggleButton value="chart">Графики</ToggleButton>
              <ToggleButton value="result">Результат</ToggleButton>
              <ToggleButton value="fastResult">Быстрый результат</ToggleButton>
            </ToggleButtonGroup>


            {/* Выбор режима графиков (только когда выбран режим графиков) */}
            {displayMode === 'chart' && (
              <FormControl sx={{ minWidth: 200 }} size="small">
                <Select
                  value={chartMode}
                  onChange={(e) => setChartMode(e.target.value as 'pace' | 'bestLaps')}
                >
                  <MenuItem value="pace">Гоночный темп</MenuItem>
                  <MenuItem value="bestLaps">Лучшие круги</MenuItem>
                </Select>
              </FormControl>
            )}

            {/* Кнопка распознавания для быстрого результата */}
      {displayMode === 'fastResult' && (
        <Button
          variant="contained"
          onClick={handleFastResult}
          disabled={fastResultLoading}
          size="small"
          sx={{ px: 3 }}
        >
          {fastResultLoading ? <CircularProgress size={20} /> : '🔍 Распознать скриншот'}
        </Button>
      )}
          </Stack>

          <Stack direction="row" spacing={2}>
            <Button
              variant="outlined"
              onClick={handleReload}
              disabled={loading || !currentInfo}
              startIcon={<RefreshIcon />}
            >
              {loading ? <CircularProgress size={24} /> : 'Обновить данные'}
            </Button>

            {/* Кнопка "Построить" только в режиме графиков */}
            {displayMode === 'chart' && (
              <Button
                variant="contained"
                onClick={handlePlot}
                disabled={loading || drivers.length === 0}
                sx={{ px: 4 }}
              >
                {loading ? <CircularProgress size={24} /> : 'Построить'}
              </Button>


            )}
          </Stack>
        </Stack>
      )}

      {/* Кнопка "Построить" для квалификации и спринт-квалификации */}
      {(selectedSession === 'qualifying' || selectedSession === 'sprint_qualifying') && (
  <Stack direction="row" spacing={2} alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
    <ToggleButtonGroup
      value={qualifyingMode}
      exclusive
      onChange={(_, val) => val && setQualifyingMode(val)}
      size="small"
      sx={{
        bgcolor: '#f5f5f5',
        borderRadius: 1.5,
        border: '1px solid #e0e0e0',
        '& .MuiToggleButton-root': {
          fontSize: '0.7rem',
          fontWeight: 600,
          letterSpacing: '0.3px',
          px: 1.5,
          py: 0.5,
          color: '#888',
          border: 'none',
          textTransform: 'none',
          '&.Mui-selected': {
            bgcolor: '#1a1a1a',
            color: '#ffffff'
          }
        }
      }}
    >
      <ToggleButton value="table">Таблица</ToggleButton>
      <ToggleButton value="grid">Стартовая решётка</ToggleButton>
    </ToggleButtonGroup>

    <Button
      variant="contained"
      onClick={handlePlotQualifying}
      disabled={loading}
      sx={{ px: 4 }}
    >
      {loading ? <CircularProgress size={24} /> : 'Построить'}
    </Button>
  </Stack>
)}

      {(selectedSession === 'race' || selectedSession === 'sprint') && selectedDrivers.length > 0 && (
        <Box sx={{ mt: 2, pt: 1, borderTop: '1px solid #eee' }}>
          <Typography variant="body2" color="text.secondary">
            Выбрано гонщиков: <strong>{selectedDrivers.length}</strong> из {drivers.length}
          </Typography>
        </Box>
      )}
    </Paper>

    {error && <Alert severity="error" sx={{ mb: 3 }}>{error}</Alert>}

    {/* Отображение графика (режим графиков, гонка/спринт) */}
    {displayMode === 'chart' && chartData && (selectedSession === 'race' || selectedSession === 'sprint') && (
      <Paper sx={{ p: 3 }}>
        <LapTimeChart
          data={chartData}
          selectedDrivers={selectedDrivers}
          chartMode={chartMode}
          raceTitle={currentInfo?.name || ''}
          year={selectedYear}
          sessionType={selectedSession}
        />
      </Paper>
    )}

{displayMode === 'fastResult' && (selectedSession === 'race' || selectedSession === 'sprint') && (
  <FastResultTable
  data={fastResultData}
  sessionType={selectedSession}
  title={currentInfo?.name || ''}  // передаём название этапа
  onRefresh={handleFastResult}
  loading={fastResultLoading}
/>
)}

    {/* Отображение таблицы результатов (режим результата, гонка/спринт) */}
    {displayMode === 'result' && (selectedSession === 'race' || selectedSession === 'sprint') && (
      <RaceResultTable
        raceTitle={currentInfo?.name}
        year={selectedYear}
        sessionType={selectedSession}
      />
    )}

    {/* Отображение таблицы квалификации */}
    {qualifyingTableData && (selectedSession === 'qualifying' || selectedSession === 'sprint_qualifying') && (
  qualifyingMode === 'table' ? (
    <QualifyingTable
      data={qualifyingTableData}
      title={currentInfo?.name.replace(/ - (Квалификация)$/, '') + ' QUALIFICATION' || 'Qualification'}
      year={selectedYear}
    />
  ) : (
    <StartingGrid
      data={qualifyingTableData}
      title={currentInfo?.name.replace(/ - (Квалификация|Спринт-квалификация)$/, '')  || 'Qualification'}
      year={selectedYear}
      circuitName={currentInfo?.name}
    />
  )
)}

    <UpdateDialog />
  </Container>
);
}

export default App;