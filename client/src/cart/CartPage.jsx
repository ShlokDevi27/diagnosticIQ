import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { api } from "../api.js";
import { quantityError } from "../catalogue/quantity.js";
import CartLine from "./CartLine.jsx";
import CartSummary from "./CartSummary.jsx";
import EmptyCart from "./EmptyCart.jsx";

function draftsFromCart(cart) {
  return Object.fromEntries(cart.lines.map((line) => [line.id, String(line.quantity)]));
}

export default function CartPage({ onCartChange }) {
  const [cart, setCart] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [error, setError] = useState("");
  const [pendingLineId, setPendingLineId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const idempotencyKey = useMemo(() => crypto.randomUUID(), []);

  function applyCart(next) {
    setCart(next);
    setDrafts(draftsFromCart(next));
  }

  useEffect(() => {
    api("/portal/cart")
      .then(applyCart)
      .catch((err) => setError(err.message));
  }, []);

  async function updateQuantity(line, nextQuantity) {
    setDrafts((current) => ({ ...current, [line.id]: nextQuantity }));
    const invalid = quantityError(nextQuantity, line.minimumQuantity, line.orderMultiple);
    if (invalid || Number(nextQuantity) === line.quantity) {
      return;
    }
    setError("");
    setPendingLineId(line.id);
    try {
      const next = await api("/portal/cart", {
        method: "POST",
        body: JSON.stringify({
          packId: line.packId,
          quantity: Number(nextQuantity),
        }),
      });
      applyCart(next);
      await onCartChange();
    } catch (err) {
      setError(err.message);
      setDrafts((current) => ({ ...current, [line.id]: String(line.quantity) }));
    } finally {
      setPendingLineId("");
    }
  }

  async function remove(lineId) {
    setError("");
    setPendingLineId(lineId);
    try {
      applyCart(await api(`/portal/cart/${lineId}`, { method: "DELETE" }));
      await onCartChange();
    } catch (err) {
      setError(err.message);
    } finally {
      setPendingLineId("");
    }
  }

  async function submit() {
    setError("");
    setSubmitting(true);
    try {
      const data = await api("/portal/cart/submit", {
        method: "POST",
        body: JSON.stringify({ idempotencyKey }),
      });
      await onCartChange();
      navigate(`/portal/orders/${data.order.id}`);
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  if (error && !cart) {
    return <div className="alert error">{error}</div>;
  }
  if (!cart) {
    return <p className="portal-status">Loading cart…</p>;
  }

  const invalidLines = cart.lines.some((line) =>
    quantityError(drafts[line.id] ?? line.quantity, line.minimumQuantity, line.orderMultiple),
  );
  const unsyncedLines = cart.lines.some((line) => Number(drafts[line.id] ?? line.quantity) !== line.quantity);
  const untaxedLines = cart.lines.some((line) => !line.tax);
  const canSubmit =
    cart.lines.length > 0 && !invalidLines && !unsyncedLines && !untaxedLines && !pendingLineId && !submitting;

  return (
    <div className="cart-page">
      <header className="cart-header">
        <h2>Your Cart</h2>
        <p>Review pack quantities, GST and delivery details before you submit this order.</p>
      </header>
      {error ? <div className="alert error">{error}</div> : null}
      {cart.lines.length === 0 ? (
        <EmptyCart />
      ) : (
        <div className="cart-layout">
          <div className="cart-lines">
            {cart.lines.map((line) => (
              <CartLine
                key={line.id}
                line={line}
                quantity={drafts[line.id] ?? String(line.quantity)}
                pending={pendingLineId === line.id}
                onQuantityChange={(value) => updateQuantity(line, value)}
                onRemove={() => remove(line.id)}
              />
            ))}
          </div>
          <CartSummary
            cart={cart}
            itemCount={cart.lines.length}
            canSubmit={canSubmit}
            submitting={submitting}
            onSubmit={submit}
          />
        </div>
      )}
    </div>
  );
}
