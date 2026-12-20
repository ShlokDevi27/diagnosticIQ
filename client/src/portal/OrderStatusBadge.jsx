import { statusLabel, statusTone } from "./labels.js";

export default function OrderStatusBadge({ status }) {
  const label = statusLabel(status);
  if (!label) {
    return null;
  }
  const stage = String(status).toLowerCase().replace(/\s+/g, "-");
  return <span className={`order-status is-${statusTone(status)} is-${stage}`}>{label}</span>;
}
