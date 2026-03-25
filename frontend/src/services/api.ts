import axios from 'axios';

const API_BASE_URL = 'http://localhost:8000/api';

export interface Driver {
  name: string;
  best_lap: number;
  best_time: number;
}

export interface RaceData {
  laps: number[];
  drivers: string[];
  lap_times: Record<string, (number | null)[]>;
}

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const getDrivers = async (): Promise<Driver[]> => {
  const response = await api.get('/drivers');
  return response.data.drivers;
};

export const getRaceData = async (): Promise<RaceData> => {
  const response = await api.get('/race-data');
  return response.data;
};

export const getPlotData = async (selectedDrivers: string[]): Promise<any> => {
  const response = await api.post('/plot-data', { selected_drivers: selectedDrivers });
  return response.data;
};

export const reloadData = async (): Promise<{ message: string; status: string }> => {
  const response = await api.post('/reload');
  return response.data;
};