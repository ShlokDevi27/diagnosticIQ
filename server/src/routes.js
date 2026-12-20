import { Router } from "express";
import { z } from "zod";

import {
  clearSessionCookie,
  loadSession,
  login,
  logout,
  requireSession,
  setSessionCookie,
} from "./auth.js";
import {
  AuditEvent,
  Branch,
  Contact,
  Customer,
  CustomerSpecificPrice,
  CustomerUser,
  DeliveryAddress,
  InstalledMachine,
  MachineModel,
  Manufacturer,
  NotificationOutbox,
  Order,
  OrderLine,
  OrderLineAdjustment,
  OrderStatusEvent,
  Pack,
  PackRate,
  PlatformAuditEvent,
  Reagent,
  ReagentCategory,
  ReagentCompatibility,
  Tenant,
  User,
} from "./models.js";
import { portalAccountView, updatePortalAccount } from "./account.js";
import { calculateLineTax, businessDate } from "./tax.js";
import {
  addCartLine,
  cartView,
  getOrCreateDraft,
  labForUser,
  OrderError,
  portalOrderSummaries,
  removeCartLine,
  serializeOrder,
  submitOrder,
} from "./orders.js";
import {
  currentPackRate,
  previousDate,
  replaceCustomerPrice,
  replacePackRate,
  resolvePrice,
} from "./pricing.js";
import { formatMoney, formatRate, parseMoney, parseRate } from "./money.js";
import { hashPassword } from "./auth.js";

export const router = Router();

function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function live(tenantId) {
  return { tenantId, deletedAt: null };
}

async function audit(session, action, entityName, entityId, afterData) {
  await AuditEvent.create({
    tenantId: session.tenantId,
    actorUserId: session.userId,
    action,
    entityName,
    entityId: String(entityId),
    afterData,
  });
}

const addressFields = {
  addressLine: z.string().min(1),
  city: z.string().min(1),
  state: z.string().min(1),
  pincode: z.string().min(1),
};

async function findCustomer(tenantId, id) {
  return Customer.findOne({ _id: id, tenantId, deletedAt: null });
}

function readMoney(value) {
  try {
    return formatMoney(parseMoney(value));
  } catch {
    return null;
  }
}

function readRate(value) {
  try {
    return formatRate(parseRate(value));
  } catch {
    return null;
  }
}

async function findReagent(tenantId, id) {
  return Reagent.findOne({ _id: id, tenantId, deletedAt: null });
}

async function findPack(tenantId, id) {
  return Pack.findOne({ _id: id, tenantId, deletedAt: null });
}

async function reagentDetail(tenantId, reagent) {
  const onDate = businessDate();
  const [category, categories, packs, compat, models] = await Promise.all([
    ReagentCategory.findOne({ _id: reagent.categoryId, tenantId }),
    ReagentCategory.find({ tenantId, deletedAt: null }).sort({ name: 1 }),
    Pack.find({ tenantId, reagentId: reagent._id, deletedAt: null }).sort({ createdAt: 1 }),
    ReagentCompatibility.find({ tenantId, reagentId: reagent._id }),
    MachineModel.find({ tenantId, deletedAt: null }),
  ]);
  const packViews = [];
  for (const pack of packs) {
    const rate = await currentPackRate(tenantId, pack._id, onDate);
    packViews.push({
      ...pack.toObject(),
      currentRate: rate?.rate ?? null,
    });
  }
  return {
    reagent,
    category,
    categories,
    packs: packViews,
    compat,
    models,
  };
}

async function customerDetail(tenantId, customer) {
  const [contacts, branches, addresses, machines, models] = await Promise.all([
    Contact.find({ tenantId, customerId: customer._id, deletedAt: null }).sort({ createdAt: 1 }),
    Branch.find({ tenantId, customerId: customer._id, deletedAt: null }).sort({ createdAt: 1 }),
    DeliveryAddress.find({ tenantId, customerId: customer._id, deletedAt: null }).sort({ createdAt: 1 }),
    InstalledMachine.find({ tenantId, customerId: customer._id, deletedAt: null }),
    MachineModel.find({ tenantId, deletedAt: null }),
  ]);
  return {
    customer,
    contacts,
    branches,
    addresses,
    machines: machines.map((machine) => ({
      ...machine.toObject(),
      modelName: models.find((row) => String(row._id) === String(machine.machineModelId))?.name ?? "",
    })),
    users: await customerLogins(tenantId, customer._id),
  };
}

async function customerLogins(tenantId, customerId) {
  const mappings = await CustomerUser.find({ tenantId, customerId });
  const users = await User.find({
    tenantId,
    _id: { $in: mappings.map((row) => row.userId) },
    deletedAt: null,
  }).sort({ username: 1 });
  return users.map((user) => ({
    id: String(user._id),
    username: user.username,
    email: user.email ?? "",
    mobile: user.mobile ?? "",
    isActive: user.isActive,
  }));
}

function optionalLoginValue(value) {
  const trimmed = String(value ?? "").trim();
  return trimmed || undefined;
}

async function assertLoginAvailable({ username, email, mobile }) {
  const clauses = [{ username }];
  if (email) clauses.push({ email });
  if (mobile) clauses.push({ mobile });
  const existing = await User.findOne({ $or: clauses, deletedAt: null });
  if (existing) {
    return "That username, email, or mobile is already in use.";
  }
  return null;
}

async function createCustomerLogin({ tenantId, customerId, username, password, email, mobile }) {
  const user = await User.create({
    tenantId,
    username,
    email,
    mobile,
    passwordHash: await hashPassword(password),
    role: "customer",
  });
  await CustomerUser.create({ tenantId, userId: user._id, customerId });
  return user;
}

router.get("/health", (_req, res) => {
  res.json({ ok: true, name: "DiagnosticIQ" });
});

