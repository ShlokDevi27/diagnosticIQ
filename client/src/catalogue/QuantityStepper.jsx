import { stepQuantity } from "./quantity.js";

export default function QuantityStepper({ id, value, minimumQuantity, orderMultiple, disabled, onChange }) {
  return (
    <div className="qty-stepper">
      <button
        type="button"
        aria-label="Decrease quantity"
        disabled={disabled || Number(value) <= minimumQuantity}
        onClick={() => onChange(String(stepQuantity(value, minimumQuantity, orderMultiple, -1)))}
      >
        −
      </button>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={minimumQuantity}
        step={orderMultiple}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
      <button
        type="button"
        aria-label="Increase quantity"
        disabled={disabled}
        onClick={() => onChange(String(stepQuantity(value, minimumQuantity, orderMultiple, 1)))}
      >
        +
      </button>
    </div>
  );
}
