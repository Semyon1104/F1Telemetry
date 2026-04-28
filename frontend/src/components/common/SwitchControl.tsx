import React from 'react';
import { FormControlLabel, Switch, Typography } from '@mui/material';

interface SwitchControlProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}

const SwitchControl: React.FC<SwitchControlProps> = ({ checked, onChange, label }) => {
  return (
    <FormControlLabel
      control={
        <Switch
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          color="primary"
          size="small"
        />
      }
      label={
        <Typography variant="body2" sx={{ fontSize: '0.7rem' }}>
          {label}
        </Typography>
      }
    />
  );
};

export default SwitchControl;