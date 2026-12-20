import { Link } from "react-router-dom";

import { rupees } from "../catalogue/format.js";

function deliveryLabel(cart) {
  if (cart.delivery) {
    return `${cart.delivery.addressLine}, ${cart.delivery.city}, ${cart.delivery.state} ${cart.delivery.pincode}`;
  }
  return cart.deliveryState || "Delivery address not recorded";
}

export default function CartSummary({ cart, itemCount, canSubmit, submitting, onSubmit }) {
  const igst = Number(cart.igstTotal) > 0;

  return (
    <aside className="cart-summary">
      <div className="cart-summary-head">
        <h3>Order summary</h3>
        <p className="cart-summary-count">
          {itemCount} {itemCount === 1 ? "pack" : "packs"}
        </p>
      </div>
      <div className="cart-delivery">
        <p className="cart-summary-label">Delivery location</p>
        <p>{deliveryLabel(cart)}</p>
      </div>
      <dl className="cart-totals">
        <div>
          <dt>Subtotal</dt>
          <dd>{rupees(cart.subtotal)}</dd>
        </div>
        {igst ? (
          <div>
            <dt>IGST</dt>
            <dd>{rupees(cart.igstTotal)}</dd>
          </div>
        ) : (
          <>
            <div>
              <dt>CGST</dt>
              <dd>{rupees(cart.cgstTotal)}</dd>
            </div>
            <div>
              <dt>SGST</dt>
              <dd>{rupees(cart.sgstTotal)}</dd>
            </div>
          </>
        )}
        <div>
          <dt>GST</dt>
          <dd>{rupees(cart.taxTotal)}</dd>
        </div>
        <div className="cart-payable">
          <dt>Amount payable</dt>
          <dd>{rupees(cart.total)}</dd>
        </div>
      </dl>
      <button className="btn" type="button" disabled={!canSubmit || submitting} onClick={onSubmit}>
        {submitting ? "Submitting…" : "Submit Order"}
      </button>
      <Link className="btn secondary" to="/portal/products">
        Continue Shopping
      </Link>
    </aside>
  );
}
