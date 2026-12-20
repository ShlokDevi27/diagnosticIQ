import mongoose from "mongoose";

import {
  Branch,
  Customer,
  CustomerUser,
  DeliveryAddress,
  IdempotencyKey,
  InstalledMachine,
  MachineModel,
  Manufacturer,
  NotificationOutbox,
  Order,
  OrderLine,
  OrderLineAdjustment,
  OrderSequence,
  OrderStatusEvent,
  Pack,
  Reagent,
  ReagentCompatibility,
  Tenant,
} from "./models.js";
import { formatMoney, parseMoney } from "./money.js";
import { resolvePrice } from "./pricing.js";
import { businessDate, calculateLineTax } from "./tax.js";

export class OrderError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function labForUser(session) {
  const mapping = await CustomerUser.findOne({
    tenantId: session.tenantId,
    userId: session.userId,
  });
  if (!mapping) {
    throw new OrderError("This account is not linked to a lab.", 403);
  }
  const customer = await Customer.findOne({
    _id: mapping.customerId,
    tenantId: session.tenantId,
    deletedAt: null,
  });
  if (!customer?.isActive) {
    throw new OrderError("This lab is inactive.", 403);
  }
  return mapping;
}

async function compatibleMachine(tenantId, customerId, reagentId) {
  const machines = await InstalledMachine.find({
    tenantId,
    customerId,
    isActive: true,
    deletedAt: null,
  });
  for (const machine of machines) {
    const match = await ReagentCompatibility.findOne({
      tenantId,
      machineModelId: machine.machineModelId,
      reagentId,
    });
    if (match) {
      return machine;
    }
  }
  return null;
}

function assertQuantity(pack, quantity) {
  if (!Number.isInteger(quantity) || quantity < pack.minimumQuantity) {
    throw new OrderError("Quantity is below the minimum for this pack.");
  }
  if (quantity % pack.orderMultiple !== 0) {
    throw new OrderError("Quantity must follow the pack order multiple.");
  }
}

export async function getOrCreateDraft(session) {
  const lab = await labForUser(session);
  let draft = await Order.findOne({
    tenantId: session.tenantId,
    customerId: lab.customerId,
    status: "draft",
  });
  if (draft) {
    return draft;
  }

  const branch = await Branch.findOne({
    tenantId: session.tenantId,
    customerId: lab.customerId,
    deletedAt: null,
    isActive: true,
  });
  const address = await DeliveryAddress.findOne({
    tenantId: session.tenantId,
    customerId: lab.customerId,
    deletedAt: null,
    isActive: true,
  });
  if (!branch || !address) {
    throw new OrderError("The lab needs a branch and a delivery address before ordering.");
  }

  draft = await Order.create({
    tenantId: session.tenantId,
    customerId: lab.customerId,
    branchId: branch._id,
    deliveryAddressId: address._id,
    status: "draft",
    createdBy: session.userId,
  });
  return draft;
}

export async function addCartLine(session, packId, quantity) {
  const lab = await labForUser(session);
  const pack = await Pack.findOne({
    _id: packId,
    tenantId: session.tenantId,
    deletedAt: null,
    isActive: true,
    isOrderable: true,
  });
  if (!pack) {
    throw new OrderError("That pack is not available.");
  }
  assertQuantity(pack, quantity);

  const machine = await compatibleMachine(session.tenantId, lab.customerId, pack.reagentId);
  if (!machine) {
    throw new OrderError("This reagent is not compatible with the lab's installed machines.");
  }

  const draft = await getOrCreateDraft(session);
  const existing = await OrderLine.findOne({
    tenantId: session.tenantId,
    orderId: draft._id,
    packId: pack._id,
  });
  if (existing) {
    existing.quantity = quantity;
    existing.installedMachineId = machine._id;
    await existing.save();
    return existing;
  }

  return OrderLine.create({
    tenantId: session.tenantId,
    orderId: draft._id,
    packId: pack._id,
    installedMachineId: machine._id,
    quantity,
  });
}

