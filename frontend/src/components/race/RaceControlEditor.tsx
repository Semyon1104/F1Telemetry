import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  IconButton,
  Paper,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import CloseIcon from '@mui/icons-material/Close';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditIcon from '@mui/icons-material/Edit';
import {
  getRaceControl,
  saveRaceControl,
  type RaceControlInterval,
  type RaceControlType,
} from '../../services/api';

const CHART_FONT_FAMILY = "'Formula1-Bold_web_0'";

interface RaceControlEditorProps {
  raceTitle?: string;
  year?: string;
  sessionType?: string;
  onChange: (intervals: RaceControlInterval[]) => void;
}

const isSupportedSession = (sessionType?: string): boolean =>
  sessionType === 'race' || sessionType === 'sprint';

const parseLap = (value: string): number | null => {
  const lap = Number(value);
  return Number.isInteger(lap) && lap > 0 ? lap : null;
};

const RaceControlEditor: React.FC<RaceControlEditorProps> = ({
  raceTitle,
  year,
  sessionType,
  onChange,
}) => {
  const [intervals, setIntervals] = useState<RaceControlInterval[]>([]);
  const [type, setType] = useState<RaceControlType>('SC');
  const [startLap, setStartLap] = useState('');
  const [endLap, setEndLap] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const raceKey = raceTitle?.split(' - ')[0] || '';
  const supported = isSupportedSession(sessionType);

  const resetForm = () => {
    setType('SC');
    setStartLap('');
    setEndLap('');
    setEditingIndex(null);
  };

  useEffect(() => {
    let active = true;
    if (!raceKey || !year || !sessionType || !supported) {
      setIntervals([]);
      onChange([]);
      setEditingIndex(null);
      return () => {
        active = false;
      };
    }

    setIntervals([]);
    onChange([]);
    setEditingIndex(null);
    setType('SC');
    setStartLap('');
    setEndLap('');
    setLoading(true);
    setError(null);
    getRaceControl(raceKey, year, sessionType)
      .then((response) => {
        if (!active) return;
        const loaded = response.intervals ?? [];
        setIntervals(loaded);
        onChange(loaded);
      })
      .catch((requestError: unknown) => {
        if (!active) return;
        setError(requestError instanceof Error ? requestError.message : 'Failed to load SC / VSC intervals');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [raceKey, year, sessionType, supported, onChange]);

  const persist = async (nextIntervals: RaceControlInterval[]): Promise<boolean> => {
    if (!raceKey || !year || !sessionType) return false;
    setSaving(true);
    setError(null);
    try {
      const response = await saveRaceControl(raceKey, year, sessionType, nextIntervals);
      const saved = response.intervals ?? nextIntervals;
      setIntervals(saved);
      onChange(saved);
      return true;
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Failed to save SC / VSC intervals');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const submitInterval = async () => {
    const start = parseLap(startLap);
    const end = parseLap(endLap);
    if (start === null || end === null) {
      setError('Enter positive integer lap numbers.');
      return;
    }
    if (end < start) {
      setError('End lap must be greater than or equal to start lap.');
      return;
    }

    const nextInterval: RaceControlInterval = { type, start_lap: start, end_lap: end };
    const duplicate = intervals.some(
      (interval, index) =>
        index !== editingIndex &&
        interval.type === nextInterval.type &&
        interval.start_lap === nextInterval.start_lap &&
        interval.end_lap === nextInterval.end_lap,
    );
    if (duplicate) {
      setError('This SC / VSC interval already exists.');
      return;
    }

    const nextIntervals = editingIndex === null
      ? [...intervals, nextInterval]
      : intervals.map((interval, index) => (index === editingIndex ? nextInterval : interval));
    nextIntervals.sort((a, b) =>
      a.start_lap - b.start_lap || a.end_lap - b.end_lap || a.type.localeCompare(b.type),
    );

    if (await persist(nextIntervals)) resetForm();
  };

  const editInterval = (index: number) => {
    const interval = intervals[index];
    setType(interval.type);
    setStartLap(String(interval.start_lap));
    setEndLap(String(interval.end_lap));
    setEditingIndex(index);
    setError(null);
  };

  const deleteInterval = async (index: number) => {
    if (!window.confirm('Delete this SC / VSC interval?')) return;
    const nextIntervals = intervals.filter((_, intervalIndex) => intervalIndex !== index);
    if (await persist(nextIntervals)) {
      if (editingIndex === index) resetForm();
      else if (editingIndex !== null && editingIndex > index) setEditingIndex(editingIndex - 1);
    }
  };

  if (!supported) return null;

  return (
    <Paper
      variant="outlined"
      sx={{ mt: 2, p: 1.25, bgcolor: '#faf8ec', borderColor: '#d8c766', borderRadius: 1 }}
    >
      <Stack direction={{ xs: 'column', lg: 'row' }} spacing={1.5} alignItems={{ lg: 'center' }}>
        <Box sx={{ minWidth: 150 }}>
          <Typography sx={{ fontFamily: CHART_FONT_FAMILY, fontSize: '0.8rem', fontWeight: 700 }}>
            SC / VSC
          </Typography>
          <Typography sx={{ fontFamily: CHART_FONT_FAMILY, fontSize: '0.62rem', color: '#666' }}>
            Neutralization windows on the lap chart
          </Typography>
        </Box>

        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
          <ToggleButtonGroup
            exclusive
            size="small"
            value={type}
            onChange={(_, nextType: RaceControlType | null) => nextType && setType(nextType)}
            disabled={loading || saving}
          >
            <ToggleButton value="SC" sx={{ fontFamily: CHART_FONT_FAMILY, px: 1.5 }}>SC</ToggleButton>
            <ToggleButton value="VSC" sx={{ fontFamily: CHART_FONT_FAMILY, px: 1.5 }}>VSC</ToggleButton>
          </ToggleButtonGroup>

          <TextField
            label="START LAP"
            size="small"
            value={startLap}
            onChange={(event) => setStartLap(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && submitInterval()}
            disabled={loading || saving}
            sx={{ width: 105 }}
          />
          <Typography sx={{ fontFamily: CHART_FONT_FAMILY }}>-</Typography>
          <TextField
            label="END LAP"
            size="small"
            value={endLap}
            onChange={(event) => setEndLap(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && submitInterval()}
            disabled={loading || saving}
            sx={{ width: 105 }}
          />
          <Button
            variant="contained"
            size="small"
            startIcon={<CheckIcon />}
            onClick={submitInterval}
            disabled={loading || saving}
            sx={{ fontFamily: CHART_FONT_FAMILY, bgcolor: '#c9a800', color: '#111', '&:hover': { bgcolor: '#b59700' } }}
          >
            {editingIndex === null ? 'ADD' : 'SAVE'}
          </Button>
          {editingIndex !== null && (
            <IconButton size="small" onClick={resetForm} disabled={saving} aria-label="Cancel editing">
              <CloseIcon fontSize="small" />
            </IconButton>
          )}
          {saving && <CircularProgress size={18} />}
        </Stack>
      </Stack>

      {error && <Alert severity="error" sx={{ mt: 1, py: 0 }}>{error}</Alert>}

      <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mt: 1 }}>
        {loading ? (
          <Typography sx={{ fontFamily: CHART_FONT_FAMILY, fontSize: '0.65rem', color: '#666' }}>
            Loading intervals...
          </Typography>
        ) : intervals.length === 0 ? (
          <Typography sx={{ fontFamily: CHART_FONT_FAMILY, fontSize: '0.65rem', color: '#666' }}>
            No SC / VSC intervals saved for this session.
          </Typography>
        ) : intervals.map((interval, index) => (
          <Box
            key={`${interval.type}-${interval.start_lap}-${interval.end_lap}-${index}`}
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 0.5,
              px: 0.75,
              py: 0.25,
              border: '1px solid #d8c766',
              borderRadius: 1,
              bgcolor: 'rgba(255, 213, 79, 0.35)',
            }}
          >
            <Typography sx={{ fontFamily: CHART_FONT_FAMILY, fontSize: '0.68rem', fontWeight: 700 }}>
              {interval.type}
            </Typography>
            <Typography sx={{ fontFamily: CHART_FONT_FAMILY, fontSize: '0.65rem' }}>
              L{interval.start_lap}-L{interval.end_lap}
            </Typography>
            <IconButton size="small" onClick={() => editInterval(index)} disabled={saving} aria-label="Edit interval">
              <EditIcon sx={{ fontSize: 14 }} />
            </IconButton>
            <IconButton size="small" onClick={() => deleteInterval(index)} disabled={saving} aria-label="Delete interval">
              <DeleteOutlineIcon sx={{ fontSize: 15 }} />
            </IconButton>
          </Box>
        ))}
      </Stack>
    </Paper>
  );
};

export default RaceControlEditor;
