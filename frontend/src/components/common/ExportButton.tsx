// frontend/src/components/common/ExportButton.tsx
import React from 'react';
import { Button } from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';

interface ExportButtonProps {
  onClick: () => void;
  id?: string;
}

const ExportButton: React.FC<ExportButtonProps> = ({ onClick, id }) => {
  return (
    <Button
      id={id || 'export-btn'}
      variant="outlined"
      startIcon={<DownloadIcon />}
      onClick={onClick}
      sx={{
        textTransform: 'none',
        fontSize: '0.7rem',
        fontWeight: 600,
        letterSpacing: '0.5px',
        px: 2.5,
        py: 0.8,
        borderRadius: 2,
        border: '1px solid #d0d0d0',
        color: '#333',
        backgroundColor: '#fff',
        '&:hover': {
          backgroundColor: '#f5f5f5',
          border: '1px solid #bdbdbd'
        },
        '& .MuiButton-startIcon svg': { fontSize: '1rem' }
      }}
    >
      СОХРАНИТЬ КАК PNG
    </Button>
  );
};

export default ExportButton;