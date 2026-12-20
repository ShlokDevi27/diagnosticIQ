const MONEY_SCALE = 100n;
const RATE_SCALE = 100n;

export function parseMoney(value) {
  const raw = String(value ?? "").trim();
  if (!/^-?\d+(\.\d{1,2})?$/.test(raw)) {
    throw new Error("invalid_money");
  }
  const negative = raw.startsWith("-");
  const [whole, fraction = ""] = raw.replace("-", "").split(".");
  const paise = BigInt(whole) * MONEY_SCALE + BigInt(fraction.padEnd(2, "0"));
  return negative ? -paise : paise;
}

export function parseRate(value) {
  const raw = String(value ?? "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
    throw new Error("invalid_rate");
  }
  const [whole, fraction = ""] = raw.split(".");
  return BigInt(whole) * RATE_SCALE + BigInt(fraction.padEnd(2, "0"));
}

export function formatMoney(paise) {
  const negative = paise < 0n;
  const absolute = negative ? -paise : paise;
  const whole = absolute / MONEY_SCALE;
  const fraction = String(absolute % MONEY_SCALE).padStart(2, "0");
  return `${negative ? "-" : ""}${whole}.${fraction}`;
}

export function formatRate(hundredths) {
  const whole = hundredths / RATE_SCALE;
  const fraction = String(hundredths % RATE_SCALE).padStart(2, "0");
  return `${whole}.${fraction}`;
}

export function mulQuantity(unitPaise, quantity) {
  return unitPaise * BigInt(quantity);
}

export function taxFromRate(taxablePaise, rateHundredths) {
  const numerator = taxablePaise * rateHundredths;
  const denominator = 10000n;
  const half = denominator / 2n;
  return (numerator + half) / denominator;
}

export function halfRate(rateHundredths) {
  return (rateHundredths + 1n) / 2n;
}
