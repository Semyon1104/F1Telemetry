import { Box, Button } from '@mui/material';

interface ViewToggleProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
}

function ViewToggle<T extends string>({ value, onChange, options }: ViewToggleProps<T>) {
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
}

export default ViewToggle;