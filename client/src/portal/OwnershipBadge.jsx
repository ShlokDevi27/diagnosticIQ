import { ownershipLabel } from "./labels.js";

export default function OwnershipBadge({ value }) {
  const label = ownershipLabel(value);
  if (!label) {
    return null;
  }
  const rental = value === "Reagent Rental";
  return <span className={`own-badge${rental ? " is-rental" : " is-outright"}`}>{label}</span>;
}
