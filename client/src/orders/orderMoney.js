export function addMoney(values) {
  const paise = values.reduce((sum, value) => {
    if (value == null || value === "") {
      return sum;
    }
    return sum + Math.round(Number(value) * 100);
  }, 0);
  return (paise / 100).toFixed(2);
}

export function lineAmount(line) {
  return line.effectiveTax?.lineTotal ?? line.lineTotal;
}

export function lineTax(line) {
  return line.effectiveTax ?? line;
}
