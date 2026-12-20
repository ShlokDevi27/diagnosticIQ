import { Link } from "react-router-dom";

function EmptyCartArt() {
  return (
    <svg className="cart-empty-art" viewBox="0 0 220 160" aria-hidden="true">
      <rect x="28" y="46" width="164" height="86" rx="12" />
      <path d="M48 46V38a18 18 0 0 1 18-18h88a18 18 0 0 1 18 18v8" />
      <path d="M78 78h64M78 96h42" />
      <circle cx="168" cy="108" r="18" />
      <path d="M168 100v16M160 108h16" />
    </svg>
  );
}

export default function EmptyCart() {
  return (
    <section className="cart-empty">
      <EmptyCartArt />
      <h3>Your cart is empty</h3>
      <p>Add reagent packs that match your installed instruments, then return here to review GST and submit the order.</p>
      <Link className="btn" to="/portal/products">
        Browse Catalogue
      </Link>
    </section>
  );
}
