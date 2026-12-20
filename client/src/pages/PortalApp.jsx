import { useEffect, useMemo, useState } from "react";
import { NavLink, Route, Routes, useNavigate, useParams } from "react-router-dom";

import { api } from "../api.js";

export default function PortalApp({ session, onLogout }) {
  async function logout() {
    await api("/auth/logout", { method: "POST" });
    onLogout();
  }

  return (
    <div className="portal-shell">
      <header className="portal-main">
        <div className="topbar">
          <div>
            <h1>DiagnosticIQ</h1>
            <p className="muted">{session.username}</p>
          </div>
          <button className="btn secondary" type="button" onClick={logout}>
            Sign out
          </button>
        </div>
      </header>
      <main className="portal-main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/machines" element={<Machines />} />
          <Route path="/products" element={<Products />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/orders/:id" element={<OrderDetail />} />
          <Route path="/account" element={<Account />} />
        </Routes>
      </main>
      <nav className="bottom-nav">
        <NavLink to="/portal" end>
          Home
        </NavLink>
        <NavLink to="/portal/machines">Machines</NavLink>
        <NavLink to="/portal/products">Products</NavLink>
        <NavLink to="/portal/orders">Orders</NavLink>
        <NavLink to="/portal/account">Account</NavLink>
      </nav>
    </div>
  );
}

function Home() {
  const [data, setData] = useState(null);
  const navigate = useNavigate();
  useEffect(() => {
    api("/portal/home").then(setData);
  }, []);
  if (!data) return <p className="muted">Loading lab…</p>;
  return (
    <>
      <h2>{data.customer.legalName}</h2>
      <p className="muted">Order reagents that match the machines installed at this lab.</p>
      <button className="btn" type="button" onClick={() => navigate("/portal/products")}>
        Browse catalogue
      </button>
      <section className="panel" style={{ marginTop: "1rem" }}>
        <h3>Recent orders</h3>
        {data.orders.length === 0 ? <p className="muted">No submitted orders yet.</p> : null}
        {data.orders.map((order) => (
          <p key={order._id}>
            {order.orderNumber} · {order.status}
          </p>
        ))}
      </section>
    </>
  );
}

function Machines() {
  const [machines, setMachines] = useState([]);
  useEffect(() => {
    api("/portal/machines").then((data) => setMachines(data.machines));
  }, []);
  return (
    <>
      <h2>Installed machines</h2>
      {machines.map((machine) => (
        <article className="panel product" key={machine._id}>
          <strong>{machine.modelName}</strong>
          <span className="muted">
            {machine.serialNumber} · {machine.ownershipType}
          </span>
        </article>
      ))}
    </>
  );
}

function Products() {
  const [items, setItems] = useState([]);
  const [qty, setQty] = useState({});
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    api("/portal/catalogue")
      .then((data) => setItems(data.items))
      .catch((err) => setError(err.message));
  }, []);

  async function add(item) {
    setError("");
    try {
      await api("/portal/cart", {
        method: "POST",
        body: JSON.stringify({
          packId: item.packId,
          quantity: Number(qty[item.packId] ?? item.minimumQuantity),
        }),
      });
      setMessage(`${item.productName} added to cart.`);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <div className="topbar">
        <h2>Catalogue</h2>
        <button className="btn secondary" type="button" onClick={() => navigate("/portal/cart")}>
          Cart
        </button>
      </div>
      {error ? <div className="alert error">{error}</div> : null}
      {message ? <div className="alert ok">{message}</div> : null}
      {items.map((item) => (
        <article className="panel product" key={item.packId}>
          <strong>
            {item.productName} · {item.packLabel}
          </strong>
          <span className="muted">
            {item.productCode} · HSN {item.hsnCode} · GST {item.gstRate}%
          </span>
          <span>{item.unitRate ? `₹${item.unitRate} exclusive of GST` : "Price unavailable"}</span>
          <span className="muted">
            Min {item.minimumQuantity}, multiple {item.orderMultiple}
          </span>
          <div className="row-actions">
            <input
              type="number"
              value={qty[item.packId] ?? item.minimumQuantity}
              onChange={(event) => setQty({ ...qty, [item.packId]: event.target.value })}
            />
            <button className="btn" type="button" disabled={!item.unitRate} onClick={() => add(item)}>
              Add to cart
            </button>
          </div>
        </article>
      ))}
    </>
  );
}

