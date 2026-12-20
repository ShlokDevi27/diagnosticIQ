import { useEffect, useState } from "react";
import { NavLink, Route, Routes, useNavigate, useParams } from "react-router-dom";

import { api } from "../api.js";

export default function AdminApp({ session, onLogout }) {
  async function logout() {
    await api("/auth/logout", { method: "POST" });
    onLogout();
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          DiagnosticIQ
          <span>Company admin</span>
        </div>
        <nav className="nav">
          <NavLink to="/admin" end>
            Overview
          </NavLink>
          <NavLink to="/admin/customers">Customers</NavLink>
          <NavLink to="/admin/machines">Machines</NavLink>
          <NavLink to="/admin/reagents">Reagents</NavLink>
          <NavLink to="/admin/orders">Orders</NavLink>
          <NavLink to="/admin/outbox">Outbox</NavLink>
          <button className="linkish" type="button" onClick={logout}>
            Sign out
          </button>
        </nav>
        <p>{session.username}</p>
      </aside>
      <main className="main">
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/customers" element={<Customers />} />
          <Route path="/machines" element={<Machines />} />
          <Route path="/reagents" element={<Reagents />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/orders/:id" element={<OrderDetail />} />
          <Route path="/outbox" element={<Outbox />} />
        </Routes>
      </main>
    </div>
  );
}

function Overview() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api("/admin/dashboard")
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);
  if (error) return <div className="alert error">{error}</div>;
  if (!data) return <p className="muted">Loading overview…</p>;
  return (
    <>
      <div className="topbar">
        <div>
          <h1>{data.tenant.legalName}</h1>
          <p className="muted">
            {data.tenant.city}, {data.tenant.state}
          </p>
        </div>
      </div>
      <div className="stats">
        <div className="panel stat">
          <span className="muted">Customers</span>
          <strong>{data.customers}</strong>
        </div>
        <div className="panel stat">
          <span className="muted">Orders</span>
          <strong>{data.orders}</strong>
        </div>
        <div className="panel stat">
          <span className="muted">Reagents</span>
          <strong>{data.reagents}</strong>
        </div>
      </div>
    </>
  );
}

