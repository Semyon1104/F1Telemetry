import React from 'react';
import { Typography } from '@mui/material';

interface WatermarkProps {
  opacity?: number;
  color?: string;
}

const Watermark: React.FC<WatermarkProps> = ({ opacity = 0.12, color = '#000' }) => {
  const currentYear = new Date().getFullYear();

  return (
    <>
      <Typography
        className="watermark-corner"
        sx={{
          position: 'absolute',
          bottom: 16,
          right: 16,
          opacity,
          fontSize: '0.75rem',
          color,
          pointerEvents: 'none',
          zIndex: 10,
          fontFamily: 'monospace',
        }}
      >
        © F1Party {currentYear} | https://t.me/formula1party
      </Typography>
      <Typography
        className="watermark-center"
        sx={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%) rotate(-20deg)',
          opacity: opacity * 0.6,
          fontSize: '2rem',
          fontWeight: 'bold',
          color,
          pointerEvents: 'none',
          zIndex: 10,
          whiteSpace: 'nowrap',
          letterSpacing: '4px',
        }}
      >
        F1Party
      </Typography>
    </>
  );
};

export default Watermark;