router.get(
  "/auth/session",
  asyncHandler(async (req, res) => {
    const session = await loadSession(req);
    res.json({ session });
  }),
);

router.post(
  "/auth/login",
  asyncHandler(async (req, res) => {
    const body = z.object({ identifier: z.string().min(1), password: z.string().min(1) }).parse(req.body);
    const result = await login(body.identifier, body.password);
    if (!result) {
      return res.status(401).json({ error: "Those sign-in details were not recognised." });
    }
    if (result.blocked) {
      return res.status(403).json({ error: result.error });
    }
    setSessionCookie(res, result.token);
    return res.json({ session: result.session });
  }),
);

router.post(
  "/auth/logout",
  asyncHandler(async (req, res) => {
    await logout(req);
    clearSessionCookie(res);
    res.json({ ok: true });
  }),
);

router.get(
  "/admin/dashboard",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const tenantId = req.session.tenantId;
    const [customers, orders, reagents] = await Promise.all([
      Customer.countDocuments(live(tenantId)),
      Order.countDocuments({ tenantId, status: { $ne: "draft" } }),
      Reagent.countDocuments(live(tenantId)),
    ]);
    const tenant = await Tenant.findById(tenantId);
    res.json({ tenant, customers, orders, reagents });
  }),
);

router.get(
  "/admin/customers",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const customers = await Customer.find(live(req.session.tenantId)).sort({ legalName: 1 });
    res.json({ customers });
  }),
);

router.post(
  "/admin/customers",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        code: z.string().min(1),
        legalName: z.string().min(1),
        customerType: z.string().min(1),
        gstin: z.string().optional(),
        contactName: z.string().min(1),
        contactEmail: z.string().optional(),
        contactMobile: z.string().optional(),
        addressLine: z.string().min(1),
        city: z.string().min(1),
        state: z.string().min(1),
        pincode: z.string().min(1),
        shippingAddressLine: z.string().optional(),
        shippingCity: z.string().optional(),
        shippingState: z.string().optional(),
        shippingPincode: z.string().optional(),
        username: z.string().min(1),
        password: z.string().min(8),
      })
      .parse(req.body);

    const loginEmail = optionalLoginValue(body.contactEmail);
    const loginMobile = optionalLoginValue(body.contactMobile);
    const loginConflict = await assertLoginAvailable({
      username: body.username.trim(),
      email: loginEmail,
      mobile: loginMobile,
    });
    if (loginConflict) {
      return res.status(409).json({ error: loginConflict });
    }

    const shippingProvided = [
      body.shippingAddressLine,
      body.shippingCity,
      body.shippingState,
      body.shippingPincode,
    ].some((value) => Boolean(value?.trim()));
    if (
      shippingProvided &&
      ![body.shippingAddressLine, body.shippingCity, body.shippingState, body.shippingPincode].every((value) =>
        Boolean(value?.trim()),
      )
    ) {
      return res.status(400).json({ error: "Enter the full shipping address, or leave shipping blank to copy billing." });
    }

    const shipping = shippingProvided
      ? {
          addressLine: body.shippingAddressLine.trim(),
          city: body.shippingCity.trim(),
          state: body.shippingState.trim(),
          pincode: body.shippingPincode.trim(),
        }
      : {
          addressLine: body.addressLine,
          city: body.city,
          state: body.state,
          pincode: body.pincode,
        };

    const customer = await Customer.create({
      tenantId: req.session.tenantId,
      code: body.code,
      legalName: body.legalName,
      customerType: body.customerType,
      gstin: body.gstin ?? "",
    });
    const branch = await Branch.create({
      tenantId: req.session.tenantId,
      customerId: customer._id,
      name: "Billing",
      addressLine: body.addressLine,
      city: body.city,
      state: body.state,
      pincode: body.pincode,
    });
    await DeliveryAddress.create({
      tenantId: req.session.tenantId,
      customerId: customer._id,
      branchId: branch._id,
      ...shipping,
    });
    await Contact.create({
      tenantId: req.session.tenantId,
      customerId: customer._id,
      role: "Primary",
      name: body.contactName,
      email: body.contactEmail ?? "",
      mobile: body.contactMobile ?? "",
    });
    const user = await createCustomerLogin({
      tenantId: req.session.tenantId,
      customerId: customer._id,
      username: body.username.trim(),
      password: body.password,
      email: loginEmail,
      mobile: loginMobile,
    });
    const auditBody = { ...body, userId: String(user._id) };
    delete auditBody.password;
    await audit(req.session, "customer.create", "customers", customer._id, auditBody);
    res.status(201).json({ customer, user: { username: user.username } });
  }),
);

router.get(
  "/admin/customers/:id",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const customer = await findCustomer(req.session.tenantId, req.params.id);
    if (!customer) {
      return res.status(404).json({ error: "Customer not found." });
    }
    res.json(await customerDetail(req.session.tenantId, customer));
  }),
);

router.post(
  "/admin/customers/:id/logins",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        username: z.string().min(1),
        password: z.string().min(8),
        email: z.string().optional(),
        mobile: z.string().optional(),
      })
      .parse(req.body);
    const customer = await findCustomer(req.session.tenantId, req.params.id);
    if (!customer) {
      return res.status(404).json({ error: "Customer not found." });
    }
    const email = optionalLoginValue(body.email);
    const mobile = optionalLoginValue(body.mobile);
    const loginConflict = await assertLoginAvailable({
      username: body.username.trim(),
      email,
      mobile,
    });
    if (loginConflict) {
      return res.status(409).json({ error: loginConflict });
    }
    const user = await createCustomerLogin({
      tenantId: req.session.tenantId,
      customerId: customer._id,
      username: body.username.trim(),
      password: body.password,
      email,
      mobile,
    });
    await audit(req.session, "customer.login.create", "users", user._id, {
      username: user.username,
      customerId: String(customer._id),
    });
    res.status(201).json(await customerDetail(req.session.tenantId, customer));
  }),
);

