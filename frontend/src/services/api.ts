const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;
export const API_BASE_URL = (configuredBaseUrl ?? 'http://localhost:8000').replace(/\/$/, '');

import type { DataRow } from '../types/data';

export type { DataRow } from '../types/data';
export type PlotData = { laps: number[] } & Record<string, number[] | (number | null)[]>;

export interface RaceInfo {
  folder: string;
  name: string;
  number: number;
}

export interface SessionInfo {
  id: string;
  name: string;
}

export type RaceControlType = 'SC' | 'VSC';

export interface RaceControlInterval {
  type: RaceControlType;
  start_lap: number;
  end_lap: number;
}

export interface PitStop {
  lap: number;
  driver_no: string;
  driver_code: string;
  driver_name: string;
}

export interface DriverInfo {
  name: string;
  code?: string;
  best_lap?: number | null;
  best_time?: number | null;
}

export interface CurrentInfo {
  year: string;
  race_folder: string;
  session_type: string;
  name: string;
  qualifying_data?: DataRow[] | null;
}

export interface ApiStatusResponse {
  status: 'success' | 'error' | 'warning';
  message?: string;
}

export interface LoadRaceResponse extends ApiStatusResponse {
  current: CurrentInfo;
}

export interface DataResponse extends ApiStatusResponse {
  data: DataRow[];
}

export interface RaceControlResponse extends ApiStatusResponse {
  intervals: RaceControlInterval[];
}

export interface PitStopsResponse extends ApiStatusResponse {
  pit_stops: PitStop[];
}

export interface ParseFastResultResponse extends ApiStatusResponse {
  data?: DataRow[];
}

export interface UpdateSessionResponse extends ApiStatusResponse {
  csv_files: string[];
  results: unknown[];
}

export interface DownloadSessionResponse extends ApiStatusResponse {
  session_folder?: string;
  event_url?: string;
  files?: string[];
  skipped_files?: string[];
  failed?: { file: string; error: string }[];
  downloaded?: number;
  skipped?: number;
}

class ApiRequestError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
  }
}

const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(`${API_BASE_URL}${path}`, init);
  const payload = (await response.json()) as T & { detail?: string; message?: string };

  if (!response.ok) {
    throw new ApiRequestError(payload.detail ?? payload.message ?? `HTTP ${response.status}`, response.status);
  }

  return payload;
};

const query = (params: Record<string, string | undefined>) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value) search.set(key, value);
  });
  const suffix = search.toString();
  return suffix ? `?${suffix}` : '';
};

export const getYears = () => request<{ years: string[] }>('/api/years');

export const getRaces = (year: string) =>
  request<{ races: RaceInfo[]; year: string }>(`/api/races/${encodeURIComponent(year)}`);

export const getSessions = (year: string, raceFolder: string) =>
  request<{ sessions: SessionInfo[] }>(
    `/api/sessions/${encodeURIComponent(year)}/${encodeURIComponent(raceFolder)}`,
  );

export const loadRace = (year: string, raceFolder: string, sessionType: string) =>
  request<LoadRaceResponse>('/api/load', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ year, race_folder: raceFolder, session_type: sessionType }),
  });

export const getCurrent = () => request<{ current: CurrentInfo | null }>('/api/current');

export const getDrivers = async (): Promise<DriverInfo[]> => {
  const data = await request<{ drivers: DriverInfo[] }>('/api/drivers');
  return data.drivers ?? [];
};

export const getPlotData = (selectedDrivers: string[]) =>
  request<{ laps: number[] } & Record<string, number[] | (number | null)[]>>('/api/plot-data', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ selected_drivers: selectedDrivers }),
  });

export const reloadData = () => request<ApiStatusResponse>('/api/reload', { method: 'POST' });

export const parseSelectedSession = (year: string, raceFolder: string, sessionType: string) =>
  request<UpdateSessionResponse>('/api/update-selected', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ year, race_folder: raceFolder, session_type: sessionType }),
  });

export const downloadSelectedSession = (year: string, raceFolder: string, sessionType: string) =>
  request<DownloadSessionResponse>('/api/download-selected', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ year, race_folder: raceFolder, session_type: sessionType }),
  });

export const getFastResult = (year: string, raceFolder: string, session: string) =>
  request<DataResponse>(
    `/api/fast-result/${encodeURIComponent(raceFolder)}${query({ year, session })}`,
  );

export const parseFastResult = (year: string, raceFolder: string, sessionType: string) =>
  request<ParseFastResultResponse>('/api/parse-fast-result', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ year, race_folder: raceFolder, session_type: sessionType }),
  });

export const getDriversChampionship = (raceFolder: string, year: string, session: string) =>
  request<DataResponse>(
    `/api/drivers-championship/${encodeURIComponent(raceFolder)}${query({ year, session })}`,
  );

export const getRaceControl = (raceFolder: string, year: string, session: string) =>
  request<RaceControlResponse>(
    `/api/race-control/${encodeURIComponent(raceFolder)}${query({ year, session })}`,
  );

export const saveRaceControl = (
  raceFolder: string,
  year: string,
  session: string,
  intervals: RaceControlInterval[],
) =>
  request<RaceControlResponse>(`/api/race-control/${encodeURIComponent(raceFolder)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ year, session_type: session, intervals }),
  });

export const getPitStops = (raceFolder: string, year: string, session: string) =>
  request<PitStopsResponse>(
    `/api/pit-stops/${encodeURIComponent(raceFolder)}${query({ year, session })}`,
  );

export const getConstructorsChampionship = (raceFolder: string, year: string, session: string) =>
  request<DataResponse>(
    `/api/constructors-championship/${encodeURIComponent(raceFolder)}${query({ year, session })}`,
  );
