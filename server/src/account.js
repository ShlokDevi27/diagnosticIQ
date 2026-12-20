import { Branch, Customer, DeliveryAddress, User } from "./models.js";
import { OrderError } from "./orders.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_PATTERN = /^\d{10}$/;
const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PINCODE_PATTERN = /^\d{6}$/;

function addressView(record) {
  if (!record) {
    return null;
  }
  return {
    addressLine: record.addressLine,
    city: record.city,
    state: record.state,
    pincode: record.pincode,
  };
}

export function isValidGstin(value) {
  if (!value) {
    return true;
  }
  return GSTIN_PATTERN.test(String(value).trim().toUpperCase());
}

function normalizeAddress(input, label) {
  const addressLine = String(input?.addressLine ?? "").trim();
  const city = String(input?.city ?? "").trim();
  const state = String(input?.state ?? "").trim();
  const pincode = String(input?.pincode ?? "").trim();
  if (!addressLine || !city || !state || !pincode) {
    throw new OrderError(`Enter the full ${label} address.`);
  }
  if (!PINCODE_PATTERN.test(pincode)) {
    throw new OrderError(`Enter a 6-digit ${label} pincode.`);
  }
  return { addressLine, city, state, pincode };
}

async function labAddresses(tenantId, customerId) {
  const [billing, shipping] = await Promise.all([
    Branch.findOne({ tenantId, customerId, deletedAt: null }).sort({ createdAt: 1 }),
    DeliveryAddress.findOne({ tenantId, customerId, deletedAt: null }).sort({ createdAt: 1 }),
  ]);
  return { billing, shipping };
}

export async function portalAccountView(session, customerId) {
  const customer = await Customer.findOne({
    _id: customerId,
    tenantId: session.tenantId,
    deletedAt: null,
  });
  const user = await User.findOne({
    _id: session.userId,
    tenantId: session.tenantId,
    deletedAt: null,
  });
  if (!customer || !user) {
    throw new OrderError("Account details could not be loaded.", 404);
  }
  const { billing, shipping } = await labAddresses(session.tenantId, customerId);
  return {
    customer: {
      legalName: customer.legalName,
      code: customer.code,
      customerType: customer.customerType,
      gstin: customer.gstin ?? "",
      isActive: Boolean(customer.isActive),
      gstinValid: isValidGstin(customer.gstin),
    },
    user: {
      username: user.username,
      email: user.email ?? "",
      mobile: user.mobile ?? "",
      isActive: Boolean(user.isActive),
    },
    billing: addressView(billing),
    shipping: addressView(shipping),
  };
}

async function assertLoginValueAvailable(userId, field, value) {
  if (!value) {
    return;
  }
  const existing = await User.findOne({
    _id: { $ne: userId },
    [field]: value,
    deletedAt: null,
  });
  if (existing) {
    throw new OrderError(`That ${field} is already in use.`, 409);
  }
}

export async function updatePortalAccount(session, customerId, body) {
  const user = await User.findOne({
    _id: session.userId,
    tenantId: session.tenantId,
    deletedAt: null,
  });
  if (!user) {
    throw new OrderError("Account details could not be loaded.", 404);
  }

  const email = String(body.email ?? "").trim();
  const mobile = String(body.mobile ?? "").trim();
  if (email && !EMAIL_PATTERN.test(email)) {
    throw new OrderError("Enter a valid email address.");
  }
  if (mobile && !MOBILE_PATTERN.test(mobile)) {
    throw new OrderError("Enter a 10-digit mobile number.");
  }

  await assertLoginValueAvailable(user._id, "email", email);
  await assertLoginValueAvailable(user._id, "mobile", mobile);

  if (email) {
    user.email = email;
  } else {
    user.email = undefined;
  }
  if (mobile) {
    user.mobile = mobile;
  } else {
    user.mobile = undefined;
  }
  await user.save();

  const { billing, shipping } = await labAddresses(session.tenantId, customerId);
  if (body.billing) {
    const nextBilling = normalizeAddress(body.billing, "billing");
    if (billing) {
      Object.assign(billing, nextBilling);
      await billing.save();
    } else {
      await Branch.create({
        tenantId: session.tenantId,
        customerId,
        name: "Billing",
        ...nextBilling,
      });
    }
  }
  if (body.shipping) {
    const nextShipping = normalizeAddress(body.shipping, "shipping");
    const currentBilling =
      billing ??
      (await Branch.findOne({
        tenantId: session.tenantId,
        customerId,
        deletedAt: null,
      }).sort({ createdAt: 1 }));
    if (shipping) {
      Object.assign(shipping, nextShipping);
      await shipping.save();
    } else {
      await DeliveryAddress.create({
        tenantId: session.tenantId,
        customerId,
        branchId: currentBilling?._id ?? null,
        ...nextShipping,
      });
    }
  }

  return portalAccountView(session, customerId);
}
