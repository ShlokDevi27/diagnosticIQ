import mongoose from "mongoose";

const { Schema } = mongoose;
const objectId = Schema.Types.ObjectId;

const timestamps = { timestamps: true };

function tenantOwned(definition, extra = {}) {
  return new Schema(
    {
      tenantId: { type: objectId, required: true, index: true },
      ...definition,
    },
    { ...timestamps, ...extra },
  );
}

export const Tenant = mongoose.model(
  "Tenant",
  new Schema(
    {
      slug: { type: String, unique: true, sparse: true },
      legalName: { type: String, required: true },
      addressLine: { type: String, required: true },
      city: { type: String, required: true },
      state: { type: String, required: true },
      pincode: { type: String, required: true },
      gstin: { type: String, required: true, unique: true },
      email: { type: String, required: true },
      phone: { type: String, required: true },
      isActive: { type: Boolean, default: true },
      deletedAt: { type: Date, default: null },
    },
    timestamps,
  ),
);

export const User = mongoose.model(
  "User",
  tenantOwned({
    username: { type: String, required: true, unique: true },
    email: { type: String, unique: true, sparse: true },
    mobile: { type: String, unique: true, sparse: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["admin", "customer"], required: true },
    isActive: { type: Boolean, default: true },
    deletedAt: { type: Date, default: null },
  }),
);

export const Session = mongoose.model(
  "Session",
  tenantOwned({
    userId: { type: objectId, required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, index: true },
  }),
);

export const PlatformUser = mongoose.model(
  "PlatformUser",
  new Schema(
    {
      username: { type: String, required: true, unique: true },
      email: { type: String, unique: true, sparse: true },
      mobile: { type: String, unique: true, sparse: true },
      passwordHash: { type: String, required: true },
      isActive: { type: Boolean, default: true },
    },
    timestamps,
  ),
);

export const PlatformSession = mongoose.model(
  "PlatformSession",
  new Schema(
    {
      platformUserId: { type: objectId, required: true, index: true },
      tokenHash: { type: String, required: true, unique: true },
      expiresAt: { type: Date, required: true },
    },
    timestamps,
  ),
);

export const Customer = mongoose.model(
  "Customer",
  tenantOwned({
    code: { type: String, required: true },
    legalName: { type: String, required: true },
    customerType: { type: String, required: true },
    gstin: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
    deletedAt: { type: Date, default: null },
  }),
);
Customer.schema.index({ tenantId: 1, code: 1 }, { unique: true });

export const Contact = mongoose.model(
  "Contact",
  tenantOwned({
    customerId: { type: objectId, required: true, index: true },
    role: { type: String, required: true },
    name: { type: String, required: true },
    email: { type: String, default: "" },
    mobile: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
    deletedAt: { type: Date, default: null },
  }),
);

export const Branch = mongoose.model(
  "Branch",
  tenantOwned({
    customerId: { type: objectId, required: true, index: true },
    name: { type: String, required: true },
    addressLine: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    pincode: { type: String, required: true },
    isActive: { type: Boolean, default: true },
    deletedAt: { type: Date, default: null },
  }),
);

export const DeliveryAddress = mongoose.model(
  "DeliveryAddress",
  tenantOwned({
    customerId: { type: objectId, required: true, index: true },
    branchId: { type: objectId, default: null },
    addressLine: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    pincode: { type: String, required: true },
    isActive: { type: Boolean, default: true },
    deletedAt: { type: Date, default: null },
  }),
);

export const Manufacturer = mongoose.model(
  "Manufacturer",
  tenantOwned({
    name: { type: String, required: true },
    isActive: { type: Boolean, default: true },
    deletedAt: { type: Date, default: null },
  }),
);
Manufacturer.schema.index({ tenantId: 1, name: 1 }, { unique: true });

export const MachineModel = mongoose.model(
  "MachineModel",
  tenantOwned({
    manufacturerId: { type: objectId, required: true },
    name: { type: String, required: true },
    isActive: { type: Boolean, default: true },
    deletedAt: { type: Date, default: null },
  }),
);
MachineModel.schema.index({ tenantId: 1, name: 1 }, { unique: true });

export const InstalledMachine = mongoose.model(
  "InstalledMachine",
  tenantOwned({
    customerId: { type: objectId, required: true, index: true },
    branchId: { type: objectId, default: null },
    machineModelId: { type: objectId, required: true },
    serialNumber: { type: String, default: "" },
    ownershipType: { type: String, enum: ["Outright", "Reagent Rental"], required: true },
    isActive: { type: Boolean, default: true },
    deletedAt: { type: Date, default: null },
  }),
);

export const ReagentCategory = mongoose.model(
  "ReagentCategory",
  tenantOwned({
    name: { type: String, required: true },
    isActive: { type: Boolean, default: true },
    deletedAt: { type: Date, default: null },
  }),
);

export const Reagent = mongoose.model(
  "Reagent",
  tenantOwned({
    categoryId: { type: objectId, required: true },
    code: { type: String, required: true },
    productName: { type: String, required: true },
    hsnCode: { type: String, default: "38229090" },
    isActive: { type: Boolean, default: true },
    deletedAt: { type: Date, default: null },
  }),
);
Reagent.schema.index({ tenantId: 1, code: 1 }, { unique: true });

