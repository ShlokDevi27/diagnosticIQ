import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { api } from "../api.js";
import CatalogueToolbar from "./CatalogueToolbar.jsx";
import ReagentCard from "./ReagentCard.jsx";
import { quantityError } from "./quantity.js";

const DEFAULT_SORT = "name";

function comparePrice(left, right, direction) {
  const leftPrice = left.unitRate == null ? null : Number(left.unitRate);
  const rightPrice = right.unitRate == null ? null : Number(right.unitRate);
  if (leftPrice == null && rightPrice == null) {
    return left.productName.localeCompare(right.productName);
  }
  if (leftPrice == null) {
    return 1;
  }
  if (rightPrice == null) {
    return -1;
  }
  return direction === "price-desc" ? rightPrice - leftPrice : leftPrice - rightPrice;
}

export default function CataloguePage({ onCartChange }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedInstrument = searchParams.get("instrument") || "";
  const [items, setItems] = useState(null);
  const [machines, setMachines] = useState([]);
  const [cartLines, setCartLines] = useState([]);
  const [qty, setQty] = useState({});
  const [search, setSearch] = useState("");
  const [instrument, setInstrument] = useState(requestedInstrument);
  const [category, setCategory] = useState("");
  const [availability, setAvailability] = useState("");
  const [sort, setSort] = useState(DEFAULT_SORT);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pendingPackId, setPendingPackId] = useState("");
  const [addedPackId, setAddedPackId] = useState("");

  useEffect(() => {
    setInstrument(requestedInstrument);
  }, [requestedInstrument]);

  useEffect(() => {
    Promise.all([api("/portal/catalogue"), api("/portal/machines"), api("/portal/cart")])
      .then(([catalogue, machineData, cart]) => {
        setItems(catalogue.items);
        setMachines(machineData.machines.filter((machine) => machine.isActive !== false));
        setCartLines(cart.lines);
      })
      .catch((err) => setError(err.message));
  }, []);

  const instruments = useMemo(() => {
    const names = machines.map((machine) => machine.modelName).filter(Boolean);
    if (instrument && !names.includes(instrument)) {
      names.push(instrument);
    }
    return [...new Set(names)].sort((left, right) => left.localeCompare(right));
  }, [machines, instrument]);

  const categories = useMemo(() => {
    if (!items) {
      return [];
    }
    return [...new Set(items.map((item) => item.categoryName).filter(Boolean))].sort((left, right) =>
      left.localeCompare(right),
    );
  }, [items]);

  const cartByPack = useMemo(() => {
    return Object.fromEntries(cartLines.map((line) => [line.packId, line.quantity]));
  }, [cartLines]);

  const visibleItems = useMemo(() => {
    if (!items) {
      return [];
    }
    const query = search.trim().toLowerCase();
    const filtered = items.filter((item) => {
      const matchesSearch =
        !query ||
        item.productName.toLowerCase().includes(query) ||
        item.productCode.toLowerCase().includes(query);
      const matchesInstrument = !instrument || item.compatibleInstruments?.includes(instrument);
      const matchesCategory = !category || item.categoryName === category;
      const matchesAvailability =
        !availability ||
        (availability === "priced" && item.unitRate) ||
        (availability === "unpriced" && !item.unitRate);
      return matchesSearch && matchesInstrument && matchesCategory && matchesAvailability;
    });
    return filtered.sort((left, right) => {
      if (sort === "price-asc" || sort === "price-desc") {
        return comparePrice(left, right, sort);
      }
      return left.productName.localeCompare(right.productName);
    });
  }, [items, search, instrument, category, availability, sort]);

  const canClear = Boolean(search || instrument || category || availability || sort !== DEFAULT_SORT);

  function clearFilters() {
    setSearch("");
    setInstrument("");
    setCategory("");
    setAvailability("");
    setSort(DEFAULT_SORT);
    if (searchParams.has("instrument")) {
      const next = new URLSearchParams(searchParams);
      next.delete("instrument");
      setSearchParams(next, { replace: true });
    }
  }

  function selectedQuantity(item) {
    if (qty[item.packId] != null) {
      return qty[item.packId];
    }
    if (cartByPack[item.packId] != null) {
      return String(cartByPack[item.packId]);
    }
    return String(item.minimumQuantity);
  }

  async function add(item) {
    const quantity = selectedQuantity(item);
    const invalid = quantityError(quantity, item.minimumQuantity, item.orderMultiple);
    const alreadyInCart = cartByPack[item.packId] != null;
    setError("");
    setMessage("");
    if (invalid) {
      setError(invalid);
      return;
    }
    setPendingPackId(item.packId);
    try {
      const cart = await api("/portal/cart", {
        method: "POST",
        body: JSON.stringify({
          packId: item.packId,
          quantity: Number(quantity),
        }),
      });
      setCartLines(cart.lines);
      await onCartChange();
      setMessage(
        alreadyInCart
          ? `${item.productName} quantity updated in cart.`
          : `${item.productName} added to cart.`,
      );
      setAddedPackId(item.packId);
      window.setTimeout(() => {
        setAddedPackId((current) => (current === item.packId ? "" : current));
      }, 1600);
    } catch (err) {
      setError(err.message);
    } finally {
      setPendingPackId("");
    }
  }

  return (
    <div className="catalogue-page">
      <header className="catalogue-header">
        <h2>Reagent Catalogue</h2>
        <p>Browse and order reagents compatible with your installed instruments.</p>
      </header>

      <CatalogueToolbar
        search={search}
        instruments={instruments}
        categories={categories}
        instrument={instrument}
        category={category}
        availability={availability}
        sort={sort}
        onSearch={setSearch}
        onInstrument={setInstrument}
        onCategory={setCategory}
        onAvailability={setAvailability}
        onSort={setSort}
        onClear={clearFilters}
        canClear={canClear}
      />

      {error ? <div className="alert error">{error}</div> : null}
      {message ? <div className="alert ok">{message}</div> : null}
      {!items && !error ? <p className="portal-status">Loading catalogue…</p> : null}
      {items && items.length === 0 ? (
        <p className="portal-empty">
          No compatible packs are listed for the machines at this lab. Ask the distributor to check machine compatibility.
        </p>
      ) : null}
      {items && items.length > 0 && visibleItems.length === 0 ? (
        <p className="portal-empty">No reagents match these filters. Clear filters to see the full catalogue.</p>
      ) : null}
      {visibleItems.length > 0 ? (
        <>
          <p className="catalogue-count">
            {visibleItems.length === 1 ? "1 pack" : `${visibleItems.length} packs`}
          </p>
          <div className="reagent-list">
            {visibleItems.map((item) => (
              <ReagentCard
                key={item.packId}
                item={item}
                quantity={selectedQuantity(item)}
                cartQuantity={cartByPack[item.packId]}
                pending={pendingPackId === item.packId}
                added={addedPackId === item.packId}
                onQuantityChange={(value) => setQty({ ...qty, [item.packId]: value })}
                onAdd={() => add(item)}
              />
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
