import type { StayOption } from "../shared/types";

/** All prices shown to a user are computed here — never taken from model text. */
export function priceStay(stay: StayOption): {
  subtotal: number;
  cleaningFee: number;
  taxes: number;
  total: number;
} {
  const subtotal = Math.round(stay.nightlyRate * stay.nights);
  const cleaningFee = Math.round(stay.cleaningFee);
  const taxes = Math.round((subtotal + cleaningFee) * stay.taxRate);
  return { subtotal, cleaningFee, taxes, total: subtotal + cleaningFee + taxes };
}

// Daily food and local transport allowance in INR, per traveller.
const DAILY_ALLOWANCE: Record<string, number> = {
  $: 1200,
  $$: 1800,
  $$$: 2600,
  $$$$: 3800,
};

export function dailyAllowance(priceBand: string): number {
  return DAILY_ALLOWANCE[priceBand] ?? 1800;
}
