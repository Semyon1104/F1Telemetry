import React from 'react';
import { Box, Button } from '@mui/material';

interface ViewToggleProps {
  value: string;
  onChange: (value: any) => void;
  options: { value: string; label: string }[];
}

const ViewToggle: React.FC<ViewToggleProps> = ({ value, onChange, options }) => {
  return (
    <Box
      sx={{
        display: 'flex',
        gap: 1,
        p: 0.5,
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 1,
        bgcolor: 'background.paper',
      }}
    >
      {options.map((option) => (
        <Button
          key={option.value}
          size="small"
          variant={value === option.value ? 'contained' : 'text'}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </Button>
      ))}
    </Box>
  );
};

export default ViewToggle;