export async function removeCartLine(session, lineId) {
  const draft = await getOrCreateDraft(session);
  await OrderLine.deleteOne({
    _id: lineId,
    tenantId: session.tenantId,
    orderId: draft._id,
    snapshottedAt: null,
  });
}

async function lineView(session, customerId, line, tenant, address, onDate) {
  const pack = await Pack.findOne({ _id: line.packId, tenantId: session.tenantId });
  const reagent = pack ? await Reagent.findOne({ _id: pack.reagentId, tenantId: session.tenantId }) : null;
  const machine = await InstalledMachine.findOne({
    _id: line.installedMachineId,
    tenantId: session.tenantId,
  });
  const model = machine
    ? await MachineModel.findOne({ _id: machine.machineModelId, tenantId: session.tenantId })
    : null;
  const manufacturer = model
    ? await Manufacturer.findOne({ _id: model.manufacturerId, tenantId: session.tenantId })
    : null;
  const price = pack ? await resolvePrice(session.tenantId, customerId, pack._id, onDate) : { status: "missing" };
  const tax =
    price.status === "resolved" && pack?.gstRate != null
      ? calculateLineTax({
          quantity: line.quantity,
          unitRate: price.rate,
          gstRate: pack.gstRate,
          distributorState: tenant.state,
          deliveryState: address.state,
        })
      : null;

  return {
    id: String(line._id),
    packId: String(line.packId),
    quantity: line.quantity,
    productName: reagent?.productName ?? "",
    productCode: reagent?.code ?? "",
    manufacturerName: manufacturer?.name ?? "",
    packLabel: pack?.packLabel ?? "",
    machineReference: model?.name ?? "",
    hsnCode: reagent?.hsnCode ?? "",
    gstRate: pack?.gstRate ?? null,
    unitRate: price.status === "resolved" ? price.rate : null,
    priceStatus: price.status,
    tax: tax && !tax.error ? tax : null,
    taxError: tax?.error ?? (pack?.gstRate == null ? "missing_gst" : null),
    minimumQuantity: pack?.minimumQuantity ?? 1,
    orderMultiple: pack?.orderMultiple ?? 1,
  };
}

export async function cartView(session) {
  const lab = await labForUser(session);
  const draft = await getOrCreateDraft(session);
  const tenant = await Tenant.findById(session.tenantId);
  const address = await DeliveryAddress.findOne({
    _id: draft.deliveryAddressId,
    tenantId: session.tenantId,
  });
  const lines = await OrderLine.find({ tenantId: session.tenantId, orderId: draft._id });
  const onDate = businessDate();
  const views = [];
  for (const line of lines) {
    views.push(await lineView(session, lab.customerId, line, tenant, address, onDate));
  }
  const taxedLines = views.filter((line) => line.tax);
  const sumTaxField = (field) =>
    taxedLines.reduce((sum, line) => sum + parseMoney(line.tax[field]), 0n);
  const subtotalPaise = sumTaxField("taxableValue");
  const cgstPaise = sumTaxField("cgstAmount");
  const sgstPaise = sumTaxField("sgstAmount");
  const igstPaise = sumTaxField("igstAmount");
  const totalPaise = sumTaxField("lineTotal");

  return {
    orderId: String(draft._id),
    deliveryState: address?.state ?? "",
    distributorState: tenant?.state ?? "",
    delivery: address
      ? {
          addressLine: address.addressLine,
          city: address.city,
          state: address.state,
          pincode: address.pincode,
        }
      : null,
    lines: views,
    subtotal: formatMoney(subtotalPaise),
    cgstTotal: formatMoney(cgstPaise),
    sgstTotal: formatMoney(sgstPaise),
    igstTotal: formatMoney(igstPaise),
    taxTotal: formatMoney(cgstPaise + sgstPaise + igstPaise),
    total: formatMoney(totalPaise),
  };
}

