const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_PATTERN = /^\d{10}$/;
const PINCODE_PATTERN = /^\d{6}$/;

export function validateAccountForm(form) {
  const errors = {};
  const email = form.email.trim();
  const mobile = form.mobile.trim();

  if (email && !EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address.";
  }
  if (mobile && !MOBILE_PATTERN.test(mobile)) {
    errors.mobile = "Enter a 10-digit mobile number.";
  }

  for (const key of ["billing", "shipping"]) {
    const address = form[key];
    if (!address) {
      continue;
    }
    if (!address.addressLine.trim() || !address.city.trim() || !address.state.trim() || !address.pincode.trim()) {
      errors[key] = "Enter the full address, city, state and pincode.";
    } else if (!PINCODE_PATTERN.test(address.pincode.trim())) {
      errors[key] = "Enter a 6-digit pincode.";
    }
  }

  return errors;
}

export function emptyAddress() {
  return { addressLine: "", city: "", state: "", pincode: "" };
}