router.patch(
  "/admin/customers/:id",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        code: z.string().min(1).optional(),
        legalName: z.string().min(1).optional(),
        customerType: z.string().min(1).optional(),
        gstin: z.string().optional(),
      })
      .parse(req.body);
    const customer = await findCustomer(req.session.tenantId, req.params.id);
    if (!customer) {
      return res.status(404).json({ error: "Customer not found." });
    }
    if (body.code) customer.code = body.code;
    if (body.legalName) customer.legalName = body.legalName;
    if (body.customerType) customer.customerType = body.customerType;
    if (body.gstin !== undefined) customer.gstin = body.gstin;
    await customer.save();
    await audit(req.session, "customer.update", "customers", customer._id, body);
    res.json(await customerDetail(req.session.tenantId, customer));
  }),
);

router.patch(
  "/admin/customers/:id/status",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const body = z.object({ isActive: z.boolean() }).parse(req.body);
    const customer = await findCustomer(req.session.tenantId, req.params.id);
    if (!customer) {
      return res.status(404).json({ error: "Customer not found." });
    }
    customer.isActive = body.isActive;
    await customer.save();
    await audit(req.session, body.isActive ? "customer.activate" : "customer.deactivate", "customers", customer._id, body);
    res.json(await customerDetail(req.session.tenantId, customer));
  }),
);

router.post(
  "/admin/customers/:id/contacts",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        role: z.string().min(1),
        name: z.string().min(1),
        email: z.string().optional(),
        mobile: z.string().optional(),
      })
      .parse(req.body);
    const customer = await findCustomer(req.session.tenantId, req.params.id);
    if (!customer) {
      return res.status(404).json({ error: "Customer not found." });
    }
    const contact = await Contact.create({
      tenantId: req.session.tenantId,
      customerId: customer._id,
      role: body.role,
      name: body.name,
      email: body.email ?? "",
      mobile: body.mobile ?? "",
    });
    await audit(req.session, "customer.contact.create", "contacts", contact._id, body);
    res.status(201).json(await customerDetail(req.session.tenantId, customer));
  }),
);

router.patch(
  "/admin/customers/:id/contacts/:contactId",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        role: z.string().min(1).optional(),
        name: z.string().min(1).optional(),
        email: z.string().optional(),
        mobile: z.string().optional(),
      })
      .parse(req.body);
    const customer = await findCustomer(req.session.tenantId, req.params.id);
    if (!customer) {
      return res.status(404).json({ error: "Customer not found." });
    }
    const contact = await Contact.findOne({
      _id: req.params.contactId,
      tenantId: req.session.tenantId,
      customerId: customer._id,
      deletedAt: null,
    });
    if (!contact) {
      return res.status(404).json({ error: "Contact not found." });
    }
    if (body.role) contact.role = body.role;
    if (body.name) contact.name = body.name;
    if (body.email !== undefined) contact.email = body.email;
    if (body.mobile !== undefined) contact.mobile = body.mobile;
    await contact.save();
    await audit(req.session, "customer.contact.update", "contacts", contact._id, body);
    res.json(await customerDetail(req.session.tenantId, customer));
  }),
);

router.delete(
  "/admin/customers/:id/contacts/:contactId",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const customer = await findCustomer(req.session.tenantId, req.params.id);
    if (!customer) {
      return res.status(404).json({ error: "Customer not found." });
    }
    const contact = await Contact.findOne({
      _id: req.params.contactId,
      tenantId: req.session.tenantId,
      customerId: customer._id,
      deletedAt: null,
    });
    if (!contact) {
      return res.status(404).json({ error: "Contact not found." });
    }
    contact.deletedAt = new Date();
    contact.isActive = false;
    await contact.save();
    await audit(req.session, "customer.contact.delete", "contacts", contact._id, { deletedAt: contact.deletedAt });
    res.json(await customerDetail(req.session.tenantId, customer));
  }),
);

router.patch(
  "/admin/customers/:id/billing",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const body = z.object(addressFields).parse(req.body);
    const customer = await findCustomer(req.session.tenantId, req.params.id);
    if (!customer) {
      return res.status(404).json({ error: "Customer not found." });
    }
    let branch = await Branch.findOne({
      tenantId: req.session.tenantId,
      customerId: customer._id,
      deletedAt: null,
    }).sort({ createdAt: 1 });
    if (!branch) {
      branch = await Branch.create({
        tenantId: req.session.tenantId,
        customerId: customer._id,
        name: "Billing",
        ...body,
      });
    } else {
      Object.assign(branch, body);
      await branch.save();
    }
    await audit(req.session, "customer.billing.update", "branches", branch._id, body);
    res.json(await customerDetail(req.session.tenantId, customer));
  }),
);

router.patch(
  "/admin/customers/:id/shipping",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const body = z.object(addressFields).parse(req.body);
    const customer = await findCustomer(req.session.tenantId, req.params.id);
    if (!customer) {
      return res.status(404).json({ error: "Customer not found." });
    }
    const branch = await Branch.findOne({
      tenantId: req.session.tenantId,
      customerId: customer._id,
      deletedAt: null,
    }).sort({ createdAt: 1 });
    let address = await DeliveryAddress.findOne({
      tenantId: req.session.tenantId,
      customerId: customer._id,
      deletedAt: null,
    }).sort({ createdAt: 1 });
    if (!address) {
      address = await DeliveryAddress.create({
        tenantId: req.session.tenantId,
        customerId: customer._id,
        branchId: branch?._id ?? null,
        ...body,
      });
    } else {
      Object.assign(address, body);
      await address.save();
    }
    await audit(req.session, "customer.shipping.update", "delivery_addresses", address._id, body);
    res.json(await customerDetail(req.session.tenantId, customer));
  }),
);

