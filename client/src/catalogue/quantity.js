export function quantityError(value, minimumQuantity, orderMultiple) {
  const amount = Number(value);
  if (!Number.isInteger(amount)) {
    return "Enter a whole number.";
  }
  if (amount < minimumQuantity) {
    return `Minimum quantity is ${minimumQuantity}.`;
  }
  if (amount % orderMultiple !== 0) {
    return `Quantity must be a multiple of ${orderMultiple}.`;
  }
  return "";
}

export function stepQuantity(value, minimumQuantity, orderMultiple, direction) {
  const amount = Number(value);
  if (!Number.isInteger(amount) || amount < minimumQuantity) {
    return minimumQuantity;
  }
  if (amount % orderMultiple !== 0) {
    const snapped =
      direction > 0
        ? amount + (orderMultiple - (amount % orderMultiple))
        : amount - (amount % orderMultiple);
    return Math.max(minimumQuantity, snapped);
  }
  return Math.max(minimumQuantity, amount + direction * orderMultiple);
}
