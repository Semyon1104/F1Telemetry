// frontend/src/utils/driverAssets.ts

// Маппинг кодов гонщиков на эмблемы команд
export const driverEmblems: { [key: string]: string } = {
  'NOR': '/emblems/mclaren.png',
  'MCLAREN': '/emblems/mclaren.png',
  'PIA': '/emblems/mclaren.png',
  'VER': '/emblems/redbull.png',
  'REDBULL': '/emblems/redbull.png',
  'HAD': '/emblems/redbull.png',
  'HAM': '/emblems/ferrari.png',
  'FERRARI': '/emblems/ferrari.png',
  'LEC': '/emblems/ferrari.png',
  'RUS': '/emblems/mercedes.png',
  'MERCEDES': '/emblems/mercedes.png',
  'ANT': '/emblems/mercedes.png',
  'ALO': '/emblems/astonmartin.png',
  'ASTONMARTIN': '/emblems/astonmartin.png',
  'STR': '/emblems/astonmartin.png',
  'GAS': '/emblems/alpine.png',
  'ALPINE': '/emblems/alpine.png',
  'COL': '/emblems/alpine.png',
  'BOT': '/emblems/cadillac.png',
  'CADILLAC': '/emblems/cadillac.png',
  'PER': '/emblems/cadillac.png',
  'BEA': '/emblems/haas.png',
  'HAAS': '/emblems/haas.png',
  'OCO': '/emblems/haas.png',
  'LAW': '/emblems/racingbulls.png',
  'RACINGBULLS': '/emblems/racingbulls.png',
  'LIN': '/emblems/racingbulls.png',
  'ALB': '/emblems/williams.png',
  'WILLIAMS': '/emblems/williams.png',
  'SAI': '/emblems/williams.png',
  'HUL': '/emblems/audi.png',
  'AUDI': '/emblems/audi.png',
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
  'MCLAREN': '/cars/mclaren.png',
  'PIA': '/cars/mclaren.png',
  'VER': '/cars/redbull.png',
  'REDBULL': '/cars/redbull.png',
  'HAD': '/cars/redbull.png',
  'HAM': '/cars/ferrari.png',
  'FERRARI': '/cars/ferrari.png',
  'LEC': '/cars/ferrari.png',
  'RUS': '/cars/mercedes.png',
  'MERCEDES': '/cars/mercedes.png',
  'ANT': '/cars/mercedes.png',
  'ALO': '/cars/astonmartin.png',
  'ASTONMARTIN': '/cars/astonmartin.png',
  'STR': '/cars/astonmartin.png',
  'GAS': '/cars/alpine.png',
  'ALPINE': '/cars/alpine.png',
  'COL': '/cars/alpine.png',
  'BOT': '/cars/cadillac.png',
  'CADILLAC': '/cars/cadillac.png',
  'PER': '/cars/cadillac.png',
  'BEA': '/cars/haas.png',
  'HAAS': '/cars/haas.png',
  'OCO': '/cars/haas.png',
  'LAW': '/cars/racingbulls.png',
  'RACINGBULLS': '/cars/racingbulls.png',
  'LIN': '/cars/racingbulls.png',
  'ALB': '/cars/williams.png',
  'WILLIAMS': '/cars/williams.png',
  'SAI': '/cars/williams.png',
  'HUL': '/cars/audi.png',
  'AUDI': '/cars/audi.png',
  'BOR': '/cars/audi.png',

  // Добавь остальных гонщиков по мере необходимости
};

export const getDriverCar = (driverCode: string): string => {
  return driverCars[driverCode] || '/cars/default.png';
};

export const driverPhotosChamp: { [key: string]: string } = {
  'NOR': '/photos/lando_c.png',
  'PIA': '/photos/oscar_c.png',
  'VER': '/photos/max_c.png',
  'HAD': '/photos/isaak_c.png',
  'HAM': '/photos/lewis_c.png',
  'LEC': '/photos/charles_c.png',
  'RUS': '/photos/george_c.png',
  'ANT': '/photos/kimi_c.png',
  'ALO': '/photos/fernando_c.png',
  'STR': '/photos/lance_c.png',
  'GAS': '/photos/pierre_c.png',
  'COL': '/photos/franco_c.png',
  'BOT': '/photos/valtteri_c.png',
  'PER': '/photos/sergio_c.png',
  'BEA': '/photos/oliver_c.png',
  'OCO': '/photos/esteban_c.png',
  'LAW': '/photos/liam_c.png',
  'LIN': '/photos/arvid_c.png',
  'ALB': '/photos/alex_c.png',
  'SAI': '/photos/carlos_c.png',
  'HUL': '/photos/nico_c.png',
  'BOR': '/photos/gabriel_c.png',
};

export const getDriverPhotoChamp = (driverCode: string): string => {
  return driverPhotosChamp[driverCode] || '/photos/default.png';
};

export const driverPhotosPersonal: { [key: string]: string } = {
  'NOR': '/images/lando.jpg',
  'PIA': '/images/oscar.jpg',
  'VER': '/images/max.jpg',
  'HAD': '/images/isaak.jpg',
  'HAM': '/images/lewis.jpg',
  'LEC': '/images/charles.jpg',
  'RUS': '/images/george.jpg',
  'ANT': '/images/kimi.jpg',
  'ALO': '/images/fernando.jpg',
  'STR': '/images/lance.jpg',
  'GAS': '/images/pierre.jpg',
  'COL': '/images/franco.jpg',
  'BOT': '/images/valtteri.jpg',
  'PER': '/images/sergio.jpg',
  'BEA': '/images/oliver.jpg',
  'OCO': '/images/esteban.jpg',
  'LAW': '/images/liam.jpg',
  'LIN': '/images/arvid.jpg',
  'ALB': '/images/alex.jpg',
  'SAI': '/images/carlos.jpg',
  'HUL': '/images/nico.jpg',
  'BOR': '/images/gabriel.jpg',
};

export const getDriverPhotoPersonal = (driverCode: string): string => {
  return driverPhotosPersonal[driverCode] || '/images/default.png';
};

export const Flags: { [key: string]: string } = {
  'AUS': '/flags/aus.jpg',
  'CHN': '/flags/chn.jpg',
  'JPN': '/flags/jpn.jpg',
  'USA': '/flags/usa.jpg',
  'CAN': '/flags/can.jpg',
  'MCO': '/flags/mco.jpg',
  'ESP': '/flags/esp.jpg',
  'AUT': '/flags/aut.jpg',
  'GBR': '/flags/gbr.jpg',
  'BEL': '/flags/bel.jpg',
  'HUN': '/flags/hun.jpg',
  'NLD': '/flags/nld.jpg',
  'ITA': '/flags/ita.jpg',
  'ESP': '/flags/esp.jpg',
  'AZE': '/flags/aze.jpg',
  'SGP': '/flags/sgp.jpg',
  'USA': '/flags/usa.jpg',
  'MEX': '/flags/mex.jpg',
  'BRA': '/flags/bra.jpg',
  'USA': '/flags/usa.jpg',
  'QAT': '/flags/qat.jpg',
  'UAE': '/flags/uae.jpg',
  'BHR': '/flags/bhr.jpg',
  'SAU': '/flags/sau.jpg',
};

export const getFlags = (driverCode: string): string => {
  return Flags[driverCode] || '/flags/default.png';
};

