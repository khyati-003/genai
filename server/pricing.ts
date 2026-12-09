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

const DAILY_ALLOWANCE: Record<string, number> = {
  $: 45,
  $$: 65,
  $$$: 95,
  $$$$: 140,
};

export function dailyAllowance(priceBand: string): number {
  return DAILY_ALLOWANCE[priceBand] ?? 70;
}
