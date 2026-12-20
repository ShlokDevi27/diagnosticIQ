import { CustomerSpecificPrice, PackRate } from "./models.js";
import { isActiveOn } from "./tax.js";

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

  const packRates = await PackRate.find({ tenantId, packId }).sort({ effectiveFrom: -1 });
  const packRate = packRates.find((row) => isActiveOn(row, onDate));
  if (packRate) {
    return { status: "resolved", source: "default_pack", rate: packRate.rate };
  }

  return { status: "missing" };
}
