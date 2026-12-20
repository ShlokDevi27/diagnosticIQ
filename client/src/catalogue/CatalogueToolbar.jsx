export default function CatalogueToolbar({
  search,
  instruments,
  categories,
  instrument,
  category,
  availability,
  sort,
  onSearch,
  onInstrument,
  onCategory,
  onAvailability,
  onSort,
  onClear,
  canClear,
}) {
  return (
    <div className="catalogue-toolbar">
      <label className="catalogue-search">
        Search
        <input
          type="search"
          value={search}
          placeholder="Search by reagent name or code..."
          onChange={(event) => onSearch(event.target.value)}
        />
      </label>
      <label>
        Instrument
        <select value={instrument} onChange={(event) => onInstrument(event.target.value)}>
          <option value="">All instruments</option>
          {instruments.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Category
        <select value={category} onChange={(event) => onCategory(event.target.value)}>
          <option value="">All categories</option>
          {categories.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Availability
        <select value={availability} onChange={(event) => onAvailability(event.target.value)}>
          <option value="">All packs</option>
          <option value="priced">Price available</option>
          <option value="unpriced">Price unavailable</option>
        </select>
      </label>
      <label>
        Sort
        <select value={sort} onChange={(event) => onSort(event.target.value)}>
          <option value="name">Name</option>
          <option value="price-asc">Price, low to high</option>
          <option value="price-desc">Price, high to low</option>
        </select>
      </label>
      <button className="btn secondary" type="button" onClick={onClear} disabled={!canClear}>
        Clear filters
      </button>
    </div>
  );
}