router.get(
  "/admin/machines",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const tenantId = req.session.tenantId;
    const [manufacturers, models, machines, customers] = await Promise.all([
      Manufacturer.find(live(tenantId)).sort({ name: 1 }),
      MachineModel.find(live(tenantId)).sort({ name: 1 }),
      InstalledMachine.find(live(tenantId)),
      Customer.find(live(tenantId)).sort({ legalName: 1 }),
    ]);
    res.json({
      manufacturers,
      models: models.map((model) => ({
        ...model.toObject(),
        manufacturerName:
          manufacturers.find((row) => String(row._id) === String(model.manufacturerId))?.name ?? "",
      })),
      machines: machines.map((machine) => {
        const model = models.find((row) => String(row._id) === String(machine.machineModelId));
        return {
          ...machine.toObject(),
          customerName:
            customers.find((row) => String(row._id) === String(machine.customerId))?.legalName ?? "",
          modelName: model?.name ?? "",
          manufacturerName:
            manufacturers.find((row) => String(row._id) === String(model?.manufacturerId))?.name ?? "",
        };
      }),
      customers,
    });
  }),
);

router.post(
  "/admin/machines",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        customerId: z.string().min(1),
        machineModelId: z.string().min(1),
        serialNumber: z.string().optional(),
        ownershipType: z.enum(["Outright", "Reagent Rental"]),
      })
      .parse(req.body);
    const customer = await Customer.findOne({ _id: body.customerId, ...live(req.session.tenantId) });
    const model = await MachineModel.findOne({ _id: body.machineModelId, ...live(req.session.tenantId) });
    if (!customer || !model) {
      return res.status(400).json({ error: "Customer or machine model is not in this workspace." });
    }
    const machine = await InstalledMachine.create({
      tenantId: req.session.tenantId,
      customerId: customer._id,
      machineModelId: model._id,
      serialNumber: body.serialNumber ?? "",
      ownershipType: body.ownershipType,
    });
    await audit(req.session, "machine.create", "installed_machines", machine._id, body);
    res.status(201).json({ machine });
  }),
);

router.post(
  "/admin/manufacturers",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const body = z.object({ name: z.string().min(1) }).parse(req.body);
    const manufacturer = await Manufacturer.create({
      tenantId: req.session.tenantId,
      name: body.name.trim(),
    });
    await audit(req.session, "manufacturer.create", "manufacturers", manufacturer._id, body);
    res.status(201).json({ manufacturer });
  }),
);

router.post(
  "/admin/machine-models",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        manufacturerId: z.string().min(1),
        name: z.string().min(1),
      })
      .parse(req.body);
    const manufacturer = await Manufacturer.findOne({
      _id: body.manufacturerId,
      ...live(req.session.tenantId),
    });
    if (!manufacturer) {
      return res.status(400).json({ error: "Manufacturer is not in this workspace." });
    }
    const model = await MachineModel.create({
      tenantId: req.session.tenantId,
      manufacturerId: manufacturer._id,
      name: body.name.trim(),
    });
    await audit(req.session, "machine_model.create", "machine_models", model._id, body);
    res.status(201).json({ model });
  }),
);

router.post(
  "/admin/compat",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        machineModelId: z.string().min(1),
        reagentId: z.string().min(1),
      })
      .parse(req.body);
    const model = await MachineModel.findOne({ _id: body.machineModelId, ...live(req.session.tenantId) });
    const reagent = await findReagent(req.session.tenantId, body.reagentId);
    if (!model || !reagent) {
      return res.status(400).json({ error: "Machine model or reagent is not in this workspace." });
    }
    const existing = await ReagentCompatibility.findOne({
      tenantId: req.session.tenantId,
      machineModelId: model._id,
      reagentId: reagent._id,
    });
    const compat =
      existing ??
      (await ReagentCompatibility.create({
        tenantId: req.session.tenantId,
        machineModelId: model._id,
        reagentId: reagent._id,
      }));
    await audit(req.session, "compat.create", "reagent_compatibilities", compat._id, body);
    res.status(existing ? 200 : 201).json({ compat });
  }),
);

router.delete(
  "/admin/compat/:id",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const compat = await ReagentCompatibility.findOne({
      _id: req.params.id,
      tenantId: req.session.tenantId,
    });
    if (!compat) {
      return res.status(404).json({ error: "Mapping not found." });
    }
    await compat.deleteOne();
    await audit(req.session, "compat.delete", "reagent_compatibilities", compat._id, {
      machineModelId: String(compat.machineModelId),
      reagentId: String(compat.reagentId),
    });
    res.json({ ok: true });
  }),
);

router.put(
  "/admin/reagents/:id/compat",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const body = z.object({ machineModelIds: z.array(z.string().min(1)) }).parse(req.body);
    const reagent = await findReagent(req.session.tenantId, req.params.id);
    if (!reagent) {
      return res.status(404).json({ error: "Reagent not found." });
    }
    const models = await MachineModel.find({
      tenantId: req.session.tenantId,
      _id: { $in: body.machineModelIds },
      deletedAt: null,
    });
    if (models.length !== new Set(body.machineModelIds).size) {
      return res.status(400).json({ error: "One or more machine models are not in this workspace." });
    }
    await ReagentCompatibility.deleteMany({
      tenantId: req.session.tenantId,
      reagentId: reagent._id,
    });
    if (models.length > 0) {
      await ReagentCompatibility.insertMany(
        models.map((model) => ({
          tenantId: req.session.tenantId,
          machineModelId: model._id,
          reagentId: reagent._id,
        })),
      );
    }
    await audit(req.session, "compat.replace", "reagents", reagent._id, body);
    res.json(await reagentDetail(req.session.tenantId, reagent));
  }),
);

