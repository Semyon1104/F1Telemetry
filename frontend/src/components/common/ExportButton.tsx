import React from 'react';
import { Button, CircularProgress } from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';

interface ExportButtonProps {
  onClick: () => void;
  isLoading?: boolean;
}

const ExportButton: React.FC<ExportButtonProps> = ({ onClick, isLoading = false }) => {
  return (
    <Button
      id="export-btn"
      variant="contained"
      startIcon={<DownloadIcon />}
      onClick={onClick}
      disabled={isLoading}
      sx={{ textTransform: 'none' }}
    >
      {isLoading ? <CircularProgress size={24} /> : 'Сохранить график как PNG'}
    </Button>
  );
};

export default ExportButton;