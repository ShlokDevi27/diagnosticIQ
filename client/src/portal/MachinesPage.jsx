import { useEffect, useMemo, useState } from "react";

import { api } from "../api.js";
import MachineCard from "./MachineCard.jsx";
import MachineToolbar from "./MachineToolbar.jsx";

export default function MachinesPage() {
  const [machines, setMachines] = useState(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [ownership, setOwnership] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    api("/portal/machines")
      .then((data) => setMachines(data.machines))
      .catch((err) => setError(err.message));
  }, []);

  const visibleMachines = useMemo(() => {
    if (!machines) {
      return [];
    }
    const query = search.trim().toLowerCase();
    return machines.filter((machine) => {
      const matchesSearch =
        !query ||
        (machine.modelName || "").toLowerCase().includes(query) ||
        (machine.serialNumber || "").toLowerCase().includes(query);
      const matchesOwnership = !ownership || machine.ownershipType === ownership;
      const isActive = machine.isActive !== false;
      const matchesStatus = !status || (status === "active" ? isActive : !isActive);
      return matchesSearch && matchesOwnership && matchesStatus;
    });
  }, [machines, search, ownership, status]);

  if (error) {
    return <div className="alert error">{error}</div>;
  }
  if (!machines) {
    return <p className="portal-status">Loading machines…</p>;
  }

  const activeCount = machines.filter((machine) => machine.isActive !== false).length;
  const canClear = Boolean(search || ownership || status);

  function clearFilters() {
    setSearch("");
    setOwnership("");
    setStatus("");
  }

  return (
    <div className="machines-page">
      <header className="machines-hero">
        <div>
          <h2>Installed Machines</h2>
          <p>These analyzers decide which reagent packs this lab can order.</p>
        </div>
        <p className="machines-metric" aria-label={`${activeCount} active machine${activeCount === 1 ? "" : "s"}`}>
          <strong>{activeCount}</strong>
          <span>Active machine{activeCount === 1 ? "" : "s"}</span>
        </p>
      </header>

      {machines.length === 0 ? (
        <p className="portal-empty">No machines are recorded for this lab yet.</p>
      ) : (
        <>
          <MachineToolbar
            search={search}
            ownership={ownership}
            status={status}
            onSearch={setSearch}
            onOwnership={setOwnership}
            onStatus={setStatus}
            onClear={clearFilters}
            canClear={canClear}
          />
          <p className="machines-count">
            {visibleMachines.length} machine{visibleMachines.length === 1 ? "" : "s"}
          </p>
          {visibleMachines.length === 0 ? (
            <p className="portal-empty">No machines match these filters. Clear filters to see the full list.</p>
          ) : (
            <div className="machine-grid">
              {visibleMachines.map((machine) => (
                <MachineCard key={machine._id} machine={machine} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