function Customers() {
  const [customers, setCustomers] = useState([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    code: "",
    legalName: "",
    customerType: "Independent lab",
    contactName: "",
    contactEmail: "",
    contactMobile: "",
    addressLine: "",
    city: "",
    state: "",
    pincode: "",
  });

  async function load() {
    const data = await api("/admin/customers");
    setCustomers(data.customers);
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    try {
      await api("/admin/customers", { method: "POST", body: JSON.stringify(form) });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <h1>Customers</h1>
      {error ? <div className="alert error">{error}</div> : null}
      <div className="grid-2">
        <section className="panel">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Lab</th>
                <th>Type</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((customer) => (
                <tr key={customer._id}>
                  <td>{customer.code}</td>
                  <td>{customer.legalName}</td>
                  <td>{customer.customerType}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="panel">
          <h2>Add customer</h2>
          <form onSubmit={onSubmit}>
            {Object.keys(form).map((key) => (
              <label className="field" key={key}>
                {key}
                <input
                  value={form[key]}
                  onChange={(event) => setForm({ ...form, [key]: event.target.value })}
                  required={!["contactEmail", "contactMobile"].includes(key)}
                />
              </label>
            ))}
            <button className="btn" type="submit">
              Save customer
            </button>
          </form>
        </section>
      </div>
    </>
  );
}

function Machines() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    customerId: "",
    machineModelId: "",
    serialNumber: "",
    ownershipType: "Outright",
  });

  async function load() {
    setData(await api("/admin/machines"));
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  async function onSubmit(event) {
    event.preventDefault();
    try {
      await api("/admin/machines", { method: "POST", body: JSON.stringify(form) });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!data) return <p className="muted">Loading machines…</p>;

  return (
    <>
      <h1>Installed machines</h1>
      {error ? <div className="alert error">{error}</div> : null}
      <div className="grid-2">
        <section className="panel">
          <table>
            <thead>
              <tr>
                <th>Serial</th>
                <th>Ownership</th>
              </tr>
            </thead>
            <tbody>
              {data.machines.map((machine) => (
                <tr key={machine._id}>
                  <td>{machine.serialNumber || "—"}</td>
                  <td>{machine.ownershipType}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="panel">
          <h2>Install machine</h2>
          <form onSubmit={onSubmit}>
            <label className="field">
              Customer
              <select
                value={form.customerId}
                onChange={(event) => setForm({ ...form, customerId: event.target.value })}
                required
              >
                <option value="">Select</option>
                {data.customers.map((customer) => (
                  <option key={customer._id} value={customer._id}>
                    {customer.legalName}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Model
              <select
                value={form.machineModelId}
                onChange={(event) => setForm({ ...form, machineModelId: event.target.value })}
                required
              >
                <option value="">Select</option>
                {data.models.map((model) => (
                  <option key={model._id} value={model._id}>
                    {model.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Serial
              <input
                value={form.serialNumber}
                onChange={(event) => setForm({ ...form, serialNumber: event.target.value })}
              />
            </label>
            <label className="field">
              Ownership
              <select
                value={form.ownershipType}
                onChange={(event) => setForm({ ...form, ownershipType: event.target.value })}
              >
                <option>Outright</option>
                <option>Reagent Rental</option>
              </select>
            </label>
            <button className="btn" type="submit">
              Save installation
            </button>
          </form>
        </section>
      </div>
    </>
  );
}

function Reagents() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    code: "",
    productName: "",
    categoryName: "Haematology",
    packLabel: "",
    gstRate: "5.00",
    rate: "",
    minimumQuantity: 1,
    orderMultiple: 1,
    machineModelId: "",
  });
  const [priceForm, setPriceForm] = useState({ customerId: "", packId: "", rate: "" });
  const [customers, setCustomers] = useState([]);

  async function load() {
    const [reagents, customerData] = await Promise.all([api("/admin/reagents"), api("/admin/customers")]);
    setData(reagents);
    setCustomers(customerData.customers);
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  async function onSubmit(event) {
    event.preventDefault();
    try {
      await api("/admin/reagents", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          minimumQuantity: Number(form.minimumQuantity),
          orderMultiple: Number(form.orderMultiple),
        }),
      });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function onPrice(event) {
    event.preventDefault();
    try {
      await api("/admin/prices", { method: "POST", body: JSON.stringify(priceForm) });
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  if (!data) return <p className="muted">Loading reagents…</p>;

  return (
    <>
      <h1>Reagents</h1>
      {error ? <div className="alert error">{error}</div> : null}
      <div className="grid-2">
        <section className="panel">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Product</th>
              </tr>
            </thead>
            <tbody>
              {data.reagents.map((reagent) => (
                <tr key={reagent._id}>
                  <td>{reagent.code}</td>
                  <td>{reagent.productName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="panel">
          <h2>Add reagent pack</h2>
          <form onSubmit={onSubmit}>
            {["code", "productName", "categoryName", "packLabel", "gstRate", "rate"].map((key) => (
              <label className="field" key={key}>
                {key}
                <input
                  value={form[key]}
                  onChange={(event) => setForm({ ...form, [key]: event.target.value })}
                  required
                />
              </label>
            ))}
            <label className="field">
              Compatible model
              <select
                value={form.machineModelId}
                onChange={(event) => setForm({ ...form, machineModelId: event.target.value })}
                required
              >
                <option value="">Select</option>
                {data.models.map((model) => (
                  <option key={model._id} value={model._id}>
                    {model.name}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn" type="submit">
              Save reagent
            </button>
          </form>
          <h2>Customer price</h2>
          <form onSubmit={onPrice}>
            <label className="field">
              Customer
              <select
                value={priceForm.customerId}
                onChange={(event) => setPriceForm({ ...priceForm, customerId: event.target.value })}
                required
              >
                <option value="">Select</option>
                {customers.map((customer) => (
                  <option key={customer._id} value={customer._id}>
                    {customer.legalName}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Pack
              <select
                value={priceForm.packId}
                onChange={(event) => setPriceForm({ ...priceForm, packId: event.target.value })}
                required
              >
                <option value="">Select</option>
                {data.packs.map((pack) => (
                  <option key={pack._id} value={pack._id}>
                    {pack.packLabel}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Rate
              <input
                value={priceForm.rate}
                onChange={(event) => setPriceForm({ ...priceForm, rate: event.target.value })}
                required
              />
            </label>
            <button className="btn" type="submit">
              Save customer price
            </button>
          </form>
        </section>
      </div>
    </>
  );
}

function Orders() {
  const [orders, setOrders] = useState([]);
  const navigate = useNavigate();
  useEffect(() => {
    api("/admin/orders").then((data) => setOrders(data.orders));
  }, []);
  return (
    <>
      <h1>Orders</h1>
      <section className="panel">
        <table>
          <thead>
            <tr>
              <th>Number</th>
              <th>Customer</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order._id} onClick={() => navigate(`/admin/orders/${order._id}`)} style={{ cursor: "pointer" }}>
                <td>{order.orderNumber}</td>
                <td>{order.customerName}</td>
                <td>
                  <span className="pill">{order.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

function OrderDetail() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [reason, setReason] = useState("Quantity corrected after lab confirmation");
  const [qty, setQty] = useState({});

  async function load() {
    const data = await api(`/admin/orders/${id}`);
    setOrder(data.order);
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, [id]);

  async function adjust(lineId) {
    try {
      const data = await api(`/admin/orders/${id}/adjust`, {
        method: "POST",
        body: JSON.stringify({
          lineId,
          newQuantity: Number(qty[lineId]),
          reason,
        }),
      });
      setOrder(data.order);
    } catch (err) {
      setError(err.message);
    }
  }

  if (!order) return <p className="muted">Loading order…</p>;

  return (
    <>
      <h1>{order.orderNumber}</h1>
      <p>
        Status <span className="pill">{order.status}</span>
      </p>
      {error ? <div className="alert error">{error}</div> : null}
      <section className="panel">
        {order.lines.map((line) => (
          <article key={line.id} className="product">
            <strong>
              {line.productName} · {line.packLabel}
            </strong>
            <span className="muted">
              Snapshot qty {line.quantity} · Effective qty {line.effectiveQuantity} · Rate ₹{line.unitRate}
            </span>
            <span>
              Taxable ₹{line.taxableValue} · CGST ₹{line.cgstAmount} · SGST ₹{line.sgstAmount} · IGST ₹
              {line.igstAmount} · Total ₹{line.lineTotal}
            </span>
            {line.effectiveTax ? (
              <span className="muted">
                Effective total ₹{line.effectiveTax.lineTotal} after adjustment
              </span>
            ) : null}
            <div className="row-actions">
              <input
                type="number"
                value={qty[line.id] ?? line.effectiveQuantity}
                onChange={(event) => setQty({ ...qty, [line.id]: event.target.value })}
              />
              <button className="btn secondary" type="button" onClick={() => adjust(line.id)}>
                Adjust quantity
              </button>
            </div>
          </article>
        ))}
        <label className="field">
          Adjustment reason
          <input value={reason} onChange={(event) => setReason(event.target.value)} />
        </label>
      </section>
    </>
  );
}

function Outbox() {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    api("/admin/outbox").then((data) => setRows(data.rows));
  }, []);
  return (
    <>
      <h1>Notification outbox</h1>
      <section className="panel">
        {rows.length === 0 ? <p className="muted">Submitted orders will appear here for email follow-up.</p> : null}
        <table>
          <thead>
            <tr>
              <th>Order</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row._id}>
                <td>{row.orderId}</td>
                <td>{row.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
