export interface ProjectionPoint {
  year: number;
  current: number;
  withActions: number;
  netZero: number;
}

const PROJECTION_YEARS = 5;

/**
 * Projects annual emissions (kg CO2). "withActions" applies the simulator's
 * reduction from next year onwards; "netZero" is a straight line to zero for reference.
 */
export function buildProjection(
  currentMonthly: number,
  reducedMonthly: number,
  startYear: number,
): ProjectionPoint[] {
  const annual = currentMonthly * 12;
  return Array.from({ length: PROJECTION_YEARS + 1 }, (_, i) => ({
    year: startYear + i,
    current: Math.round(annual),
    withActions: Math.round(i === 0 ? annual : reducedMonthly * 12),
    netZero: Math.round(annual * (1 - i / PROJECTION_YEARS)),
  }));
}
