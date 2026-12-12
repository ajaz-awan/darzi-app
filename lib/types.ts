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

export const MEASURE_FIELDS = ["length", "chest", "waist", "shoulder", "sleeve", "neck", "shalwar", "paincha"] as const;

export type MeasureKey = (typeof MEASURE_FIELDS)[number];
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

/** One payment received for an order (money in). */
export interface Payment {
  at: number; // when the money was received
  amount: number;
}

export interface Order {
  id: string;
  customerId: string;
  count: number;
  measures: Measures;
  voice?: Blob;
  due: string; // YYYY-MM-DD
  total: number;
  paid: number;
  /** history of payments; older orders have none and are read as one payment of `paid` on the day they were made */
  payments?: Payment[];
  status: Status;
  deleted?: boolean;
  voicePath?: string; // set once uploaded to cloud
  createdAt: number;
  updatedAt: number;
}
