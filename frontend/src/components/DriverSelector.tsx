import React from 'react';
import {
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Box,
  Chip,
  OutlinedInput,
  Checkbox,
  ListItemText,
  Button,
  Stack,
} from '@mui/material';

interface DriverSelectorProps {
  drivers: string[];
  selectedDrivers: string[];
  onSelect: (drivers: string[]) => void;
}

// Цветовая схема для гонщиков (та же, что и в графике)
const driverColors: { [key: string]: string } = {
  'HAM': '#E3002C', 'LEC': '#E3002C',
  'ANT': '#00D2BE', 'RUS': '#00D2BE',
  'VER': '#1E41B0', 'HAD': '#1E41B0',
  'NOR': '#FF8000', 'PIA': '#FF8000',
  'STR': '#006F62', 'ALO': '#006F62',
  'SAI': '#2D9CDB', 'ALB': '#2D9CDB',
  'GAS': '#FF69B4', 'COL': '#FF69B4',
  'BOR': '#808080', 'HUL': '#808080',
  'BEA': '#000000', 'OCO': '#000000',
  'LAW': '#FFFFFF', 'LIN': '#FFFFFF',
  'PER': '#8B4513', 'BOT': '#8B4513',
};

// Функция для определения цвета текста на основе фона
const getTextColor = (backgroundColor: string): string => {
  // Для белого фона используем черный текст
  if (backgroundColor === '#FFFFFF') return '#000000';
  // Для черного фона используем белый текст
  if (backgroundColor === '#000000') return '#FFFFFF';
  // Для темных цветов используем белый текст
  const darkColors = ['#1E41B0', '#006F62', '#8B4513', '#808080'];
  if (darkColors.includes(backgroundColor)) return '#FFFFFF';
  // Для светлых цветов используем черный текст
  return '#000000';
};

const DriverSelector: React.FC<DriverSelectorProps> = ({
  drivers,
  selectedDrivers,
  onSelect,
}) => {
  const handleChange = (event: any) => {
    const value = event.target.value;
    onSelect(typeof value === 'string' ? value.split(',') : value);
  };

  const handleSelectAll = () => {
    onSelect([...drivers]);
  };

  const handleClearAll = () => {
    onSelect([]);
  };

  return (
    <Box>
      <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
        <Button
          variant="outlined"
          size="small"
          onClick={handleSelectAll}
          sx={{ textTransform: 'none' }}
        >
          Выбрать всех
        </Button>
        <Button
          variant="outlined"
          size="small"
          onClick={handleClearAll}
          sx={{ textTransform: 'none' }}
        >
          Удалить всех
        </Button>
      </Stack>
      <FormControl fullWidth>
        <InputLabel>Выберите гонщиков</InputLabel>
        <Select
          multiple
          value={selectedDrivers}
          onChange={handleChange}
          input={<OutlinedInput label="Выберите гонщиков" />}
          renderValue={(selected) => (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
              {selected.map((value) => {
                const bgColor = driverColors[value] || '#e0e0e0';
                const textColor = getTextColor(bgColor);
                return (
                  <Chip
                    key={value}
                    label={value}
                    size="small"
                    sx={{
                      backgroundColor: bgColor,
                      color: textColor,
                      fontWeight: 'bold',
                      border: bgColor === '#FFFFFF' ? '1px solid #ccc' : 'none'
                    }}
                  />
                );
              })}
            </Box>
          )}
        >
          {drivers.map((driver) => {
            const bgColor = driverColors[driver] || '#8884d8';
            const textColor = getTextColor(bgColor);
            return (
              <MenuItem key={driver} value={driver}>
                <Checkbox checked={selectedDrivers.includes(driver)} />
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Box
                    sx={{
                      width: 16,
                      height: 16,
                      backgroundColor: bgColor,
                      borderRadius: '2px',
                      border: bgColor === '#FFFFFF' ? '1px solid #ccc' : 'none'
                    }}
                  />
                  <ListItemText
                    primary={driver}
                    primaryTypographyProps={{
                      style: { color: 'inherit' }
                    }}
                  />
                </Box>
              </MenuItem>
            );
          })}
        </Select>
      </FormControl>
    </Box>
  );
};

export default DriverSelector;