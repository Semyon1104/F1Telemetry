import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  FormControl,
  LinearProgress,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  MenuItem,
  Paper,
  Select,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import InsertDriveFileIcon from '@mui/icons-material/InsertDriveFile';
import CloudDownloadIcon from '@mui/icons-material/CloudDownload';
import DownloadIcon from '@mui/icons-material/Download';
import RefreshIcon from '@mui/icons-material/Refresh';
import DriverSelector from './components/DriverSelector';
import LapTimeChart from './components/LapTimeChart';
import QualifyingTable from './components/qualifying/QualifyingTable';
import RaceResultTable from './components/race/RaceResultTable';
import FastResultTable from './components/race/FastResultTable';
import StartingGrid from './components/qualifying/StartingGrid';
import DriversChampionshipTable from './components/race/DriversChampionshipTable';
import ConstructorsChampionshipTable from './components/race/ConstructorsChampionshipTable';
import TotalChampionshipTable from './components/race/TotalChampionshipTable';
import TotalChampionshipTableConstructors from './components/race/TotalChampionshipTableConstructors';
import {
  getConstructorsChampionship,
  getDrivers,
  getDriversChampionship,
  downloadSelectedSession,
  getFastResult,
  getPlotData,
  getRaces,
  getSessions,
  getYears,
  loadRace,
  parseFastResult,
  parseSelectedSession,
  reloadData,
} from './services/api';
import type {
  CurrentInfo,
  DataRow,
  DownloadSessionResponse,
  PlotData,
  RaceInfo,
  SessionInfo,
} from './services/api';
import { getDriverCodesForYear } from './components/utils/driverColors';

const TYPOGRAPHY = {
  family: {
    primary: "'Formula1-Regular_web_0'",
    mono: "'Formula1-Bold_web_0', 'JetBrains Mono', monospace",
    accent: "'Formula1-Bold_web_0', 'Titillium Web', sans-serif"
  }
};

interface UpdateResult {
  message?: string;
  error?: string;
  csv_files?: string[];
}

interface SavedSelection {
  year: string;
  race: string;
  session: string;
}

const SELECTION_STORAGE_KEY = 'f1-telemetry-selection';
const EMPTY_SELECTION: SavedSelection = { year: '', race: '', session: '' };

function readSavedSelection(): SavedSelection {
  if (typeof window === 'undefined') return EMPTY_SELECTION;
  try {
    const raw = window.localStorage.getItem(SELECTION_STORAGE_KEY);
    if (!raw) return EMPTY_SELECTION;
    const parsed = JSON.parse(raw) as Partial<SavedSelection>;
    return {
      year: typeof parsed.year === 'string' ? parsed.year : '',
      race: typeof parsed.race === 'string' ? parsed.race : '',
      session: typeof parsed.session === 'string' ? parsed.session : '',
    };
  } catch {
    return EMPTY_SELECTION;
  }
}

