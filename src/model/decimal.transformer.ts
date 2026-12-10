import { ValueTransformer } from 'typeorm';

// MySQL returns DECIMAL columns as strings ("12.50"). Read them back as numbers.
export const decimal: ValueTransformer = {
  to: (value?: number | null) => value,
  from: (value?: string | null) => (value == null ? value : Number(value)),
};
