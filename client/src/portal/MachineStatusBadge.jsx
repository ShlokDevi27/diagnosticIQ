export default function MachineStatusBadge({ isActive }) {
  const active = isActive !== false;
  return <span className={`machine-status${active ? " is-active" : " is-inactive"}`}>{active ? "Active" : "Inactive"}</span>;
}
