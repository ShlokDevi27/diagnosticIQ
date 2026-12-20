import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { api } from "../api.js";
import InstrumentCard from "./InstrumentCard.jsx";
import RecentOrders from "./RecentOrders.jsx";

const QUICK_ACTIONS = [
  { to: "/portal/machines", label: "Machines", icon: MachinesIcon },
  { to: "/portal/products", label: "Catalogue", icon: CatalogueIcon },
  { to: "/portal/orders", label: "Orders", icon: OrdersIcon },
];

function greetingForNow() {
  const hour = new Date().getHours();
  if (hour < 12) {
    return "Good morning";
  }
  if (hour < 17) {
    return "Good afternoon";
  }
  return "Good evening";
}

function MachinesIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="4" y="3.5" width="16" height="13" rx="1.6" />
      <path d="M8 20h8M12 16.5V20" />
      <path d="M8 8.5h3.5M8 11.5h8" />
    </svg>
  );
}

function CatalogueIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="4" y="4" width="7" height="7" rx="1.2" />
      <rect x="13" y="4" width="7" height="7" rx="1.2" />
      <rect x="4" y="13" width="7" height="7" rx="1.2" />
      <rect x="13" y="13" width="7" height="7" rx="1.2" />
    </svg>
  );
}

function OrdersIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 4.5h8.5A1.5 1.5 0 0 1 18 6v13.5H8A1.5 1.5 0 0 1 6.5 18V6A1.5 1.5 0 0 1 8 4.5Z" />
      <path d="M9.5 3.5h5v2.4h-5z" />
      <path d="M9.5 11h5M9.5 14.5h3.5" />
    </svg>
  );
}

export default function HomePage() {
  const [data, setData] = useState(null);
  const [machines, setMachines] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api("/portal/home"), api("/portal/machines")])
      .then(([home, machineData]) => {
        setData(home);
        setMachines(machineData.machines);
      })
      .catch((err) => setError(err.message));
  }, []);

  if (error) {
    return <div className="alert error">{error}</div>;
  }
  if (!data) {
    return <p className="portal-status">Loading this lab…</p>;
  }

  const labName = data.customer?.legalName || "your laboratory";

  return (
    <div className="home-page">
      <header className="home-hero">
        <div>
          <h2>My Instruments</h2>
          <p>Manage diagnostic instruments installed at your laboratory.</p>
        </div>
        <p className="home-greeting">
          {greetingForNow()}, {labName}
        </p>
      </header>

      <section className="home-section">
        <div className="home-section-head">
          <h3>Instrument overview</h3>
        </div>
        {machines.length === 0 ? (
          <p className="portal-empty">
            No machines are recorded for this lab yet. Catalogue packs appear after a machine is installed.
          </p>
        ) : (
          <div className="instrument-grid">
            {machines.map((machine) => (
              <InstrumentCard key={machine._id} machine={machine} />
            ))}
          </div>
        )}
      </section>

      <section className="home-panel">
        <div className="home-panel-head">
          <h3>Quick actions</h3>
        </div>
        <nav className="quick-actions" aria-label="Quick actions">
          {QUICK_ACTIONS.map((action) => {
            const Icon = action.icon;
            return (
              <Link key={action.to} className="quick-action" to={action.to}>
                <Icon />
                <span>{action.label}</span>
              </Link>
            );
          })}
        </nav>
      </section>

      <RecentOrders orders={data.orders} />
    </div>
  );
}
