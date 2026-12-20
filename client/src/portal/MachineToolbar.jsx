export default function MachineToolbar({
  search,
  ownership,
  status,
  onSearch,
  onOwnership,
  onStatus,
  onClear,
  canClear,
}) {
  return (
    <div className="machine-toolbar">
      <label className="machine-search">
        <span>Search</span>
        <input
          type="search"
          value={search}
          placeholder="Search by model or serial number"
          onChange={(event) => onSearch(event.target.value)}
        />
      </label>
      <label>
        Ownership
        <select value={ownership} onChange={(event) => onOwnership(event.target.value)}>
          <option value="">All ownership</option>
          <option value="Outright">Outright</option>
          <option value="Reagent Rental">Reagent Rental</option>
        </select>
      </label>
      <label>
        Status
        <select value={status} onChange={(event) => onStatus(event.target.value)}>
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </label>
      <button className="btn secondary" type="button" onClick={onClear} disabled={!canClear}>
        Clear filters
      </button>
    </div>
  );
}