export async function submitOrder(session, idempotencyKey) {
  if (!idempotencyKey) {
    throw new OrderError("An idempotency key is required.");
  }

  const existingKey = await IdempotencyKey.findOne({
    tenantId: session.tenantId,
    key: idempotencyKey,
  });
  if (existingKey) {
    const order = await Order.findOne({ _id: existingKey.orderId, tenantId: session.tenantId });
    return order;
  }

  const lab = await labForUser(session);
  const draft = await getOrCreateDraft(session);
  const lines = await OrderLine.find({ tenantId: session.tenantId, orderId: draft._id });
  if (lines.length === 0) {
    throw new OrderError("Add at least one pack before submitting.");
  }

  const tenant = await Tenant.findById(session.tenantId);
  const address = await DeliveryAddress.findOne({
    _id: draft.deliveryAddressId,
    tenantId: session.tenantId,
  });
  if (!tenant?.state || !address?.state) {
    throw new OrderError("The distributor state or the delivery state is missing, so tax cannot be calculated.");
  }

  const onDate = businessDate();
  const snapshots = [];
  for (const line of lines) {
    const pack = await Pack.findOne({ _id: line.packId, tenantId: session.tenantId, deletedAt: null });
    if (!pack || pack.gstRate == null) {
      throw new OrderError("A pack has no GST rate. Remove it before placing the order.");
    }
    assertQuantity(pack, line.quantity);
    const reagent = await Reagent.findOne({ _id: pack.reagentId, tenantId: session.tenantId });
    const machine = await compatibleMachine(session.tenantId, lab.customerId, pack.reagentId);
    if (!machine) {
      throw new OrderError("A line does not match an installed machine. Remove it before placing the order.");
    }
    const price = await resolvePrice(session.tenantId, lab.customerId, pack._id, onDate);
    if (price.status !== "resolved") {
      throw new OrderError("A pack has no price for today. Remove it before placing the order.");
    }
    const tax = calculateLineTax({
      quantity: line.quantity,
      unitRate: price.rate,
      gstRate: pack.gstRate,
      distributorState: tenant.state,
      deliveryState: address.state,
    });
    if (tax.error) {
      throw new OrderError("Tax could not be calculated for a line.");
    }
    const model = await MachineModel.findById(machine.machineModelId);
    const manufacturer = model ? await Manufacturer.findById(model.manufacturerId) : null;
    snapshots.push({ line, pack, reagent, machine, model, manufacturer, price, tax });
  }

  const mongoSession = await mongoose.startSession();
  let submitted;
  try {
    await mongoSession.withTransaction(async () => {
      const replay = await IdempotencyKey.findOne({
        tenantId: session.tenantId,
        key: idempotencyKey,
      }).session(mongoSession);
      if (replay) {
        submitted = await Order.findById(replay.orderId).session(mongoSession);
        return;
      }

      const sequence = await OrderSequence.findOneAndUpdate(
        { tenantId: session.tenantId },
        { $inc: { lastNumber: 1 } },
        { new: true, upsert: true, session: mongoSession },
      );
      const orderNumber = `DIQ-${String(sequence.lastNumber).padStart(5, "0")}`;

      for (const item of snapshots) {
        await OrderLine.updateOne(
          { _id: item.line._id, tenantId: session.tenantId },
          {
            $set: {
              installedMachineId: item.machine._id,
              productName: item.reagent.productName,
              productCode: item.reagent.code,
              manufacturerName: item.manufacturer?.name ?? "",
              packLabel: item.pack.packLabel,
              machineReference: item.model?.name ?? "",
              unitRate: item.price.rate,
              hsnCode: item.reagent.hsnCode,
              gstRate: item.pack.gstRate,
              ...item.tax,
              snapshottedAt: new Date(),
            },
          },
          { session: mongoSession },
        );
      }

      await Order.updateOne(
        { _id: draft._id, tenantId: session.tenantId, status: "draft" },
        { $set: { status: "confirmed", orderNumber } },
        { session: mongoSession },
      );
      await OrderStatusEvent.create(
        [
          {
            tenantId: session.tenantId,
            orderId: draft._id,
            status: "confirmed",
            actorUserId: session.userId,
            reason: "Customer submitted the order",
          },
        ],
        { session: mongoSession },
      );
      await IdempotencyKey.create(
        [{ tenantId: session.tenantId, key: idempotencyKey, orderId: draft._id }],
        { session: mongoSession },
      );
      await NotificationOutbox.create(
        [{ tenantId: session.tenantId, orderId: draft._id, status: "pending" }],
        { session: mongoSession },
      );
      submitted = await Order.findById(draft._id).session(mongoSession);
    });
  } finally {
    await mongoSession.endSession();
  }

  return submitted;
}

