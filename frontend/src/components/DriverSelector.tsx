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
import { getDriverColor, getTextColor } from './utils/driverColors';

interface DriverSelectorProps {
  drivers: string[];
  selectedDrivers: string[];
  onSelect: (drivers: string[]) => void;
  year?: string;
  raceKey?: string;
}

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
                        color: isWhiteColor ? '#666' : bgColor,
                        '&.Mui-checked': {
                          color: bgColor,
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