import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { api } from "../api.js";
import { rupees } from "../catalogue/format.js";
import OrderStatusBadge from "../portal/OrderStatusBadge.jsx";
import { formatWhen, statusLabel } from "../portal/labels.js";
import { addMoney, lineAmount, lineTax } from "./orderMoney.js";

export default function OrderDetailPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api(`/portal/orders/${id}`)
      .then((data) => setOrder(data.order))
      .catch((err) => setError(err.message));
  }, [id]);

  if (error) {
    return <div className="alert error">{error}</div>;
  }
  if (!order) {
    return <p className="portal-status">Loading order…</p>;
  }

  const taxes = order.lines.map(lineTax);
  const subtotal = addMoney(taxes.map((tax) => tax.taxableValue));
  const cgst = addMoney(taxes.map((tax) => tax.cgstAmount));
  const sgst = addMoney(taxes.map((tax) => tax.sgstAmount));
  const igst = addMoney(taxes.map((tax) => tax.igstAmount));
  const total = addMoney(order.lines.map(lineAmount));
  const usesIgst = Number(igst) > 0;

  return (
    <div className="orders-page">
      <header className="orders-header orders-detail-head">
        <Link className="orders-back" to="/portal/orders">
          Back to orders
        </Link>
        <div className="orders-detail-title">
          <div>
            <h2>{order.orderNumber}</h2>
            <p>Submitted {formatWhen(order.createdAt)}</p>
          </div>
          <OrderStatusBadge status={order.status} />
        </div>
      </header>

      <div className="order-detail-layout">
        <section className="order-detail-lines">
          {order.lines.map((line) => {
            const tax = lineTax(line);
            return (
              <article key={line.id} className="order-detail-line">
                <div className="order-detail-line-main">
                  <div>
                    <h3>{line.productName}</h3>
                    <p>
                      {line.productCode} · {line.packLabel}
                      {line.manufacturerName ? ` · ${line.manufacturerName}` : ""}
                      {line.machineReference ? ` · ${line.machineReference}` : ""}
                    </p>
                  </div>
                  <p className="order-detail-rate">
                    {rupees(line.unitRate)}
                    <span>Unit price</span>
                  </p>
                </div>
                <p className="order-detail-qty">
                  Quantity {line.effectiveQuantity}
                  {line.effectiveQuantity !== line.quantity ? ` · ordered ${line.quantity}` : ""}
                </p>
                {line.adjustments?.length > 0 ? (
                  <ul className="order-adjust-list">
                    {line.adjustments.map((row, index) => (
                      <li key={`${line.id}-${index}`}>
                        Quantity changed from {row.previousQuantity} to {row.newQuantity}
                        {row.reason ? `. ${row.reason}` : ""}
                      </li>
                    ))}
                  </ul>
                ) : null}
                <dl className="order-detail-tax">
                  <div>
                    <dt>Taxable</dt>
                    <dd>{rupees(tax.taxableValue)}</dd>
                  </div>
                  {Number(tax.igstAmount) > 0 ? (
                    <div>
                      <dt>IGST</dt>
                      <dd>{rupees(tax.igstAmount)}</dd>
                    </div>
                  ) : (
                    <>
                      <div>
                        <dt>CGST</dt>
                        <dd>{rupees(tax.cgstAmount)}</dd>
                      </div>
                      <div>
                        <dt>SGST</dt>
                        <dd>{rupees(tax.sgstAmount)}</dd>
                      </div>
                    </>
                  )}
                  <div>
                    <dt>Item total</dt>
                    <dd>{rupees(lineAmount(line))}</dd>
                  </div>
                </dl>
              </article>
            );
          })}
        </section>

        <aside className="order-detail-summary">
          <h3>Order amount</h3>
          <p className="order-detail-status">
            Current status <OrderStatusBadge status={order.status} />
          </p>
          <dl className="cart-totals">
            <div>
              <dt>Subtotal</dt>
              <dd>{rupees(subtotal)}</dd>
            </div>
            {usesIgst ? (
              <div>
                <dt>IGST</dt>
                <dd>{rupees(igst)}</dd>
              </div>
            ) : (
              <>
                <div>
                  <dt>CGST</dt>
                  <dd>{rupees(cgst)}</dd>
                </div>
                <div>
                  <dt>SGST</dt>
                  <dd>{rupees(sgst)}</dd>
                </div>
              </>
            )}
            <div className="cart-payable">
              <dt>Final amount</dt>
              <dd>{rupees(total)}</dd>
            </div>
          </dl>
        </aside>
      </div>

      {order.events?.length > 0 ? (
        <section className="order-timeline">
          <h3>Order activity</h3>
          <ol>
            {order.events.map((event, index) => (
              <li key={`${event.status}-${index}`}>
                <strong>{statusLabel(event.status)}</strong>
                <span>{formatWhen(event.createdAt)}</span>
                {event.reason ? <p>{event.reason}</p> : null}
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );
}
