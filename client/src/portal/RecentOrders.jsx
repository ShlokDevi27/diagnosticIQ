import { Link } from "react-router-dom";

import OrderStatusBadge from "./OrderStatusBadge.jsx";
import { formatWhen } from "./labels.js";

export default function RecentOrders({ orders }) {
  return (
    <section className="home-panel">
      <div className="home-panel-head">
        <h3>Recent orders</h3>
        <Link className="home-text-action" to="/portal/orders">
          View All Orders
        </Link>
      </div>
      {orders.length === 0 ? (
        <p className="portal-empty">No orders submitted yet. Add packs from the catalogue when you are ready to order.</p>
      ) : (
        <ul className="recent-order-list">
          {orders.map((order) => (
            <li key={order._id}>
              <Link className="recent-order-row" to={`/portal/orders/${order._id}`}>
                <span className="recent-order-number">{order.orderNumber}</span>
                <span className="recent-order-date">{formatWhen(order.createdAt)}</span>
                <OrderStatusBadge status={order.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