router.get(
  "/admin/reagents",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const tenantId = req.session.tenantId;
    const reagents = await Reagent.find(live(tenantId)).sort({ productName: 1 });
    const packs = await Pack.find(live(tenantId));
    const rates = await PackRate.find({ tenantId });
    const models = await MachineModel.find(live(tenantId));
    const compat = await ReagentCompatibility.find({ tenantId });
    res.json({ reagents, packs, rates, models, compat });
  }),
);

router.post(
  "/admin/reagents",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        code: z.string().min(1),
        productName: z.string().min(1),
        categoryName: z.string().min(1),
        packLabel: z.string().min(1),
        gstRate: z.string().min(1),
        rate: z.string().min(1),
        minimumQuantity: z.number().int().positive(),
        orderMultiple: z.number().int().positive(),
        machineModelId: z.string().min(1),
      })
      .parse(req.body);

    let category = await ReagentCategory.findOne({
      tenantId: req.session.tenantId,
      name: body.categoryName,
      deletedAt: null,
    });
    if (!category) {
      category = await ReagentCategory.create({
        tenantId: req.session.tenantId,
        name: body.categoryName,
      });
    }
    const reagent = await Reagent.create({
      tenantId: req.session.tenantId,
      categoryId: category._id,
      code: body.code,
      productName: body.productName,
    });
    const pack = await Pack.create({
      tenantId: req.session.tenantId,
      reagentId: reagent._id,
      packLabel: body.packLabel,
      minimumQuantity: body.minimumQuantity,
      orderMultiple: body.orderMultiple,
      gstRate: body.gstRate,
      isOrderable: true,
    });
    await PackRate.create({
      tenantId: req.session.tenantId,
      packId: pack._id,
      rate: body.rate,
      effectiveFrom: businessDate(),
    });
    await ReagentCompatibility.create({
      tenantId: req.session.tenantId,
      machineModelId: body.machineModelId,
      reagentId: reagent._id,
    });
    await audit(req.session, "reagent.create", "reagents", reagent._id, body);
    res.status(201).json({ reagent, pack });
  }),
);

router.get(
  "/admin/reagents/:id",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const reagent = await findReagent(req.session.tenantId, req.params.id);
    if (!reagent) {
      return res.status(404).json({ error: "Reagent not found." });
    }
    res.json(await reagentDetail(req.session.tenantId, reagent));
  }),
);

router.patch(
  "/admin/reagents/:id",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        code: z.string().min(1).optional(),
        productName: z.string().min(1).optional(),
        categoryName: z.string().min(1).optional(),
        hsnCode: z.string().min(1).optional(),
        isActive: z.boolean().optional(),
      })
      .parse(req.body);
    const reagent = await findReagent(req.session.tenantId, req.params.id);
    if (!reagent) {
      return res.status(404).json({ error: "Reagent not found." });
    }
    if (body.code) reagent.code = body.code;
    if (body.productName) reagent.productName = body.productName;
    if (body.hsnCode) reagent.hsnCode = body.hsnCode;
    if (body.isActive !== undefined) reagent.isActive = body.isActive;
    if (body.categoryName) {
      let category = await ReagentCategory.findOne({
        tenantId: req.session.tenantId,
        name: body.categoryName,
        deletedAt: null,
      });
      if (!category) {
        category = await ReagentCategory.create({
          tenantId: req.session.tenantId,
          name: body.categoryName,
        });
      }
      reagent.categoryId = category._id;
    }
    await reagent.save();
    await audit(req.session, "reagent.update", "reagents", reagent._id, body);
    res.json(await reagentDetail(req.session.tenantId, reagent));
  }),
);

router.delete(
  "/admin/reagents/:id",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const reagent = await findReagent(req.session.tenantId, req.params.id);
    if (!reagent) {
      return res.status(404).json({ error: "Reagent not found." });
    }
    const deletedAt = new Date();
    reagent.deletedAt = deletedAt;
    reagent.isActive = false;
    await reagent.save();
    await Pack.updateMany(
      { tenantId: req.session.tenantId, reagentId: reagent._id, deletedAt: null },
      { $set: { deletedAt, isActive: false, isOrderable: false } },
    );
    await audit(req.session, "reagent.delete", "reagents", reagent._id, { deletedAt });
    res.json({ ok: true });
  }),
);

router.post(
  "/admin/reagents/:id/packs",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        packLabel: z.string().min(1),
        gstRate: z.string().min(1),
        rate: z.string().min(1),
        minimumQuantity: z.number().int().positive(),
        orderMultiple: z.number().int().positive(),
      })
      .parse(req.body);
    const reagent = await findReagent(req.session.tenantId, req.params.id);
    if (!reagent) {
      return res.status(404).json({ error: "Reagent not found." });
    }
    const gstRate = readRate(body.gstRate);
    const rate = readMoney(body.rate);
    if (!gstRate || !rate) {
      return res.status(400).json({ error: "Enter a valid GST rate and pack price." });
    }
    const pack = await Pack.create({
      tenantId: req.session.tenantId,
      reagentId: reagent._id,
      packLabel: body.packLabel,
      minimumQuantity: body.minimumQuantity,
      orderMultiple: body.orderMultiple,
      gstRate,
      isOrderable: true,
    });
    await replacePackRate(req.session.tenantId, pack._id, rate, businessDate());
    await audit(req.session, "pack.create", "packs", pack._id, body);
    res.status(201).json(await reagentDetail(req.session.tenantId, reagent));
  }),
);

