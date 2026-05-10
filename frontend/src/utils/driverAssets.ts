// frontend/src/utils/driverAssets.ts

// Маппинг кодов гонщиков на эмблемы команд
export const driverEmblems: { [key: string]: string } = {
  'NOR': '/emblems/mclaren.png',
  'PIA': '/emblems/mclaren.png',
  'VER': '/emblems/redbull.png',
  'HAD': '/emblems/redbull.png',
  'HAM': '/emblems/ferrari.png',
  'LEC': '/emblems/ferrari.png',
  'RUS': '/emblems/mercedes.png',
  'ANT': '/emblems/mercedes.png',
  'ALO': '/emblems/astonmartin.png',
  'STR': '/emblems/astonmartin.png',
  'GAS': '/emblems/alpine.png',
  'COL': '/emblems/alpine.png',
  'BOT': '/emblems/cadillac.png',
  'PER': '/emblems/cadillac.png',
  'BEA': '/emblems/haas.png',
  'OCO': '/emblems/haas.png',
  'LAW': '/emblems/racingbulls.png',
  'LIN': '/emblems/racingbulls.png',
  'ALB': '/emblems/williams.png',
  'SAI': '/emblems/williams.png',
  'HUL': '/emblems/audi.png',
  'BOR': '/emblems/audi.png',

  // Добавь остальных гонщиков по мере необходимости
};


// Функция для получения пути к эмблеме
export const getDriverEmblem = (driverCode: string): string => {
  return driverEmblems[driverCode] || '/emblems/default.png';
};


export const driverPhotos: { [key: string]: string } = {
  'NOR': '/photos/lando.png',
  'PIA': '/photos/oscar.png',
  'VER': '/photos/max.png',
  'HAD': '/photos/isaak.png',
  'HAM': '/photos/luis.png',
  'LEC': '/photos/charles.png',
  'RUS': '/photos/george.png',
  'ANT': '/photos/kimi.png',
  'ALO': '/photos/fernando.png',
  'STR': '/photos/lance.png',
  'GAS': '/photos/pierre.png',
  'COL': '/photos/franco.png',
  'BOT': '/photos/valtteri.png',
  'PER': '/photos/sergio.png',
  'BEA': '/photos/oliver.png',
  'OCO': '/photos/esteban.png',
  'LAW': '/photos/liam.png',
  'LIN': '/photos/arvid.png',
  'ALB': '/photos/alex.png',
  'SAI': '/photos/carlos.png',
  'HUL': '/photos/nico.png',
  'BOR': '/photos/gabriel.png',
};

export const getDriverPhoto = (driverCode: string): string => {
  return driverPhotos[driverCode] || '/photos/default.png';
};

export const driverCars: { [key: string]: string } = {
  'NOR': '/cars/mclaren.png',
  'PIA': '/cars/mclaren.png',
  'VER': '/cars/redbull.png',
  'HAD': '/cars/redbull.png',
  'HAM': '/cars/ferrari.png',
  'LEC': '/cars/ferrari.png',
  'RUS': '/cars/mercedes.png',
  'ANT': '/cars/mercedes.png',
  'ALO': '/cars/astonmartin.png',
  'STR': '/cars/astonmartin.png',
  'GAS': '/cars/alpine.png',
  'COL': '/cars/alpine.png',
  'BOT': '/cars/cadillac.png',
  'PER': '/cars/cadillac.png',
  'BEA': '/cars/haas.png',
  'OCO': '/cars/haas.png',
  'LAW': '/cars/racingbulls.png',
  'LIN': '/cars/racingbulls.png',
  'ALB': '/cars/williams.png',
  'SAI': '/cars/williams.png',
  'HUL': '/cars/audi.png',
  'BOR': '/cars/audi.png',

  // Добавь остальных гонщиков по мере необходимости
};

export const getDriverCar = (driverCode: string): string => {
  return driverCars[driverCode] || '/cars/default.png';
};
