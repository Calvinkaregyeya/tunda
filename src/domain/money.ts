// Amounts and quantities are stored with two decimal places.
export const round2 = (value: number): number =>
  Math.round((value + Number.EPSILON) * 100) / 100;