export const Pack = mongoose.model(
  "Pack",
  tenantOwned({
    reagentId: { type: objectId, required: true, index: true },
    packLabel: { type: String, required: true },
    minimumQuantity: { type: Number, required: true },
    orderMultiple: { type: Number, required: true },
    gstRate: { type: String, default: null },
    isOrderable: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    deletedAt: { type: Date, default: null },
  }),
);

export const PackRate = mongoose.model(
  "PackRate",
  tenantOwned({
    packId: { type: objectId, required: true, index: true },
    rate: { type: String, required: true },
    effectiveFrom: { type: String, required: true },
    effectiveUntil: { type: String, default: null },
  }),
);

export const ReagentCompatibility = mongoose.model(
  "ReagentCompatibility",
  tenantOwned({
    machineModelId: { type: objectId, required: true },
    reagentId: { type: objectId, required: true },
  }),
);
ReagentCompatibility.schema.index({ tenantId: 1, machineModelId: 1, reagentId: 1 }, { unique: true });

export const CustomerSpecificPrice = mongoose.model(
  "CustomerSpecificPrice",
  tenantOwned({
    customerId: { type: objectId, required: true },
    packId: { type: objectId, required: true },
    rate: { type: String, required: true },
    effectiveFrom: { type: String, required: true },
    effectiveUntil: { type: String, default: null },
  }),
);

export const CustomerUser = mongoose.model(
  "CustomerUser",
  tenantOwned({
    userId: { type: objectId, required: true, unique: true },
    customerId: { type: objectId, required: true, index: true },
  }),
);

export const OrderSequence = mongoose.model(
  "OrderSequence",
  tenantOwned({
    lastNumber: { type: Number, default: 0 },
  }),
);
OrderSequence.schema.index({ tenantId: 1 }, { unique: true });

export const Order = mongoose.model(
  "Order",
  tenantOwned({
    customerId: { type: objectId, required: true, index: true },
    branchId: { type: objectId, required: true },
    deliveryAddressId: { type: objectId, required: true },
    status: { type: String, default: "draft" },
    orderNumber: { type: String, default: null },
    createdBy: { type: objectId, default: null },
  }),
);
Order.schema.index(
  { tenantId: 1, orderNumber: 1 },
  { unique: true, partialFilterExpression: { orderNumber: { $type: "string" } } },
);

export const OrderLine = mongoose.model(
  "OrderLine",
  tenantOwned({
    orderId: { type: objectId, required: true, index: true },
    packId: { type: objectId, required: true },
    installedMachineId: { type: objectId, required: true },
    quantity: { type: Number, required: true },
    productName: { type: String, default: null },
    productCode: { type: String, default: null },
    manufacturerName: { type: String, default: null },
    packLabel: { type: String, default: null },
    machineReference: { type: String, default: null },
    unitRate: { type: String, default: null },
    hsnCode: { type: String, default: null },
    gstRate: { type: String, default: null },
    cgstRate: { type: String, default: null },
    sgstRate: { type: String, default: null },
    igstRate: { type: String, default: null },
    cgstAmount: { type: String, default: null },
    sgstAmount: { type: String, default: null },
    igstAmount: { type: String, default: null },
    taxableValue: { type: String, default: null },
    lineTotal: { type: String, default: null },
    snapshottedAt: { type: Date, default: null },
  }),
);

export const OrderLineAdjustment = mongoose.model(
  "OrderLineAdjustment",
  tenantOwned({
    orderLineId: { type: objectId, required: true, index: true },
    previousQuantity: { type: Number, required: true },
    newQuantity: { type: Number, required: true },
    reason: { type: String, required: true },
    actorUserId: { type: objectId, default: null },
  }),
);

export const OrderStatusEvent = mongoose.model(
  "OrderStatusEvent",
  tenantOwned({
    orderId: { type: objectId, required: true, index: true },
    status: { type: String, required: true },
    actorUserId: { type: objectId, default: null },
    reason: { type: String, default: "" },
  }),
);

export const IdempotencyKey = mongoose.model(
  "IdempotencyKey",
  tenantOwned({
    key: { type: String, required: true },
    orderId: { type: objectId, required: true },
  }),
);
IdempotencyKey.schema.index({ tenantId: 1, key: 1 }, { unique: true });

export const NotificationOutbox = mongoose.model(
  "NotificationOutbox",
  tenantOwned({
    orderId: { type: objectId, required: true, unique: true },
    status: { type: String, default: "pending" },
  }),
);

export const AuditEvent = mongoose.model(
  "AuditEvent",
  tenantOwned({
    actorUserId: { type: objectId, default: null },
    action: { type: String, required: true },
    entityName: { type: String, required: true },
    entityId: { type: String, required: true },
    beforeData: { type: Schema.Types.Mixed, default: null },
    afterData: { type: Schema.Types.Mixed, default: null },
  }),
);

export const PlatformAuditEvent = mongoose.model(
  "PlatformAuditEvent",
  new Schema(
    {
      actorPlatformUserId: { type: objectId, default: null },
      action: { type: String, required: true },
      entityName: { type: String, required: true },
      entityId: { type: String, default: null },
      afterData: { type: Schema.Types.Mixed, default: null },
    },
    timestamps,
  ),
);