router.patch(
  "/admin/packs/:id",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        packLabel: z.string().min(1).optional(),
        minimumQuantity: z.number().int().positive().optional(),
        orderMultiple: z.number().int().positive().optional(),
        gstRate: z.string().min(1).optional(),
        isOrderable: z.boolean().optional(),
        isActive: z.boolean().optional(),
      })
      .parse(req.body);
    const pack = await findPack(req.session.tenantId, req.params.id);
    if (!pack) {
      return res.status(404).json({ error: "Pack not found." });
    }
    if (body.packLabel) pack.packLabel = body.packLabel;
    if (body.minimumQuantity) pack.minimumQuantity = body.minimumQuantity;
    if (body.orderMultiple) pack.orderMultiple = body.orderMultiple;
    if (body.gstRate) {
      const gstRate = readRate(body.gstRate);
      if (!gstRate) {
        return res.status(400).json({ error: "Enter a valid GST rate." });
      }
      pack.gstRate = gstRate;
    }
    if (body.isOrderable !== undefined) pack.isOrderable = body.isOrderable;
    if (body.isActive !== undefined) pack.isActive = body.isActive;
    await pack.save();
    const reagent = await findReagent(req.session.tenantId, pack.reagentId);
    await audit(req.session, "pack.update", "packs", pack._id, body);
    res.json(await reagentDetail(req.session.tenantId, reagent));
  }),
);

router.post(
  "/admin/packs/:id/rates",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const body = z.object({ rate: z.string().min(1) }).parse(req.body);
    const pack = await findPack(req.session.tenantId, req.params.id);
    if (!pack) {
      return res.status(404).json({ error: "Pack not found." });
    }
    const rate = readMoney(body.rate);
    if (!rate) {
      return res.status(400).json({ error: "Enter a valid pack price." });
    }
    await replacePackRate(req.session.tenantId, pack._id, rate, businessDate());
    const reagent = await findReagent(req.session.tenantId, pack.reagentId);
    await audit(req.session, "pack.rate.update", "pack_rates", pack._id, { rate });
    res.json(await reagentDetail(req.session.tenantId, reagent));
  }),
);

router.post(
  "/admin/prices",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        customerId: z.string().min(1),
        packId: z.string().min(1),
        rate: z.string().min(1),
      })
      .parse(req.body);
    const customer = await Customer.findOne({ _id: body.customerId, ...live(req.session.tenantId) });
    const pack = await Pack.findOne({ _id: body.packId, ...live(req.session.tenantId) });
    if (!customer || !pack) {
      return res.status(400).json({ error: "Customer or pack is not in this workspace." });
    }
    const rate = readMoney(body.rate);
    if (!rate) {
      return res.status(400).json({ error: "Enter a valid customer price." });
    }
    const price = await replaceCustomerPrice(
      req.session.tenantId,
      customer._id,
      pack._id,
      rate,
      businessDate(),
    );
    await audit(req.session, "price.create", "customer_specific_prices", price._id, body);
    res.status(201).json({ price });
  }),
);

router.get(
  "/admin/prices",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const tenantId = req.session.tenantId;
    const onDate = businessDate();
    const [prices, customers, packs, reagents] = await Promise.all([
      CustomerSpecificPrice.find({ tenantId }).sort({ createdAt: -1 }),
      Customer.find({ tenantId, deletedAt: null }),
      Pack.find({ tenantId }),
      Reagent.find({ tenantId }),
    ]);
    res.json({
      prices: prices.map((price) => {
        const pack = packs.find((row) => String(row._id) === String(price.packId));
        const reagent = pack
          ? reagents.find((row) => String(row._id) === String(pack.reagentId))
          : null;
        return {
          ...price.toObject(),
          customerName:
            customers.find((row) => String(row._id) === String(price.customerId))?.legalName ?? "",
          productName: reagent?.productName ?? "",
          productCode: reagent?.code ?? "",
          packLabel: pack?.packLabel ?? "",
          active:
            price.effectiveFrom <= onDate && (!price.effectiveUntil || !(price.effectiveUntil < onDate)),
        };
      }),
    });
  }),
);

router.patch(
  "/admin/prices/:id",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        rate: z.string().min(1).optional(),
        close: z.boolean().optional(),
      })
      .parse(req.body);
    const price = await CustomerSpecificPrice.findOne({
      _id: req.params.id,
      tenantId: req.session.tenantId,
    });
    if (!price) {
      return res.status(404).json({ error: "Customer price not found." });
    }
    if (body.rate) {
      const rate = readMoney(body.rate);
      if (!rate) {
        return res.status(400).json({ error: "Enter a valid customer price." });
      }
      price.rate = rate;
    }
    if (body.close) {
      price.effectiveUntil = previousDate(businessDate());
    }
    await price.save();
    await audit(req.session, "price.update", "customer_specific_prices", price._id, body);
    res.json({ price });
  }),
);

router.get(
  "/admin/orders",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const orders = await Order.find({
      tenantId: req.session.tenantId,
      status: { $ne: "draft" },
    }).sort({ createdAt: -1 });
    const customers = await Customer.find({ tenantId: req.session.tenantId });
    res.json({
      orders: orders.map((order) => ({
        ...order.toObject(),
        customerName: customers.find((row) => String(row._id) === String(order.customerId))?.legalName ?? "",
      })),
    });
  }),
);

router.get(
  "/admin/orders/:id",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const order = await Order.findOne({
      _id: req.params.id,
      tenantId: req.session.tenantId,
      status: { $ne: "draft" },
    });
    if (!order) {
      return res.status(404).json({ error: "Order not found." });
    }
    res.json({ order: await serializeOrder(req.session.tenantId, order) });
  }),
);