function Cart() {
  const [cart, setCart] = useState(null);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const idempotencyKey = useMemo(() => crypto.randomUUID(), []);

  async function load() {
    setCart(await api("/portal/cart"));
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  async function submit() {
    setError("");
    try {
      const data = await api("/portal/cart/submit", {
        method: "POST",
        body: JSON.stringify({ idempotencyKey }),
      });
      navigate(`/portal/orders/${data.order.id}`);
    } catch (err) {
      setError(err.message);
    }
  }

  if (!cart) return <p className="muted">Loading cart…</p>;

  return (
    <>
      <h2>Cart</h2>
      {error ? <div className="alert error">{error}</div> : null}
      {cart.lines.length === 0 ? <p className="muted">Add packs from the catalogue.</p> : null}
      {cart.lines.map((line) => (
        <article className="panel product" key={line.id}>
          <strong>
            {line.productName} · {line.packLabel}
          </strong>
          <span>
            Qty {line.quantity} · ₹{line.unitRate}
          </span>
          {line.tax ? (
            <span className="muted">
              Taxable ₹{line.tax.taxableValue} · CGST ₹{line.tax.cgstAmount} · SGST ₹{line.tax.sgstAmount} · IGST ₹
              {line.tax.igstAmount} · Line ₹{line.tax.lineTotal}
            </span>
          ) : (
            <span className="alert error">This line cannot be taxed yet.</span>
          )}
        </article>
      ))}
      <p>
        <strong>Total ₹{cart.total}</strong>
      </p>
      <button className="btn" type="button" disabled={cart.lines.length === 0} onClick={submit}>
        Submit order
      </button>
    </>
  );
}

function Orders() {
  const [orders, setOrders] = useState([]);
  const navigate = useNavigate();
  useEffect(() => {
    api("/portal/orders").then((data) => setOrders(data.orders));
  }, []);
  return (
    <>
      <h2>Orders</h2>
      {orders.map((order) => (
        <article className="panel product" key={order._id}>
          <button className="btn secondary" type="button" onClick={() => navigate(`/portal/orders/${order._id}`)}>
            {order.orderNumber} · {order.status}
          </button>
        </article>
      ))}
    </>
  );
}

function OrderDetail() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  useEffect(() => {
    api(`/portal/orders/${id}`).then((data) => setOrder(data.order));
  }, [id]);
  if (!order) return <p className="muted">Loading order…</p>;
  return (
    <>
      <h2>{order.orderNumber}</h2>
      <p className="pill">{order.status}</p>
      {order.lines.map((line) => (
        <article className="panel product" key={line.id}>
          <strong>
            {line.productName} · {line.packLabel}
          </strong>
          <span>
            Snapshot qty {line.quantity}
            {line.effectiveQuantity !== line.quantity ? ` · Effective qty ${line.effectiveQuantity}` : ""}
          </span>
          <span className="muted">
            ₹{line.unitRate} · CGST ₹{line.cgstAmount} · SGST ₹{line.sgstAmount} · IGST ₹{line.igstAmount} · Total ₹
            {line.lineTotal}
          </span>
        </article>
      ))}
    </>
  );
}

function Account() {
  const [data, setData] = useState(null);
  useEffect(() => {
    api("/portal/account").then(setData);
  }, []);
  if (!data) return <p className="muted">Loading account…</p>;
  return (
    <section className="panel">
      <h2>{data.customer.legalName}</h2>
      <p>{data.user.username}</p>
      <p className="muted">{data.user.email}</p>
    </section>
  );
}
