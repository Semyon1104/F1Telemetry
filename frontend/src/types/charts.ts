export type ChartPoint = { lap: number } & Record<string, number | null>;
export type TableRow = { lap: number } & Record<string, string | number>;
export type AxisDomain = [number, number] | ['auto', 'auto'];
export type ChartCoordinate = number | string;

export interface ChartLabelProps {
  x?: ChartCoordinate;
  y?: ChartCoordinate;
  width?: ChartCoordinate;
  height?: ChartCoordinate;
  value?: string | number | boolean | null;
  driverCount?: number;
}

export interface ChartTooltipEntry {
  color?: string;
  dataKey?: string | number;
  name?: string | number;
  value?: number | string | null;
}

export interface ChartTooltipProps {
  active?: boolean;
  payload?: ChartTooltipEntry[];
  label?: string | number;
}