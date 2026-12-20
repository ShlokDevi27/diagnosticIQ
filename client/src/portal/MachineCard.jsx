import { useState } from "react";
import { Link } from "react-router-dom";

import MachineStatusBadge from "./MachineStatusBadge.jsx";
import OwnershipBadge from "./OwnershipBadge.jsx";

export default function MachineCard({ machine }) {
  const [expanded, setExpanded] = useState(false);
  const reagents = machine.reagents ?? [];
  const reagentCount = typeof machine.reagentCount === "number" ? machine.reagentCount : reagents.length;
  const showReagents = typeof machine.reagentCount === "number" || Array.isArray(machine.reagents);
  const canBook = machine.isActive !== false && Boolean(machine.modelName);
  const cataloguePath = `/portal/products?instrument=${encodeURIComponent(machine.modelName || "")}`;

  return (
    <article className={`machine-card${expanded ? " is-open" : ""}`}>
      <header className="machine-card-head">
        <div>
          <h3>{machine.modelName || "Analyzer"}</h3>
          {machine.manufacturerName ? <p className="machine-maker">{machine.manufacturerName}</p> : null}
        </div>
        <div className="machine-card-badges">
          <OwnershipBadge value={machine.ownershipType} />
          <MachineStatusBadge isActive={machine.isActive} />
        </div>
      </header>

      <dl className="machine-card-meta">
        <div>
          <dt>Serial number</dt>
          <dd className="portal-serial">{machine.serialNumber || "Not recorded"}</dd>
        </div>
        {showReagents ? (
          <div>
            <dt>Associated reagents</dt>
            <dd>
              {reagentCount} reagent{reagentCount === 1 ? "" : "s"}
            </dd>
          </div>
        ) : null}
      </dl>

      <div className="machine-card-actions">
        {canBook ? (
          <Link
            className="btn machine-book-btn"
            to={cataloguePath}
            aria-label={`Book reagents for ${machine.modelName}`}
          >
            Book reagents
          </Link>
        ) : (
          <button className="btn machine-book-btn" type="button" disabled>
            Book reagents
          </button>
        )}
        <button
          className="btn secondary machine-details-btn"
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((current) => !current)}
        >
          {expanded ? "Hide details" : "View details"}
        </button>
      </div>

      {expanded ? (
        <div className="machine-details">
          <p>
            Compatible reagents for {machine.modelName || "this analyzer"}
            {machine.serialNumber ? ` · serial ${machine.serialNumber}` : ""}
          </p>
          {reagents.length === 0 ? (
            <p className="portal-empty">No reagent mappings are recorded for this machine model.</p>
          ) : (
            <ul>
              {reagents.map((reagent) => (
                <li key={reagent.id}>
                  <strong>{reagent.productName}</strong>
                  <span>{reagent.code}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </article>
  );
}
