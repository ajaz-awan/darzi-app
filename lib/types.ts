export type Status = "sewing" | "ready" | "delivered";

export interface Customer {
  id: string;
  name: string;
  phone: string;
  photo?: Blob;
  photoPath?: string; // set once uploaded to cloud
  createdAt: number;
  updatedAt: number;
}

export const MEASURE_FIELDS = [
  ["length", "لمبائی"],
  ["chest", "چھاتی"],
  ["waist", "کمر"],
  ["shoulder", "کندھا"],
  ["sleeve", "بازو"],
  ["neck", "گلا"],
  ["shalwar", "شلوار"],
  ["paincha", "پائنچہ"],
] as const;

export type MeasureKey = (typeof MEASURE_FIELDS)[number][0];
export type Measures = Record<MeasureKey, number>;

export const DEFAULT_MEASURES: Measures = {
  length: 40,
  chest: 40,
  waist: 36,
  shoulder: 18,
  sleeve: 24,
  neck: 16,
  shalwar: 38,
  paincha: 8,
};

export interface Order {
  id: string;
  customerId: string;
  count: number;
  measures: Measures;
  voice?: Blob;
  due: string; // YYYY-MM-DD
  total: number;
  paid: number;
  status: Status;
  deleted?: boolean;
  voicePath?: string; // set once uploaded to cloud
  createdAt: number;
  updatedAt: number;
}
