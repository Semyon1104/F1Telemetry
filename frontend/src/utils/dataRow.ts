import type { DataRow, DataValue } from '../types/data';

export const readText = (row: DataRow, key: string): string => {
  const value: DataValue | undefined = row[key];
  return value === null || value === undefined ? '' : String(value);
};

export const readNumber = (row: DataRow, key: string, fallback = 0): number => {
  const value = Number.parseFloat(readText(row, key).replace(',', '.'));
  return Number.isFinite(value) ? value : fallback;
};

export const readInteger = (row: DataRow, key: string, fallback = 0): number => {
  const value = Number.parseInt(readText(row, key), 10);
  return Number.isFinite(value) ? value : fallback;
};