function App() {
  const [years, setYears] = useState<string[]>([]);
  const [selectedYear, setSelectedYear] = useState<string>('');
  const [races, setRaces] = useState<RaceInfo[]>([]);
  const [selectedRace, setSelectedRace] = useState<string>('');
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [selectedSession, setSelectedSession] = useState<string>('');
  const [currentInfo, setCurrentInfo] = useState<CurrentInfo | null>(null);
  const [chartData, setChartData] = useState<PlotData | null>(null);

  const [loading, setLoading] = useState(false);
  const [loadingYears, setLoadingYears] = useState(false);
  const [loadingRaces, setLoadingRaces] = useState(false);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [qualifyingTableData, setQualifyingTableData] = useState<DataRow[] | null>(null);
  const [displayMode, setDisplayMode] = useState<'chart' | 'result' | 'fastResult' | 'championship'>('result');
  const [fastResultData, setFastResultData] = useState<DataRow[] | null>(null);
  const [fastResultLoading, setFastResultLoading] = useState(false);
  const [qualifyingMode, setQualifyingMode] = useState<'table' | 'grid'>('table');
  const [championshipData, setChampionshipData] = useState<DataRow[] | null>(null);
  const [championshipLoading, setChampionshipLoading] = useState(false);
  const [championshipSubMode, setChampionshipSubMode] = useState<'drivers' | 'constructors' | 'total_dr' | 'total_const'>('drivers');
  const [constructorsData, setConstructorsData] = useState<DataRow[] | null>(null);
  const [constructorsLoading, setConstructorsLoading] = useState(false);
  const [drivers, setDrivers] = useState<string[]>([]);
  const [selectedDrivers, setSelectedDrivers] = useState<string[]>([]);

  // Состояния для диалога обновления
  const [updateDialogOpen, setUpdateDialogOpen] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [updateResult, setUpdateResult] = useState<UpdateResult | null>(null);
  const [downloadDialogOpen, setDownloadDialogOpen] = useState(false);
  const [downloadStatus, setDownloadStatus] =
    useState<'idle' | 'loading' | 'success' | 'warning' | 'error'>('idle');
  const [downloadResult, setDownloadResult] = useState<DownloadSessionResponse | null>(null);

  // Загрузка списка годов
  useEffect(() => {
    const loadYears = async () => {
      setLoadingYears(true);
      try {
        const data = await getYears();
        setYears(data.years);
        if (data.years.length > 0) {
          const saved = readSavedSelection();
          setSelectedYear(data.years.includes(saved.year) ? saved.year : data.years[0]);
        }
      } catch {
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
          const saved = readSavedSelection();
          const savedRace = saved.year === selectedYear
            ? data.races.find((race) => race.folder === saved.race)?.folder
            : undefined;
          setSelectedRace(savedRace ?? data.races[0].folder);
        }
      } catch {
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
          const saved = readSavedSelection();
          const savedSession = saved.year === selectedYear && saved.race === selectedRace
            ? data.sessions.find((session) => session.id === saved.session)?.id
            : undefined;
          setSelectedSession(savedSession ?? data.sessions[0].id);
        }
      } catch {
        setError('Ошибка загрузки типов сессий');
      } finally {
        setLoadingSessions(false);
      }
    };
    loadSessions();
  }, [selectedYear, selectedRace]);

  // Сохраняем выбранный этап и сессию, чтобы восстановить их после перезагрузки
  useEffect(() => {
    if (!selectedYear || !selectedRace || !selectedSession) return;
    try {
      window.localStorage.setItem(
        SELECTION_STORAGE_KEY,
        JSON.stringify({ year: selectedYear, race: selectedRace, session: selectedSession }),
      );
    } catch {
      // localStorage may be unavailable in private browsing
    }
  }, [selectedYear, selectedRace, selectedSession]);

  // Загрузка данных выбранной сессии
  useEffect(() => {
    if (!selectedYear || !selectedRace || !selectedSession) return;

    let cancelled = false;

    const loadData = async () => {
      setLoading(true);
      setError(null);
      setChartData(null);
      setQualifyingTableData(null);
      setDrivers([]);
      setSelectedDrivers([]);

      try {
        const result = await loadRace(selectedYear, selectedRace, selectedSession);
        if (cancelled || result.status !== 'success') return;

        setCurrentInfo(result.current);

        if (selectedSession.startsWith('practice_') || selectedSession === 'race' || selectedSession === 'sprint') {
          const driverCodes = getDriverCodesForYear(selectedYear);
          setDrivers(driverCodes);
          setSelectedDrivers(driverCodes.slice(0, 3));
        } else if (selectedSession === 'qualifying' || selectedSession === 'sprint_qualifying') {
          setQualifyingTableData(result.current.qualifying_data ?? null);
        }
      } catch {
        if (!cancelled) setError('Ошибка загрузки данных');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadData();
    return () => {
      cancelled = true;
    };
  }, [selectedYear, selectedRace, selectedSession]);

  useEffect(() => {
    if (displayMode !== 'fastResult' || (selectedSession !== 'race' && selectedSession !== 'sprint')) {
      return;
    }
    if (!selectedYear || !selectedRace) return;

    let cancelled = false;

    const loadFastResult = async () => {
      try {
        const data = await getFastResult(selectedYear, selectedRace, selectedSession);
        if (!cancelled) {
          setFastResultData(data.status === 'success' && data.data.length > 0 ? data.data : null);
        }
      } catch (error) {
        console.error('Ошибка загрузки быстрого результата:', error);
        if (!cancelled) setFastResultData(null);
      }
    };

    void loadFastResult();
    return () => {
      cancelled = true;
    };
  }, [displayMode, selectedSession, selectedYear, selectedRace]);

  const handlePlotQualifying = () => {
    if (currentInfo?.qualifying_data && currentInfo.qualifying_data.length > 0) {
      setQualifyingTableData(currentInfo.qualifying_data);
    } else {
      setError('Нет данных для отображения. Убедитесь, что файл квалификации существует.');
    }
  };

  const handleUpdateData = async () => {
  if (!selectedYear || !selectedRace || !selectedSession) {
    setError('Сначала выберите год, этап и сессию');
    return;
  }
  setUpdateDialogOpen(true);
  setUpdateStatus('loading');
  setUpdateResult(null);

  try {
    const data = await parseSelectedSession(selectedYear, selectedRace, selectedSession);
    if (data.status === 'success') {
      setUpdateStatus('success');
      setUpdateResult(data);

      // ✅ Убираем автоматическую перезагрузку (она вызывает ошибку)
      // await handleReload();

      // ✅ Показываем уведомление о необходимости обновления
      const notification = document.createElement('div');
      notification.textContent = '✅ Данные успешно преобразованы. Нажмите "Обновить данные" для загрузки.';
      notification.style.cssText = `
        position: fixed;
        bottom: 20px;
        right: 20px;
        background: #4caf50;
        color: white;
        padding: 12px 24px;
        border-radius: 4px;
        z-index: 9999;
        animation: fadeOut 5s forwards;
      `;
      document.body.appendChild(notification);
      setTimeout(() => notification.remove(), 5000);
    } else {
      setUpdateStatus('error');
      setUpdateResult(data);
    }
  } catch (error) {
    setUpdateStatus('error');
    setUpdateResult({ message: 'Ошибка соединения с сервером', error: String(error) });
  }
};

  const handleDownloadPdfs = async () => {
    if (!selectedYear || !selectedRace || !selectedSession) {
      setError('Сначала выберите год, этап и сессию');
      return;
    }
    setDownloadDialogOpen(true);
    setDownloadStatus('loading');
    setDownloadResult(null);

    try {
      const data = await downloadSelectedSession(selectedYear, selectedRace, selectedSession);
      setDownloadStatus(data.status === 'warning' ? 'warning' : 'success');
      setDownloadResult(data);
    } catch (error) {
      setDownloadStatus('error');
      setDownloadResult({
        status: 'error',
        message: error instanceof Error ? error.message : 'Ошибка скачивания PDF с FIA',
      });
    }
  };

  const handleReload = async () => {
    if (!currentInfo) return;
    setLoading(true);
    setError(null);

    try {
      await reloadData();
      const driversList = await getDrivers();
      setDrivers(driversList.map((driver) => driver.code ?? driver.name));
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

    } catch {
      setError('Ошибка обновления данных');
    } finally {
      setLoading(false);
    }
  };

  const handlePlot = async () => {
  if (selectedDrivers.length === 0) {
    console.warn('Гонщики не выбраны');
  }
  setLoading(true);
  try {
    const data = await getPlotData(selectedDrivers); // ← передаём коды (HAM, VER...)
    setChartData(data);
  } catch {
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
    const data = await parseFastResult(selectedYear, selectedRace, selectedSession);

    if (data.status === 'success') {
      const finalData = await getFastResult(selectedYear, selectedRace, selectedSession);
      if (finalData.status === 'success') {
        setFastResultData(finalData.data);
      }
    } else {
      setError(data.message ?? 'Ошибка распознавания');
    }
  } catch (error) {
    console.error('Ошибка:', error);
    setError('Ошибка при распознавании');
  } finally {
    setFastResultLoading(false);
  }
};

const loadConstructorsData = useCallback(async () => {
  if (!selectedYear || !selectedRace || !selectedSession) return;

  setConstructorsLoading(true);
  try {
    const data = await getConstructorsChampionship(selectedRace, selectedYear, selectedSession);
    setConstructorsData(data.status === 'success' ? data.data : null);
  } catch (error) {
    console.error('Ошибка загрузки чемпионата конструкторов:', error);
    setConstructorsData(null);
  } finally {
    setConstructorsLoading(false);
  }
}, [selectedYear, selectedRace, selectedSession]);

const loadChampionshipData = useCallback(async () => {
  if (!selectedYear || !selectedRace || !selectedSession) return;

  setChampionshipLoading(true);
  try {
    const data = await getDriversChampionship(selectedRace, selectedYear, selectedSession);
    setChampionshipData(data.status === 'success' ? data.data : null);
  } catch (error) {
    console.error('Ошибка загрузки чемпионата:', error);
    setChampionshipData(null);
  } finally {
    setChampionshipLoading(false);
  }
}, [selectedYear, selectedRace, selectedSession]);

useEffect(() => {
  if (displayMode === 'championship' && (selectedSession === 'race' || selectedSession === 'sprint')) {
    loadChampionshipData();
    loadConstructorsData();
  }
}, [displayMode, selectedSession, selectedYear, selectedRace, loadChampionshipData, loadConstructorsData]);

  const DownloadDialog = () => (
    <Dialog
      open={downloadDialogOpen}
      onClose={() => setDownloadDialogOpen(false)}
      maxWidth="sm"
      fullWidth
    >
      <DialogTitle>
        {downloadStatus === 'loading' && 'Скачивание PDF с FIA...'}
        {downloadStatus === 'success' && 'PDF скачаны с FIA'}
        {downloadStatus === 'warning' && 'PDF скачаны не полностью'}
        {downloadStatus === 'error' && 'Ошибка скачивания PDF'}
      </DialogTitle>
      <DialogContent>
        {downloadStatus === 'loading' && (
          <>
            <DialogContentText sx={{ mb: 2 }}>
              Скачиваем документы FIA только для выбранной сессии. Обычно это занимает несколько секунд.
            </DialogContentText>
            <LinearProgress />
            <Box sx={{ mt: 2, display: 'flex', justifyContent: 'center' }}>
              <CircularProgress size={40} />
            </Box>
          </>
        )}

        {(downloadStatus === 'success' || downloadStatus === 'warning') && downloadResult && (
          <>
            <Alert severity={downloadStatus === 'warning' ? 'warning' : 'success'} sx={{ mb: 2 }}>
              {downloadResult.message || 'Скачивание завершено'}
            </Alert>
            {downloadResult.session_folder && (
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                Папка сессии: {downloadResult.session_folder}
              </Typography>
            )}
            {downloadResult.files && downloadResult.files.length > 0 && (
              <>
                <Typography variant="subtitle2" sx={{ mt: 2, mb: 1 }}>
                  Новые PDF ({downloadResult.files.length}):
                </Typography>
                <List dense sx={{ maxHeight: 280, overflow: 'auto' }}>
                  {downloadResult.files.map((file: string) => (
                    <ListItem key={file}>
                      <ListItemIcon>
                        <InsertDriveFileIcon fontSize="small" color="success" />
                      </ListItemIcon>
                      <ListItemText primary={file} />
                      <CheckCircleIcon color="success" fontSize="small" />
                    </ListItem>
                  ))}
                </List>
              </>
            )}
            {downloadResult.failed && downloadResult.failed.length > 0 && (
              <Alert severity="error" sx={{ mt: 2 }}>
                {downloadResult.failed.slice(0, 5).map((item) => (
                  <Typography key={item.file} variant="body2">
                    {item.file}: {item.error}
                  </Typography>
                ))}
              </Alert>
            )}
            {downloadResult.event_url && (
              <Typography variant="body2" sx={{ mt: 2 }}>
                <a href={downloadResult.event_url} target="_blank" rel="noreferrer">
                  Открыть страницу FIA
                </a>
              </Typography>
            )}
          </>
        )}

        {downloadStatus === 'error' && downloadResult && (
          <Alert severity="error" sx={{ mt: 1 }}>
            {downloadResult.message || 'Ошибка скачивания PDF с FIA'}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setDownloadDialogOpen(false)}>Закрыть</Button>
      </DialogActions>
    </Dialog>
  );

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
    {/* Верхняя строка с заголовком и кнопками */}
    <Stack
      direction={{ xs: 'column', md: 'row' }}
      spacing={2}
      alignItems={{ xs: 'stretch', md: 'center' }}
      justifyContent="space-between"
      sx={{ mb: 3 }}
    >
      <Typography variant="h3" component="h1">
        F1Party
      </Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <Button
          variant="contained"
          onClick={handleDownloadPdfs}
          disabled={loading || !selectedSession || downloadStatus === 'loading'}
          startIcon={<DownloadIcon />}
          color="primary"
          size="large"
        >
          Скачать PDF с FIA
        </Button>
        <Button
          variant="outlined"
          onClick={handleUpdateData}
          disabled={loading || !selectedSession || downloadStatus === 'loading'}
          startIcon={<CloudDownloadIcon />}
          color="secondary"
          size="large"
        >
          Преобразовать данные с FIA
        </Button>
      </Stack>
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
              {session.name === "Гонка" ? "Гонка" :
               session.name === "Квалификация" ? "Квалификация" :
               session.name === "Спринт" ? "Спринт" :
               session.name === "Спринт-квалификация" ? "Спринт-квалификация" :
               session.name}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        {loadingSessions && <CircularProgress size={20} sx={{ ml: 2 }} />}
      </Box>

      <Divider sx={{ my: 2 }} />

      {/* Гонщики (только для гонки/спринта) */}
      {(selectedSession === 'race' || selectedSession === 'sprint' || selectedSession === 'practice_1' || selectedSession === 'practice_2' || selectedSession === 'practice_3') && drivers.length > 0 && (
  <>
    <Typography variant="subtitle2" color="text.secondary" gutterBottom>
      Гонщики
    </Typography>
    <DriverSelector
      drivers={drivers}          // теперь массив кодов
      selectedDrivers={selectedDrivers}
      onSelect={setSelectedDrivers}
      year={selectedYear}
    />
    <Divider sx={{ my: 2 }} />
  </>
)}

      {/* Кнопки управления для гонки/спринта */}
      {(selectedSession === 'race' || selectedSession === 'sprint' || selectedSession === 'practice_1' || selectedSession === 'practice_2' || selectedSession === 'practice_3') && (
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
              <ToggleButton value="championship">Чемпионат</ToggleButton>
            </ToggleButtonGroup>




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
                disabled={loading}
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

      {(selectedSession === 'race' || selectedSession === 'sprint' || selectedSession === 'practice_1' || selectedSession === 'practice_2' || selectedSession === 'practice_3') && drivers.length > 0 && (
        <Box sx={{ mt: 2, pt: 1, borderTop: '1px solid #eee' }}>
          <Typography variant="body2" color="text.secondary">
            Выбрано гонщиков: <strong>{selectedDrivers.length}</strong> из {drivers.length}
          </Typography>
        </Box>
      )}
    </Paper>

    {error && <Alert severity="error" sx={{ mb: 3 }}>{error}</Alert>}

    {/* Отображение графика (режим графиков, гонка/спринт) */}
    {displayMode === 'chart' && chartData &&
 (selectedSession === 'race' || selectedSession === 'sprint' ||
  selectedSession === 'practice_1' || selectedSession === 'practice_2' || selectedSession === 'practice_3') && (
      <Paper sx={{ p: 3 }}>
        <LapTimeChart
          data={chartData}
          selectedDrivers={selectedDrivers}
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
    {displayMode === 'result' &&
 (selectedSession === 'race' || selectedSession === 'sprint' ||
  selectedSession === 'practice_1' || selectedSession === 'practice_2' || selectedSession === 'practice_3') && (
      <RaceResultTable
        raceTitle={currentInfo?.name}
        year={selectedYear}
        sessionType={selectedSession}
      />
    )}

    {displayMode === 'championship' && (selectedSession === 'race' || selectedSession === 'sprint') && (
  <Box>
    {/* Переключатель подрежимов */}
    <Box sx={{ mb: 2, display: 'flex', justifyContent: 'center' }}>
      <ToggleButtonGroup
        value={championshipSubMode}
        exclusive
        onChange={(_, val) => val && setChampionshipSubMode(val)}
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
            fontFamily: TYPOGRAPHY.family.primary,
            '&.Mui-selected': {
              bgcolor: '#1a1a1a',
              color: '#ffffff',
            }
          }
        }}
      >
        <ToggleButton value="drivers">DRIVERS</ToggleButton>
  <ToggleButton value="constructors">CONSTRUCTORS</ToggleButton>
  <ToggleButton value="total_dr">TOTAL_DR</ToggleButton>
  <ToggleButton value="total_const">TOTAL_CONST</ToggleButton>
      </ToggleButtonGroup>
    </Box>

    {/* Отображение выбранного компонента */}
    {championshipSubMode === 'drivers' && (
      <DriversChampionshipTable
        data={championshipData}
        sessionType={selectedSession}
        title={`${currentInfo?.name || ''} - DRIVERS CHAMPIONSHIP`}
        year={selectedYear}
        loading={championshipLoading}
        onRefresh={loadChampionshipData}
      />
    )}

    {championshipSubMode === 'constructors' && (
  <ConstructorsChampionshipTable
    data={constructorsData}
    sessionType={selectedSession}
    title={`${currentInfo?.name || ''} - CONSTRUCTORS CHAMPIONSHIP`}
    year={selectedYear}
    loading={constructorsLoading}
    onRefresh={loadConstructorsData}
  />
)}

    {championshipSubMode === 'total_dr' && (
  <TotalChampionshipTable
    driversData={championshipData}
    constructorsData={constructorsData}
    sessionType={selectedSession}
    title={currentInfo?.name || ''}
    year={selectedYear}
    driversLoading={championshipLoading}
    constructorsLoading={constructorsLoading}
    onRefresh={() => {
      loadChampionshipData();
      loadConstructorsData();
    }}
  />
)}

{championshipSubMode === 'total_const' && (
  <TotalChampionshipTableConstructors
    data={constructorsData}
    sessionType={selectedSession}
    title={currentInfo?.name || ''}
    year={selectedYear}
    loading={constructorsLoading}
    onRefresh={loadConstructorsData}
  />
)}
  </Box>
)}

    {/* Отображение таблицы квалификации */}
    {qualifyingTableData && (selectedSession === 'qualifying' || selectedSession === 'sprint_qualifying') && (
  qualifyingMode === 'table' ? (
    <QualifyingTable
      data={qualifyingTableData}
      title={currentInfo?.name.replace(/ - (qualifying|sprint_qualifying)$/, '') + ' QUALIFICATION' || 'Qualification'}
      year={selectedYear}
    />
  ) : (
    <StartingGrid
      data={qualifyingTableData}
      title={currentInfo?.name.replace(/ - (qualifying|sprint_qualifying)$/, '')  || 'Qualification'}
      year={selectedYear}
      circuitName={currentInfo?.name}
    />
  )
)}

    <DownloadDialog />
    <UpdateDialog />
  </Container>
);
}

export default App;