router.post(
  "/admin/orders/:id/adjust",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        lineId: z.string().min(1),
        newQuantity: z.number().int().nonnegative(),
        reason: z.string().min(3),
      })
      .parse(req.body);
    const order = await Order.findOne({
      _id: req.params.id,
      tenantId: req.session.tenantId,
      status: { $ne: "draft" },
    });
    if (!order) {
      return res.status(404).json({ error: "Order not found." });
    }
    const line = await OrderLine.findOne({
      _id: body.lineId,
      tenantId: req.session.tenantId,
      orderId: order._id,
    });
    if (!line?.snapshottedAt) {
      return res.status(400).json({ error: "Only a submitted line can be adjusted." });
    }
    const previous = await OrderLineAdjustment.find({
      tenantId: req.session.tenantId,
      orderLineId: line._id,
    }).sort({ createdAt: -1 });
    const previousQuantity = previous[0]?.newQuantity ?? line.quantity;
    await OrderLineAdjustment.create({
      tenantId: req.session.tenantId,
      orderLineId: line._id,
      previousQuantity,
      newQuantity: body.newQuantity,
      reason: body.reason,
      actorUserId: req.session.userId,
    });
    await audit(req.session, "order.adjust", "order_lines", line._id, body);
    res.json({ order: await serializeOrder(req.session.tenantId, order) });
  }),
);

router.post(
  "/admin/orders/:id/status",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const body = z.object({ status: z.string().min(1), reason: z.string().min(3) }).parse(req.body);
    const order = await Order.findOne({
      _id: req.params.id,
      tenantId: req.session.tenantId,
      status: { $ne: "draft" },
    });
    if (!order) {
      return res.status(404).json({ error: "Order not found." });
    }
    order.status = body.status;
    await order.save();
    await OrderStatusEvent.create({
      tenantId: req.session.tenantId,
      orderId: order._id,
      status: body.status,
      actorUserId: req.session.userId,
      reason: body.reason,
    });
    res.json({ order: await serializeOrder(req.session.tenantId, order) });
  }),
);

router.get(
  "/admin/outbox",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const rows = await NotificationOutbox.find({ tenantId: req.session.tenantId }).sort({ createdAt: -1 });
    res.json({ rows });
  }),
);

router.get(
  "/portal/home",
  requireSession("customer"),
  asyncHandler(async (req, res) => {
    const lab = await labForUser(req.session);
    const customer = await Customer.findOne({ _id: lab.customerId, tenantId: req.session.tenantId });
    const machines = await InstalledMachine.find({
      tenantId: req.session.tenantId,
      customerId: lab.customerId,
      deletedAt: null,
    });
    const orders = await Order.find({
      tenantId: req.session.tenantId,
      customerId: lab.customerId,
      status: { $ne: "draft" },
    })
      .sort({ createdAt: -1 })
      .limit(5);
    res.json({ customer, machines, orders });
  }),
);

router.get(
  "/portal/machines",
  requireSession("customer"),
  asyncHandler(async (req, res) => {
    const lab = await labForUser(req.session);
    const machines = await InstalledMachine.find({
      tenantId: req.session.tenantId,
      customerId: lab.customerId,
      deletedAt: null,
    });
    const [models, manufacturers] = await Promise.all([
      MachineModel.find({ tenantId: req.session.tenantId }),
      Manufacturer.find({ tenantId: req.session.tenantId }),
    ]);
    const modelIds = [...new Set(machines.map((machine) => String(machine.machineModelId)))];
    const compat = await ReagentCompatibility.find({
      tenantId: req.session.tenantId,
      machineModelId: { $in: modelIds },
    });
    const reagentIds = [...new Set(compat.map((row) => String(row.reagentId)))];
    const reagents = await Reagent.find({
      tenantId: req.session.tenantId,
      _id: { $in: reagentIds },
      deletedAt: null,
      isActive: true,
    });
    const reagentsById = new Map(reagents.map((row) => [String(row._id), row]));
    const reagentsByModel = new Map();
    for (const row of compat) {
      const reagent = reagentsById.get(String(row.reagentId));
      if (!reagent) {
        continue;
      }
      const modelId = String(row.machineModelId);
      if (!reagentsByModel.has(modelId)) {
        reagentsByModel.set(modelId, new Map());
      }
      reagentsByModel.get(modelId).set(String(reagent._id), {
        id: String(reagent._id),
        code: reagent.code,
        productName: reagent.productName,
      });
    }
    res.json({
      machines: machines.map((machine) => {
        const model = models.find((row) => String(row._id) === String(machine.machineModelId));
        const mappedReagents = [...(reagentsByModel.get(String(machine.machineModelId))?.values() ?? [])].sort(
          (left, right) => left.productName.localeCompare(right.productName),
        );
        return {
          ...machine.toObject(),
          modelName: model?.name ?? "",
          manufacturerName:
            manufacturers.find((row) => String(row._id) === String(model?.manufacturerId))?.name ?? "",
          reagentCount: mappedReagents.length,
          reagents: mappedReagents,
        };
      }),
    });
  }),
);

