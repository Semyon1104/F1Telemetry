import React from 'react';
import {
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Box,
  CircularProgress,
  Alert,
} from '@mui/material';

interface RaceFile {
  filename: string;
  name: string;
  path: string;
}

interface RaceSelectorProps {
  files: RaceFile[];
  currentFile: string | null;
  onSelect: (filename: string) => void;
  loading: boolean;
  error: string | null;
}

const RaceSelector: React.FC<RaceSelectorProps> = ({
  files,
  currentFile,
  onSelect,
  loading,
  error,
}) => {
  const handleChange = (event: any) => {
    onSelect(event.target.value as string);
  };

  return (
    <Box sx={{ minWidth: 250 }}>
      <FormControl fullWidth>
        <InputLabel>Выберите этап</InputLabel>
        <Select
          value={currentFile || ''}
          onChange={handleChange}
          label="Выберите этап"
          disabled={loading || files.length === 0}
        >
          {files.map((file) => (
            <MenuItem key={file.filename} value={file.filename}>
              {file.name}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      {loading && (
        <Box sx={{ display: 'flex', alignItems: 'center', mt: 1 }}>
          <CircularProgress size={20} sx={{ mr: 1 }} />
          <span>Загрузка данных...</span>
        </Box>
      )}
      {error && (
        <Alert severity="error" sx={{ mt: 1 }}>
          {error}
        </Alert>
      )}
      {files.length === 0 && !loading && (
        <Alert severity="warning" sx={{ mt: 1 }}>
          Нет файлов с данными. Поместите CSV файлы в папку backend/data/
        </Alert>
      )}
    </Box>
  );
};

export default RaceSelector;