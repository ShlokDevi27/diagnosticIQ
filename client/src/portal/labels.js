export function formatWhen(value) {
  if (!value) {
    return "";
  }
  return new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

export function statusLabel(status) {
  if (!status) {
    return "";
  }
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function ownershipLabel(value) {
  if (!value) {
    return "";
  }
  return value === "Reagent Rental" ? "Reagent Rental" : value;
}

export function statusTone(status) {
  const value = String(status ?? "").toLowerCase();
  if (["confirmed", "approved", "delivered", "completed"].includes(value)) {
    return "ok";
  }
  if (["pending", "processing", "dispatched", "shipped", "in transit"].includes(value)) {
    return "progress";
  }
  if (["cancelled", "canceled", "rejected", "failed"].includes(value)) {
    return "alert";
  }
  return "neutral";
}