router.get(
  "/portal/catalogue",
  requireSession("customer"),
  asyncHandler(async (req, res) => {
    const lab = await labForUser(req.session);
    const tenant = await Tenant.findById(req.session.tenantId);
    const address = await DeliveryAddress.findOne({
      tenantId: req.session.tenantId,
      customerId: lab.customerId,
      deletedAt: null,
    });
    const machines = await InstalledMachine.find({
      tenantId: req.session.tenantId,
      customerId: lab.customerId,
      deletedAt: null,
      isActive: true,
    });
    const modelIds = machines.map((machine) => machine.machineModelId);
    const installedModelIds = new Set(modelIds.map((id) => String(id)));
    const compat = await ReagentCompatibility.find({
      tenantId: req.session.tenantId,
      machineModelId: { $in: modelIds },
    });
    const reagentIds = [...new Set(compat.map((row) => String(row.reagentId)))];
    const reagents = await Reagent.find({
      tenantId: req.session.tenantId,
      _id: { $in: reagentIds },
      deletedAt: null,
      isActive: true,
    });
    const packs = await Pack.find({
      tenantId: req.session.tenantId,
      reagentId: { $in: reagents.map((row) => row._id) },
      deletedAt: null,
      isActive: true,
      isOrderable: true,
    });
    const [categories, models] = await Promise.all([
      ReagentCategory.find({ tenantId: req.session.tenantId }),
      MachineModel.find({ tenantId: req.session.tenantId }),
    ]);
    const onDate = businessDate();
    const items = [];
    for (const pack of packs) {
      const reagent = reagents.find((row) => String(row._id) === String(pack.reagentId));
      const price = await resolvePrice(req.session.tenantId, lab.customerId, pack._id, onDate);
      const tax =
        price.status === "resolved" && pack.gstRate != null && tenant?.state && address?.state
          ? calculateLineTax({
              quantity: pack.minimumQuantity,
              unitRate: price.rate,
              gstRate: pack.gstRate,
              distributorState: tenant.state,
              deliveryState: address.state,
            })
          : null;
      const category = categories.find((row) => String(row._id) === String(reagent.categoryId));
      const compatibleInstruments = [
        ...new Set(
          compat
            .filter(
              (row) =>
                String(row.reagentId) === String(reagent._id) && installedModelIds.has(String(row.machineModelId)),
            )
            .map((row) => models.find((model) => String(model._id) === String(row.machineModelId))?.name)
            .filter(Boolean),
        ),
      ].sort((left, right) => left.localeCompare(right));
      items.push({
        packId: String(pack._id),
        productName: reagent.productName,
        productCode: reagent.code,
        packLabel: pack.packLabel,
        hsnCode: reagent.hsnCode,
        gstRate: pack.gstRate,
        minimumQuantity: pack.minimumQuantity,
        orderMultiple: pack.orderMultiple,
        unitRate: price.status === "resolved" ? price.rate : null,
        priceStatus: price.status,
        tax: tax && !tax.error ? tax : null,
        categoryName: category?.name ?? "",
        compatibleInstruments,
      });
    }
    res.json({ items });
  }),
);

router.get(
  "/portal/cart",
  requireSession("customer"),
  asyncHandler(async (req, res) => {
    res.json(await cartView(req.session));
  }),
);

router.post(
  "/portal/cart",
  requireSession("customer"),
  asyncHandler(async (req, res) => {
    const body = z.object({ packId: z.string().min(1), quantity: z.number().int().positive() }).parse(req.body);
    await addCartLine(req.session, body.packId, body.quantity);
    res.json(await cartView(req.session));
  }),
);

router.delete(
  "/portal/cart/:lineId",
  requireSession("customer"),
  asyncHandler(async (req, res) => {
    await removeCartLine(req.session, req.params.lineId);
    res.json(await cartView(req.session));
  }),
);

router.post(
  "/portal/cart/submit",
  requireSession("customer"),
  asyncHandler(async (req, res) => {
    const body = z.object({ idempotencyKey: z.string().min(8) }).parse(req.body);
    const order = await submitOrder(req.session, body.idempotencyKey);
    res.json({ order: await serializeOrder(req.session.tenantId, order) });
  }),
);

router.get(
  "/portal/orders",
  requireSession("customer"),
  asyncHandler(async (req, res) => {
    const lab = await labForUser(req.session);
    const orders = await portalOrderSummaries(req.session, lab.customerId);
    res.json({ orders });
  }),
);

router.get(
  "/portal/orders/:id",
  requireSession("customer"),
  asyncHandler(async (req, res) => {
    const lab = await labForUser(req.session);
    const order = await Order.findOne({
      _id: req.params.id,
      tenantId: req.session.tenantId,
      customerId: lab.customerId,
      status: { $ne: "draft" },
    });
    if (!order) {
      return res.status(404).json({ error: "Order not found." });
    }
    res.json({ order: await serializeOrder(req.session.tenantId, order) });
  }),
);

router.get(
  "/portal/account",
  requireSession("customer"),
  asyncHandler(async (req, res) => {
    const lab = await labForUser(req.session);
    res.json(await portalAccountView(req.session, lab.customerId));
  }),
);

router.patch(
  "/portal/account",
  requireSession("customer"),
  asyncHandler(async (req, res) => {
    const lab = await labForUser(req.session);
    const body = z
      .object({
        email: z.string().optional(),
        mobile: z.string().optional(),
        billing: z.object(addressFields).optional(),
        shipping: z.object(addressFields).optional(),
      })
      .parse(req.body);
    res.json(await updatePortalAccount(req.session, lab.customerId, body));
  }),
);

router.get(
  "/platform/tenants",
  requireSession("platform"),
  asyncHandler(async (_req, res) => {
    const tenants = await Tenant.find({ deletedAt: null }).sort({ legalName: 1 });
    res.json({ tenants });
  }),
);

router.post(
  "/platform/tenants",
  requireSession("platform"),
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        legalName: z.string().min(1),
        slug: z.string().min(1),
        addressLine: z.string().min(1),
        city: z.string().min(1),
        state: z.string().min(1),
        pincode: z.string().min(1),
        gstin: z.string().min(1),
        email: z.string().min(1),
        phone: z.string().min(1),
        adminUsername: z.string().min(1),
        adminPassword: z.string().min(8),
      })
      .parse(req.body);
    const tenant = await Tenant.create(body);
    await User.create({
      tenantId: tenant._id,
      username: body.adminUsername,
      passwordHash: await hashPassword(body.adminPassword),
      role: "admin",
    });
    await PlatformAuditEvent.create({
      actorPlatformUserId: req.session.userId,
      action: "tenant.create",
      entityName: "tenants",
      entityId: String(tenant._id),
      afterData: { legalName: tenant.legalName },
    });
    res.status(201).json({ tenant });
  }),
);

router.use((error, _req, res, _next) => {
  if (error instanceof OrderError) {
    return res.status(error.status).json({ error: error.message });
  }
  if (error instanceof z.ZodError) {
    return res.status(400).json({ error: "Check the form fields and try again." });
  }
  if (error?.code === 11000) {
    return res.status(409).json({ error: "That record already exists." });
  }
  console.error(error);
  return res.status(500).json({ error: "Something went wrong. Try again." });
});
