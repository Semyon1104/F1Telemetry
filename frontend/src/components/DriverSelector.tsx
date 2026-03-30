import React from 'react';
import {
  Box,
  FormControlLabel,
  Checkbox,
  Button,
  Stack,
  Paper,
  Typography,
  Grid,
} from '@mui/material';

interface DriverSelectorProps {
  drivers: string[];
  selectedDrivers: string[];
  onSelect: (drivers: string[]) => void;
  year?: string;
  raceKey?: string;
}

// Цвета для гонщиков (базовые)
const defaultColors: { [key: string]: string } = {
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
  'TSU': '#FFFFFF', 'YU': '#90EE90',
  'MAG': '#000000', 'RIC': '#FFFFFF',
  'SAR': '#2D9CDB', 'DOO': '#FF69B4',
};

// Цвета для 2024 года
const colors2024: { [key: string]: string } = {
  'VER': '#1E41B0',
  'PER': '#1E41B0',
  'HAM': '#00D2BE',
  'RUS': '#00D2BE',
  'LEC': '#E3002C',
  'SAI': '#E3002C',
  'NOR': '#FF8000',
  'PIA': '#FF8000',
  'ALO': '#006F62',
  'STR': '#006F62',
  'GAS': '#FF69B4',
  'OCO': '#FF69B4',
  'HUL': '#000000',
  'MAG': '#000000',
  'ALB': '#2D9CDB',
  'SAR': '#2D9CDB',
  'TSU': '#1E41B0',
  'RIC': '#1E41B0',
  'BOT': '#90EE90',
  'ZHO': '#90EE90',
};

// Цвета для 2025 года (базовые)
const colors2025: { [key: string]: string } = {
  'VER': '#1E41B0',
  'PER': '#1E41B0',
  'HAM': '#E3002C',
  'LEC': '#E3002C',
  'RUS': '#00D2BE',
  'ANT': '#00D2BE',
  'NOR': '#FF8000',
  'PIA': '#FF8000',
  'ALO': '#006F62',
  'STR': '#006F62',
  'SAI': '#2D9CDB',
  'ALB': '#2D9CDB',
  'GAS': '#FF69B4',
  'OCO': '#000000',
  'HUL': '#90EE90',
  'BOR': '#90EE90',
  'LAW': '#1E41B0',
  'COL': '#FF69B4',
  'BOT': '#8B4513',
  'BEA': '#000000',
  'HAD': '#FFFFFF',
  'DOO': '#FF69B4',
  'TSU': '#FFFFFF',
  'YU': '#90EE90',
};

const getDriverColor = (driver: string, year?: string, raceKey?: string): string => {
  if (!year) return defaultColors[driver] || '#8884d8';

  if (year === '2024') {
    return colors2024[driver] || defaultColors[driver] || '#8884d8';
  }

  if (year === '2025') {
    return colors2025[driver] || defaultColors[driver] || '#8884d8';
  }

  return defaultColors[driver] || '#8884d8';
};

const getTextColor = (backgroundColor: string): string => {
  if (backgroundColor === '#FFFFFF') return '#000000';
  if (backgroundColor === '#000000') return '#FFFFFF';
  const darkColors = ['#1E41B0', '#006F62', '#8B4513', '#808080', '#E3002C'];
  if (darkColors.includes(backgroundColor)) return '#FFFFFF';
  return '#000000';
};

const DriverSelector: React.FC<DriverSelectorProps> = ({
  drivers,
  selectedDrivers,
  onSelect,
  year,
  raceKey,
}) => {
  const handleToggle = (driver: string) => {
    if (selectedDrivers.includes(driver)) {
      onSelect(selectedDrivers.filter(d => d !== driver));
    } else {
      onSelect([...selectedDrivers, driver]);
    }
  };

  const handleSelectAll = () => {
    onSelect([...drivers]);
  };

  const handleClearAll = () => {
    onSelect([]);
  };

  return (
    <Box>
      <Stack direction="row" spacing={2} sx={{ mb: 2 }}>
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
        <Typography variant="body2" sx={{ ml: 'auto', alignSelf: 'center' }}>
          Выбрано: {selectedDrivers.length} / {drivers.length}
        </Typography>
      </Stack>

      <Paper
        variant="outlined"
        sx={{
          p: 2,
          maxHeight: 200,
          overflow: 'auto',
          bgcolor: 'background.default'
        }}
      >
        <Grid container spacing={1}>
          {drivers.map((driver) => {
            const bgColor = getDriverColor(driver, year, raceKey);
            const textColor = getTextColor(bgColor);
            const isSelected = selectedDrivers.includes(driver);
            const isWhiteColor = bgColor === '#FFFFFF';

            return (
              <Grid item xs={6} sm={4} md={3} lg={2} key={driver}>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={isSelected}
                      onChange={() => handleToggle(driver)}
                      size="small"
                      sx={{
                        // Невыбранное состояние
                        color: isWhiteColor ? '#666' : bgColor,
                        // Выбранное состояние
                        '&.Mui-checked': {
                          color: bgColor,
                          // Для белых цветов добавляем обводку
                          ...(isWhiteColor && {
                            '& .MuiSvgIcon-root': {
                              border: '1px solid #999',
                              borderRadius: '2px',
                            }
                          }),
                        },
                      }}
                    />
                  }
                  label={
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <Box
                        sx={{
                          width: 14,
                          height: 14,
                          backgroundColor: bgColor,
                          borderRadius: '2px',
                          border: isWhiteColor ? '1px solid #999' : 'none',
                        }}
                      />
                      <Typography
                        variant="body2"
                        sx={{
                          fontWeight: 500,
                          color: 'text.primary',
                          fontSize: '0.8rem',
                        }}
                      >
                        {driver}
                      </Typography>
                    </Box>
                  }
                  sx={{
                    m: 0,
                    '& .MuiFormControlLabel-label': {
                      fontSize: '0.875rem',
                    },
                  }}
                />
              </Grid>
            );
          })}
        </Grid>
      </Paper>
    </Box>
  );
};

export default DriverSelector;