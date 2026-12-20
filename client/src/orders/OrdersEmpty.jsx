import { Link } from "react-router-dom";

export default function OrdersEmpty({ filtered }) {
  return (
    <section className="orders-empty">
      <h3>{filtered ? "No orders match these filters" : "No orders yet"}</h3>
      <p>
        {filtered
          ? "Try a different order number, status or date range."
          : "Submitted reagent orders for this lab will appear here with status, GST and totals."}
      </p>
      {filtered ? null : (
        <Link className="btn" to="/portal/products">
          Browse Catalogue
        </Link>
      )}
    </section>
  );
}
