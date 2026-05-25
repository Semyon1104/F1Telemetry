// Цвета для гонщиков (базовые)
export const defaultColors: { [key: string]: string } = {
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

// Цвета для 2024 года
export const colors2024: { [key: string]: string } = {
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
export const colors2025: { [key: string]: string } = {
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

export const driverCodeToFullName: Record<string, string> = {
  'VER': 'Max VERSTAPPEN',
  'HAM': 'Lewis HAMILTON',
  'LEC': 'Charles LECLERC',
  'ANT': 'Kimi ANTONELLI',
  'RUS': 'George RUSSELL',
  'NOR': 'Lando NORRIS',
  'PIA': 'Oscar PIASTRI',
  'STR': 'Lance STROLL',
  'ALO': 'Fernando ALONSO',
  'SAI': 'Carlos SAINZ',
  'ALB': 'Alexander ALBON',
  'GAS': 'Pierre GASLY',
  'COL': 'Franco COLAPINTO',
  'BOR': 'Gabriel BORTOLETO',
  'HUL': 'Nico HULKENBERG',
  'BEA': 'Oliver BEARMAN',
  'OCO': 'Esteban OCON',
  'LAW': 'Liam LAWSON',
  'LIN': 'Arvid LINDBLAD',
  'PER': 'Sergio PEREZ',
  'BOT': 'Valtteri BOTTAS',
};

export const getDriverColor = (driver: string, year?: string, raceKey?: string): string => {
  if (!year) return defaultColors[driver] || '#8884d8';

  if (year === '2024') {
    return colors2024[driver] || defaultColors[driver] || '#8884d8';
  }

  if (year === '2025') {
    return colors2025[driver] || defaultColors[driver] || '#8884d8';
  }

  return defaultColors[driver] || '#8884d8';
};

export const getDriverCodesForYear = (year?: string): string[] => {
  if (year === '2024') {
    return Object.keys(colors2024);
  }
  if (year === '2025') {
    return Object.keys(colors2025);
  }
  // По умолчанию (2026 и другие) используем defaultColors
  return Object.keys(defaultColors);
};

export const getTextColor = (backgroundColor: string): string => {
  if (backgroundColor === '#FFFFFF') return '#000000';
  if (backgroundColor === '#000000') return '#FFFFFF';
  const darkColors = ['#1E41B0', '#006F62', '#8B4513', '#808080', '#E3002C', '#9C27B0', '#3F51B5', '#009688'];
  if (darkColors.includes(backgroundColor)) return '#FFFFFF';
  return '#000000';
};