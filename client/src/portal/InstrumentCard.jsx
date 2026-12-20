import OwnershipBadge from "./OwnershipBadge.jsx";

export default function InstrumentCard({ machine }) {
  const reagentCount = machine.reagentCount;
  const showReagents = typeof reagentCount === "number";

  return (
    <article className="instrument-card">
      <header className="instrument-card-head">
        <h3>{machine.modelName || "Analyzer"}</h3>
        <OwnershipBadge value={machine.ownershipType} />
      </header>
      <dl className="instrument-card-meta">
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
      {machine.isActive === false ? <p className="instrument-inactive">Inactive</p> : null}
    </article>
  );
}
