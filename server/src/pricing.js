import { CustomerSpecificPrice, PackRate } from "./models.js";
import { isActiveOn } from "./tax.js";

export function previousDate(onDate) {
  const [year, month, day] = onDate.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  utc.setUTCDate(utc.getUTCDate() - 1);
  return utc.toISOString().slice(0, 10);
}

export async function currentPackRate(tenantId, packId, onDate) {
  const packRates = await PackRate.find({ tenantId, packId }).sort({ effectiveFrom: -1 });
  return packRates.find((row) => isActiveOn(row, onDate)) ?? null;
}

export async function replacePackRate(tenantId, packId, rate, onDate) {
  const rates = await PackRate.find({ tenantId, packId }).sort({ effectiveFrom: -1 });
  const todayRate = rates.find((row) => row.effectiveFrom === onDate);
  if (todayRate) {
    todayRate.rate = rate;
    todayRate.effectiveUntil = null;
    await todayRate.save();
    return todayRate;
  }

  const yesterday = previousDate(onDate);
  for (const row of rates) {
    if (isActiveOn(row, onDate)) {
      row.effectiveUntil = yesterday;
      await row.save();
    }
  }

  return PackRate.create({
    tenantId,
    packId,
    rate,
    effectiveFrom: onDate,
  });
}

export async function replaceCustomerPrice(tenantId, customerId, packId, rate, onDate) {
  const rates = await CustomerSpecificPrice.find({ tenantId, customerId, packId }).sort({ effectiveFrom: -1 });
  const todayRate = rates.find((row) => row.effectiveFrom === onDate);
  if (todayRate) {
    todayRate.rate = rate;
    todayRate.effectiveUntil = null;
    await todayRate.save();
    return todayRate;
  }

  const yesterday = previousDate(onDate);
  for (const row of rates) {
    if (isActiveOn(row, onDate)) {
      row.effectiveUntil = yesterday;
      await row.save();
    }
  }

  return CustomerSpecificPrice.create({
    tenantId,
    customerId,
    packId,
    rate,
    effectiveFrom: onDate,
  });
}

export async function resolvePrice(tenantId, customerId, packId, onDate) {
  const customerRates = await CustomerSpecificPrice.find({
    tenantId,
    customerId,
    packId,
  }).sort({ effectiveFrom: -1 });
  const customerRate = customerRates.find((row) => isActiveOn(row, onDate));
  if (customerRate) {
    return { status: "resolved", source: "customer_specific", rate: customerRate.rate };
  }

  const packRate = await currentPackRate(tenantId, packId, onDate);
  if (packRate) {
    return { status: "resolved", source: "default_pack", rate: packRate.rate };
  }

  return { status: "missing" };
}
