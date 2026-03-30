const API_BASE_URL = 'http://localhost:8000';

export interface RaceInfo {
  folder: string;
  name: string;
  number: number;
}

export interface SessionInfo {
  id: string;
  name: string;
}

export interface CurrentInfo {
  year: string;
  race_folder: string;
  session_type: string;
  name: string;
}

export const getYears = async () => {
  const response = await fetch(`${API_BASE_URL}/api/years`);
  return response.json();
};

export const getRaces = async (year: string) => {
  const response = await fetch(`${API_BASE_URL}/api/races/${year}`);
  return response.json();
};

export const getSessions = async (year: string, raceFolder: string) => {
  const response = await fetch(`${API_BASE_URL}/api/sessions/${year}/${raceFolder}`);
  return response.json();
};

export const loadRace = async (year: string, raceFolder: string, sessionType: string) => {
  const response = await fetch(`${API_BASE_URL}/api/load`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ year, race_folder: raceFolder, session_type: sessionType }),
  });
  return response.json();
};

export const getCurrent = async () => {
  const response = await fetch(`${API_BASE_URL}/api/current`);
  return response.json();
};

export const getDrivers = async () => {
  const response = await fetch(`${API_BASE_URL}/api/drivers`);
  const data = await response.json();
  return data.drivers || [];
};

export const getPlotData = async (selectedDrivers: string[]) => {
  const response = await fetch(`${API_BASE_URL}/api/plot-data`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ selected_drivers: selectedDrivers }),
  });
  return response.json();
};

export const reloadData = async () => {
  const response = await fetch(`${API_BASE_URL}/api/reload`, {
    method: 'POST',
  });
  return response.json();
};