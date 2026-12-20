import { formatMoney, formatRate, halfRate, mulQuantity, parseMoney, parseRate, taxFromRate } from "./money.js";

export function calculateLineTax({ quantity, unitRate, gstRate, distributorState, deliveryState }) {
  const fromState = String(distributorState ?? "").trim();
  const toState = String(deliveryState ?? "").trim();
  if (!fromState || !toState) {
    return { error: "missing_state" };
  }
  if (gstRate === null || gstRate === undefined || gstRate === "") {
    return { error: "missing_gst" };
  }

  const unitPaise = parseMoney(unitRate);
  const gstHundredths = parseRate(gstRate);
  const taxable = mulQuantity(unitPaise, quantity);
  const sameState = fromState.toLowerCase() === toState.toLowerCase();
  const half = halfRate(gstHundredths);
  const cgstRate = sameState ? half : 0n;
  const sgstRate = sameState ? half : 0n;
  const igstRate = sameState ? 0n : gstHundredths;
  const cgstAmount = taxFromRate(taxable, cgstRate);
  const sgstAmount = taxFromRate(taxable, sgstRate);
  const igstAmount = taxFromRate(taxable, igstRate);

  return {
    cgstRate: formatRate(cgstRate),
    sgstRate: formatRate(sgstRate),
    igstRate: formatRate(igstRate),
    cgstAmount: formatMoney(cgstAmount),
    sgstAmount: formatMoney(sgstAmount),
    igstAmount: formatMoney(igstAmount),
    taxableValue: formatMoney(taxable),
    lineTotal: formatMoney(taxable + cgstAmount + sgstAmount + igstAmount),
  };
}

export function businessDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function isActiveOn(row, onDate) {
  if (row.effectiveFrom > onDate) {
    return false;
  }
  if (row.effectiveUntil && row.effectiveUntil < onDate) {
    return false;
  }
  return true;
}
