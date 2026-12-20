import { gstLabel, rupees } from "./format.js";
import QuantityStepper from "./QuantityStepper.jsx";
import { quantityError } from "./quantity.js";

export default function ReagentCard({ item, quantity, cartQuantity, pending, added, onQuantityChange, onAdd }) {
  const error = quantityError(quantity, item.minimumQuantity, item.orderMultiple);
  const instruments = item.compatibleInstruments?.length
    ? item.compatibleInstruments.join(", ")
    : "Instrument not recorded";
  const inCart = cartQuantity != null;

  return (
    <article className={`reagent-card${added ? " is-added" : ""}`}>
      <div className="reagent-card-main">
        <div className="reagent-card-heading">
          <div>
            <h3>{item.productName}</h3>
            <p className="reagent-code">{item.productCode}</p>
          </div>
          <div className="reagent-card-priceblock">
            <p className="reagent-price">{item.unitRate ? rupees(item.unitRate) : "Price unavailable"}</p>
            <p className="reagent-price-note">{item.unitRate ? "Exclusive of GST" : "This pack cannot be ordered yet."}</p>
          </div>
        </div>
        <p className="reagent-pack">{item.packLabel}</p>
        <p className="reagent-fit">
          {item.categoryName || "Category not recorded"}
          {" · "}
          {instruments}
        </p>
      </div>

      <dl className="reagent-card-meta">
        <div>
          <dt>HSN</dt>
          <dd>{item.hsnCode || "Not recorded"}</dd>
        </div>
        <div>
          <dt>Min</dt>
          <dd>{item.minimumQuantity}</dd>
        </div>
        <div>
          <dt>Gst</dt>
          <dd>{gstLabel(item.gstRate)}</dd>
        </div>
      </dl>

      <div className="reagent-card-order">
        {inCart ? <p className="reagent-in-cart">In cart: {cartQuantity}</p> : null}
        <label className="qty-label" htmlFor={`qty-${item.packId}`}>
          <span className="visually-hidden">Qty</span>
          <QuantityStepper
            id={`qty-${item.packId}`}
            value={quantity}
            minimumQuantity={item.minimumQuantity}
            orderMultiple={item.orderMultiple}
            disabled={!item.unitRate || pending}
            onChange={onQuantityChange}
          />
        </label>
        {error ? <p className="qty-error">{error}</p> : null}
        <button className="btn" type="button" disabled={!item.unitRate || Boolean(error) || pending} onClick={onAdd}>
          {pending ? "Saving…" : inCart ? "Update cart" : "Add to cart"}
        </button>
      </div>
    </article>
  );
}
