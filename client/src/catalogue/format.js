export function rupees(value) {
  if (value == null || value === "") {
    return "Price unavailable";
  }
  const amount = Number(value);
  if (Number.isNaN(amount)) {
    return `₹${value}`;
  }
  return amount.toLocaleString("en-IN", { style: "currency", currency: "INR" });
}

export function gstLabel(rate) {
  if (rate == null || rate === "") {
    return "Not recorded";
  }
  const amount = Number(rate);
  if (Number.isNaN(amount)) {
    return `${rate}%`;
  }
  return `${amount}%`;
}