export async function serializeOrder(tenantId, order) {
  const lines = await OrderLine.find({ tenantId, orderId: order._id });
  const adjustments = await OrderLineAdjustment.find({
    tenantId,
    orderLineId: { $in: lines.map((line) => line._id) },
  }).sort({ createdAt: 1 });
  const events = await OrderStatusEvent.find({ tenantId, orderId: order._id }).sort({ createdAt: 1 });
  const tenant = await Tenant.findById(tenantId);
  const address = await DeliveryAddress.findOne({ _id: order.deliveryAddressId, tenantId });

  return {
    id: String(order._id),
    orderNumber: order.orderNumber,
    status: order.status,
    createdAt: order.createdAt,
    customerId: String(order.customerId),
    lines: lines.map((line) => {
      const lineAdjustments = adjustments.filter((row) => String(row.orderLineId) === String(line._id));
      const latest = lineAdjustments.at(-1);
      const effectiveQuantity = latest ? latest.newQuantity : line.quantity;
      const effectiveTax =
        line.unitRate && line.gstRate != null
          ? calculateLineTax({
              quantity: effectiveQuantity,
              unitRate: line.unitRate,
              gstRate: line.gstRate,
              distributorState: tenant?.state,
              deliveryState: address?.state,
            })
          : null;
      return {
        id: String(line._id),
        productName: line.productName,
        productCode: line.productCode,
        manufacturerName: line.manufacturerName,
        packLabel: line.packLabel,
        machineReference: line.machineReference,
        quantity: line.quantity,
        effectiveQuantity,
        unitRate: line.unitRate,
        hsnCode: line.hsnCode,
        gstRate: line.gstRate,
        cgstRate: line.cgstRate,
        sgstRate: line.sgstRate,
        igstRate: line.igstRate,
        cgstAmount: line.cgstAmount,
        sgstAmount: line.sgstAmount,
        igstAmount: line.igstAmount,
        taxableValue: line.taxableValue,
        lineTotal: line.lineTotal,
        effectiveTax: effectiveTax && !effectiveTax.error ? effectiveTax : null,
        adjustments: lineAdjustments.map((row) => ({
          previousQuantity: row.previousQuantity,
          newQuantity: row.newQuantity,
          reason: row.reason,
          createdAt: row.createdAt,
        })),
      };
    }),
    events: events.map((event) => ({
      status: event.status,
      reason: event.reason,
      createdAt: event.createdAt,
    })),
  };
}

export async function portalOrderSummaries(session, customerId) {
  const orders = await Order.find({
    tenantId: session.tenantId,
    customerId,
    status: { $ne: "draft" },
  }).sort({ createdAt: -1 });

  const summaries = [];
  for (const order of orders) {
    const detail = await serializeOrder(session.tenantId, order);
    const totalPaise = detail.lines.reduce((sum, line) => {
      const amount = line.effectiveTax?.lineTotal ?? line.lineTotal;
      if (amount == null || amount === "") {
        return sum;
      }
      return sum + parseMoney(amount);
    }, 0n);
    const itemCount = detail.lines.reduce((sum, line) => sum + (line.effectiveQuantity ?? line.quantity ?? 0), 0);
    summaries.push({
      _id: detail.id,
      id: detail.id,
      orderNumber: detail.orderNumber,
      status: detail.status,
      createdAt: detail.createdAt,
      itemCount,
      total: formatMoney(totalPaise),
    });
  }
  return summaries;
}
