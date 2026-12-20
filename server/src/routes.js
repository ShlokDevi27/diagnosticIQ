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
import { calculateLineTax, businessDate } from "./tax.js";
import {
  addCartLine,
  cartView,
  getOrCreateDraft,
  labForUser,
  OrderError,
  removeCartLine,
  serializeOrder,
  submitOrder,
} from "./orders.js";
import { resolvePrice } from "./pricing.js";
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
      })
      .parse(req.body);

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
      name: "Main branch",
      addressLine: body.addressLine,
      city: body.city,
      state: body.state,
      pincode: body.pincode,
    });
    await DeliveryAddress.create({
      tenantId: req.session.tenantId,
      customerId: customer._id,
      branchId: branch._id,
      addressLine: body.addressLine,
      city: body.city,
      state: body.state,
      pincode: body.pincode,
    });
    await Contact.create({
      tenantId: req.session.tenantId,
      customerId: customer._id,
      role: "Primary",
      name: body.contactName,
      email: body.contactEmail ?? "",
      mobile: body.contactMobile ?? "",
    });
    await audit(req.session, "customer.create", "customers", customer._id, body);
    res.status(201).json({ customer });
  }),
);

router.get(
  "/admin/customers/:id",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const customer = await Customer.findOne({ _id: req.params.id, ...live(req.session.tenantId) });
    if (!customer) {
      return res.status(404).json({ error: "Customer not found." });
    }
    const [contacts, branches, addresses, machines] = await Promise.all([
      Contact.find({ tenantId: req.session.tenantId, customerId: customer._id, deletedAt: null }),
      Branch.find({ tenantId: req.session.tenantId, customerId: customer._id, deletedAt: null }),
      DeliveryAddress.find({ tenantId: req.session.tenantId, customerId: customer._id, deletedAt: null }),
      InstalledMachine.find({ tenantId: req.session.tenantId, customerId: customer._id, deletedAt: null }),
    ]);
    res.json({ customer, contacts, branches, addresses, machines });
  }),
);

router.get(
  "/admin/machines",
  requireSession("admin"),
  asyncHandler(async (req, res) => {
    const tenantId = req.session.tenantId;
    const [manufacturers, models, machines, customers] = await Promise.all([
      Manufacturer.find(live(tenantId)),
      MachineModel.find(live(tenantId)),
      InstalledMachine.find(live(tenantId)),
      Customer.find(live(tenantId)),
    ]);
    res.json({ manufacturers, models, machines, customers });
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
    const price = await CustomerSpecificPrice.create({
      tenantId: req.session.tenantId,
      customerId: customer._id,
      packId: pack._id,
      rate: body.rate,
      effectiveFrom: businessDate(),
    });
    await audit(req.session, "price.create", "customer_specific_prices", price._id, body);
    res.status(201).json({ price });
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
    const models = await MachineModel.find({ tenantId: req.session.tenantId });
    res.json({
      machines: machines.map((machine) => ({
        ...machine.toObject(),
        modelName: models.find((row) => String(row._id) === String(machine.machineModelId))?.name ?? "",
      })),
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
    const orders = await Order.find({
      tenantId: req.session.tenantId,
      customerId: lab.customerId,
      status: { $ne: "draft" },
    }).sort({ createdAt: -1 });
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
    const customer = await Customer.findOne({ _id: lab.customerId, tenantId: req.session.tenantId });
    const user = await User.findOne({ _id: req.session.userId, tenantId: req.session.tenantId });
    res.json({
      customer,
      user: { username: user.username, email: user.email, mobile: user.mobile },
    });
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
  console.error(error);
  return res.status(500).json({ error: "Something went wrong. Try again." });
});
