import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { api } from "../api.js";
import { rupees } from "../catalogue/format.js";
import OrderStatusBadge from "../portal/OrderStatusBadge.jsx";
import { formatWhen, statusLabel } from "../portal/labels.js";
import OrdersEmpty from "./OrdersEmpty.jsx";

const SUMMARY_STAGES = [
  { key: "total", label: "Total Orders" },
  { key: "confirmed", label: "Confirmed" },
  { key: "pending", label: "Pending" },
  { key: "processing", label: "Processing" },
  { key: "dispatched", label: "Dispatched" },
  { key: "delivered", label: "Delivered" },
];

function localDate(value) {
  if (!value) {
    return "";
  }
  return new Date(value).toLocaleDateString("en-CA");
}

function countStatus(orders, status) {
  return orders.filter((order) => String(order.status).toLowerCase() === status).length;
}

export default function OrdersPage() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sort, setSort] = useState("newest");

  useEffect(() => {
    api("/portal/orders")
      .then((data) => setOrders(data.orders))
      .catch((err) => setError(err.message));
  }, []);

  const statuses = useMemo(() => {
    if (!orders) {
      return [];
    }
    return [...new Set(orders.map((order) => order.status).filter(Boolean))].sort((left, right) =>
      left.localeCompare(right),
    );
  }, [orders]);

  const visible = useMemo(() => {
    if (!orders) {
      return [];
    }
    const query = search.trim().toLowerCase();
    const filtered = orders.filter((order) => {
      const matchesSearch = !query || String(order.orderNumber ?? "").toLowerCase().includes(query);
      const matchesStatus = !status || order.status === status;
      const day = localDate(order.createdAt);
      const matchesFrom = !fromDate || day >= fromDate;
      const matchesTo = !toDate || day <= toDate;
      return matchesSearch && matchesStatus && matchesFrom && matchesTo;
    });
    return filtered.sort((left, right) => {
      if (sort === "oldest") {
        return new Date(left.createdAt) - new Date(right.createdAt);
      }
      if (sort === "value-desc") {
        return Number(right.total) - Number(left.total);
      }
      if (sort === "value-asc") {
        return Number(left.total) - Number(right.total);
      }
      return new Date(right.createdAt) - new Date(left.createdAt);
    });
  }, [orders, search, status, fromDate, toDate, sort]);

  if (error) {
    return <div className="alert error">{error}</div>;
  }
  if (!orders) {
    return <p className="portal-status">Loading orders…</p>;
  }

  const filtersActive = Boolean(search || status || fromDate || toDate);

  return (
    <div className="orders-page">
      <header className="orders-header">
        <h2>My Orders</h2>
        <p>Track submitted reagent orders, GST totals and the latest distributor status.</p>
      </header>

      {orders.length > 0 ? (
        <section className="orders-summary" aria-label="Order summary">
          {SUMMARY_STAGES.map((stage) => (
            <article key={stage.key} className="orders-summary-card">
              <p>{stage.label}</p>
              <strong>{stage.key === "total" ? orders.length : countStatus(orders, stage.key)}</strong>
            </article>
          ))}
        </section>
      ) : null}

      {orders.length > 0 ? (
        <div className="orders-toolbar">
          <label className="orders-search">
            Search
            <input
              type="search"
              value={search}
              placeholder="Search by order number"
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <label>
            Status
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">All statuses</option>
              {statuses.map((value) => (
                <option key={value} value={value}>
                  {statusLabel(value)}
                </option>
              ))}
            </select>
          </label>
          <label>
            From
            <input type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} />
          </label>
          <label>
            To
            <input type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} />
          </label>
          <label>
            Sort
            <select value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="value-desc">Order value, high to low</option>
              <option value="value-asc">Order value, low to high</option>
            </select>
          </label>
          <button
            className="btn secondary"
            type="button"
            disabled={!filtersActive}
            onClick={() => {
              setSearch("");
              setStatus("");
              setFromDate("");
              setToDate("");
            }}
          >
            Clear filters
          </button>
        </div>
      ) : null}

      {orders.length === 0 ? (
        <OrdersEmpty filtered={false} />
      ) : visible.length === 0 ? (
        <OrdersEmpty filtered />
      ) : (
        <div className="orders-list-wrap">
          <div className="orders-list-head" aria-hidden="true">
            <span>Order</span>
            <span>Date</span>
            <span>Items</span>
            <span>Total</span>
            <span>Status</span>
          </div>
          <ul className="orders-list">
          {visible.map((order) => (
            <li key={order.id}>
              <Link className="order-row" to={`/portal/orders/${order.id}`}>
                <span className="order-row-number">{order.orderNumber}</span>
                <span className="order-row-date">{formatWhen(order.createdAt)}</span>
                <span className="order-row-count">
                  {order.itemCount} {order.itemCount === 1 ? "item" : "items"}
                </span>
                <span className="order-row-total">{rupees(order.total)}</span>
                <OrderStatusBadge status={order.status} />
              </Link>
            </li>
          ))}
          </ul>
        </div>
      )}
    </div>
  );
}
