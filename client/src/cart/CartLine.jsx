import QuantityStepper from "../catalogue/QuantityStepper.jsx";
import { gstLabel, rupees } from "../catalogue/format.js";
import { quantityError } from "../catalogue/quantity.js";

function DeleteIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 7.5h14" />
      <path d="M9.2 7.5V5.8A1.3 1.3 0 0 1 10.5 4.5h3a1.3 1.3 0 0 1 1.3 1.3v1.7" />
      <path d="M7.4 7.5 8.2 19a1.4 1.4 0 0 0 1.4 1.3h4.8A1.4 1.4 0 0 0 15.8 19l.8-11.5" />
      <path d="M10.4 11v5.4M13.6 11v5.4" />
    </svg>
  );
}

export default function CartLine({ line, quantity, pending, onQuantityChange, onRemove }) {
  const error = quantityError(quantity, line.minimumQuantity, line.orderMultiple);
  const lineTotal = line.tax ? rupees(line.tax.lineTotal) : "Tax unavailable";
  const gstAmount = line.tax
    ? Number(line.tax.igstAmount) > 0
      ? line.tax.igstAmount
      : (Number(line.tax.cgstAmount) + Number(line.tax.sgstAmount)).toFixed(2)
    : null;
  const packLine = [line.productCode, line.packLabel, line.machineReference ? `For ${line.machineReference}` : ""]
    .filter(Boolean)
    .join(" · ");
  const taxLine = line.tax
    ? `Taxable ${rupees(line.tax.taxableValue)} · GST ${rupees(gstAmount)} (${gstLabel(line.gstRate)})`
    : "";

  return (
    <article className={`cart-line${error ? " is-invalid" : ""}`}>
      <div className="cart-line-main">
        <div className="cart-line-copy">
          <h3>{line.productName}</h3>
          <p className="cart-line-code">{packLine}</p>
        </div>
        <div className="cart-line-meta">
          <div className="cart-line-buy">
            <p className="cart-line-price">
              {line.unitRate ? rupees(line.unitRate) : "Price unavailable"}
              <span>Exclusive of GST</span>
            </p>
            <button
              className="cart-line-delete"
              type="button"
              disabled={pending}
              aria-label={`Delete ${line.productName}`}
              title={`Delete ${line.productName}`}
              onClick={onRemove}
            >
              <DeleteIcon />
            </button>
          </div>
        </div>
      </div>
      <div className="cart-line-footer">
        <label className="qty-label" htmlFor={`cart-qty-${line.id}`}>
          <span className="visually-hidden">Quantity for {line.productName}</span>
          <QuantityStepper
            id={`cart-qty-${line.id}`}
            value={quantity}
            minimumQuantity={line.minimumQuantity}
            orderMultiple={line.orderMultiple}
            disabled={pending}
            onChange={onQuantityChange}
          />
        </label>
        <div className="cart-line-totals">
          <p className="cart-line-total">
            <span>Line total</span>
            <strong>{lineTotal}</strong>
          </p>
          {line.tax ? <p className="cart-line-tax">{taxLine}</p> : <p className="alert error">This line cannot be taxed yet.</p>}
        </div>
      </div>
      {error ? <p className="qty-error">{error}</p> : null}
    </article>
  );
}
