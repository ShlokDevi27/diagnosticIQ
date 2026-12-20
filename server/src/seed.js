import "dotenv/config";

import { hashPassword } from "./auth.js";
import { connectDb, disconnectDb } from "./db.js";
import {
  AuditEvent,
  Branch,
  Contact,
  Customer,
  CustomerSpecificPrice,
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
  PackRate,
  PlatformAuditEvent,
  PlatformSession,
  PlatformUser,
  Reagent,
  ReagentCategory,
  ReagentCompatibility,
  Session,
  Tenant,
  User,
} from "./models.js";

async function createLab({
  tenantId,
  passwordHash,
  code,
  legalName,
  customerType,
  gstin,
  contactName,
  email,
  mobile,
  username,
  addressLine,
  city,
  state,
  pincode,
}) {
  const customer = await Customer.create({
    tenantId,
    code,
    legalName,
    customerType,
    gstin,
  });
  const branch = await Branch.create({
    tenantId,
    customerId: customer._id,
    name: "Main branch",
    addressLine,
    city,
    state,
    pincode,
  });
  await DeliveryAddress.create({
    tenantId,
    customerId: customer._id,
    branchId: branch._id,
    addressLine,
    city,
    state,
    pincode,
  });
  await Contact.create({
    tenantId,
    customerId: customer._id,
    role: "Primary",
    name: contactName,
    email,
    mobile,
  });
  const user = await User.create({
    tenantId,
    username,
    email,
    mobile,
    passwordHash,
    role: "customer",
  });
  await CustomerUser.create({ tenantId, userId: user._id, customerId: customer._id });
  return { customer, branch };
}

async function addModels(tenantId, manufacturerId, names) {
  const models = {};
  for (const name of names) {
    models[name] = await MachineModel.create({ tenantId, manufacturerId, name });
  }
  return models;
}

async function installMachine({ tenantId, lab, model, serialNumber, ownershipType }) {
  await InstalledMachine.create({
    tenantId,
    customerId: lab.customer._id,
    branchId: lab.branch._id,
    machineModelId: model._id,
    serialNumber,
    ownershipType,
  });
}

export async function runSeed({ reset = true } = {}) {
  const passwordHash = await hashPassword("DiagnosticIQ!2026");
  if (!reset) {
    const existing = await Tenant.countDocuments();
    if (existing > 0) {
      return;
    }
  } else {
    await Promise.all([
      PlatformUser.deleteMany({}),
      PlatformSession.deleteMany({}),
      PlatformAuditEvent.deleteMany({}),
      Tenant.deleteMany({}),
      User.deleteMany({}),
      Session.deleteMany({}),
      Customer.deleteMany({}),
      Contact.deleteMany({}),
      Branch.deleteMany({}),
      DeliveryAddress.deleteMany({}),
      Manufacturer.deleteMany({}),
      MachineModel.deleteMany({}),
      InstalledMachine.deleteMany({}),
      ReagentCategory.deleteMany({}),
      Reagent.deleteMany({}),
      Pack.deleteMany({}),
      PackRate.deleteMany({}),
      ReagentCompatibility.deleteMany({}),
      CustomerSpecificPrice.deleteMany({}),
      CustomerUser.deleteMany({}),
      Order.deleteMany({}),
      OrderLine.deleteMany({}),
      OrderLineAdjustment.deleteMany({}),
      OrderStatusEvent.deleteMany({}),
      OrderSequence.deleteMany({}),
      IdempotencyKey.deleteMany({}),
      NotificationOutbox.deleteMany({}),
      AuditEvent.deleteMany({}),
    ]);
  }

  await PlatformUser.create({
    username: "platform",
    email: "platform@diagnosticiq.local",
    passwordHash,
  });

  const tenant = await Tenant.create({
    slug: "northstar",
    legalName: "Northstar Diagnostics",
    addressLine: "14 Ring Road",
    city: "Ahmedabad",
    state: "Gujarat",
    pincode: "380015",
    gstin: "24ABCDE1234F1Z5",
    email: "orders@northstar.example",
    phone: "9876500001",
  });

  const admin = await User.create({
    tenantId: tenant._id,
    username: "northstar.admin",
    email: "admin@northstar.example",
    mobile: "9876500002",
    passwordHash,
    role: "admin",
  });

  const city = await createLab({
    tenantId: tenant._id,
    passwordHash,
    code: "CITY01",
    legalName: "City Path Lab",
    customerType: "Independent lab",
    gstin: "24CITYL1234F1Z5",
    contactName: "Asha Mehta",
    email: "citylab@example.com",
    mobile: "9876500011",
    username: "citylab",
    addressLine: "22 CG Road",
    city: "Ahmedabad",
    state: "Gujarat",
    pincode: "380009",
  });
  const metro = await createLab({
    tenantId: tenant._id,
    passwordHash,
    code: "METRO01",
    legalName: "Metro Hospital Lab",
    customerType: "Hospital lab",
    gstin: "27METRO1234F1Z5",
    contactName: "Rohit Shah",
    email: "metro@example.com",
    mobile: "9876500012",
    username: "metrohosp",
    addressLine: "8 Linking Road",
    city: "Mumbai",
    state: "Maharashtra",
    pincode: "400050",
  });
  const river = await createLab({
    tenantId: tenant._id,
    passwordHash,
    code: "RIVER01",
    legalName: "Riverdale Diagnostics",
    customerType: "Independent lab",
    gstin: "24RIVER1234F1Z5",
    contactName: "Nisha Patel",
    email: "riverdale@example.com",
    mobile: "9876500013",
    username: "riverdale",
    addressLine: "41 Ring Road",
    city: "Surat",
    state: "Gujarat",
    pincode: "395002",
  });
  const prime = await createLab({
    tenantId: tenant._id,
    passwordHash,
    code: "PRIME01",
    legalName: "Prime Care Lab",
    customerType: "Chain lab",
    gstin: "27PRIME1234F1Z5",
    contactName: "Karan Desai",
    email: "primelab@example.com",
    mobile: "9876500014",
    username: "primelab",
    addressLine: "19 FC Road",
    city: "Pune",
    state: "Maharashtra",
    pincode: "411004",
  });
  const oasis = await createLab({
    tenantId: tenant._id,
    passwordHash,
    code: "OASIS01",
    legalName: "Oasis Hospital Lab",
    customerType: "Hospital lab",
    gstin: "08OASIS1234F1Z5",
    contactName: "Meera Jain",
    email: "oasislab@example.com",
    mobile: "9876500015",
    username: "oasislab",
    addressLine: "7 MI Road",
    city: "Jaipur",
    state: "Rajasthan",
    pincode: "302001",
  });

  const sysmex = await Manufacturer.create({ tenantId: tenant._id, name: "Sysmex" });
  const mindray = await Manufacturer.create({ tenantId: tenant._id, name: "Mindray" });
  const redcell = await Manufacturer.create({ tenantId: tenant._id, name: "Redcell Diagnostics" });
  const accurex = await Manufacturer.create({ tenantId: tenant._id, name: "Accurex Biomedicals" });
  const encore = await Manufacturer.create({ tenantId: tenant._id, name: "Encore Biomedicals" });
  const strumed = await Manufacturer.create({ tenantId: tenant._id, name: "Strumed Medicals" });
  const cpc = await Manufacturer.create({ tenantId: tenant._id, name: "CPC Diagnostics" });
  const wmVision = await Manufacturer.create({ tenantId: tenant._id, name: "WM Vision" });

  const sysmexModels = await addModels(tenant._id, sysmex._id, [
    "BX-3010",
    "CA-101",
    "CA-660",
    "CS-1600",
    "UC-1500",
    "XQ-320",
    "XN-330",
    "XN-350",
    "XN-550",
    "XN-1000",
  ]);
  const mindrayModels = await addModels(tenant._id, mindray._id, ["BC-20s"]);
  const redcellModels = await addModels(tenant._id, redcell._id, ["Sayadari", "RC-240", "Aranya C3", "RC Chem"]);
  const accurexModels = await addModels(tenant._id, accurex._id, ["AT Smart", "Acculite Plus"]);
  const encoreModels = await addModels(tenant._id, encore._id, ["Enlight", "Ensight DC80"]);
  const strumedModels = await addModels(tenant._id, strumed._id, [
    "Infla Quick PROE D 30",
    "Infla Quick PROE D 60",
  ]);
  const cpcModels = await addModels(tenant._id, cpc._id, ["PlexMAT"]);
  const visionModels = await addModels(tenant._id, wmVision._id, ["Vision Pro"]);

  const xn = sysmexModels["XN-550"];
  const bc = mindrayModels["BC-20s"];

  await installMachine({
    tenantId: tenant._id,
    lab: city,
    model: xn,
    serialNumber: "XN550-CITY-01",
    ownershipType: "Outright",
  });
  await installMachine({
    tenantId: tenant._id,
    lab: city,
    model: sysmexModels["BX-3010"],
    serialNumber: "BX3010-CITY-01",
    ownershipType: "Reagent Rental",
  });
  await installMachine({
    tenantId: tenant._id,
    lab: city,
    model: sysmexModels["CA-660"],
    serialNumber: "CA660-CITY-01",
    ownershipType: "Reagent Rental",
  });
  await installMachine({
    tenantId: tenant._id,
    lab: city,
    model: sysmexModels["XN-350"],
    serialNumber: "XN350-CITY-01",
    ownershipType: "Reagent Rental",
  });
  await installMachine({
    tenantId: tenant._id,
    lab: metro,
    model: bc,
    serialNumber: "BC20-METRO-01",
    ownershipType: "Reagent Rental",
  });
  await installMachine({
    tenantId: tenant._id,
    lab: metro,
    model: sysmexModels["CS-1600"],
    serialNumber: "CS1600-METRO-01",
    ownershipType: "Reagent Rental",
  });
  await installMachine({
    tenantId: tenant._id,
    lab: metro,
    model: sysmexModels["UC-1500"],
    serialNumber: "UC1500-METRO-01",
    ownershipType: "Outright",
  });
  await installMachine({
    tenantId: tenant._id,
    lab: river,
    model: xn,
    serialNumber: "XN550-RIVER-01",
    ownershipType: "Reagent Rental",
  });
  await installMachine({
    tenantId: tenant._id,
    lab: river,
    model: sysmexModels["XN-330"],
    serialNumber: "XN330-RIVER-01",
    ownershipType: "Outright",
  });
  await installMachine({
    tenantId: tenant._id,
    lab: river,
    model: redcellModels["Aranya C3"],
    serialNumber: "ARANYA-RIVER-01",
    ownershipType: "Outright",
  });
  await installMachine({
    tenantId: tenant._id,
    lab: prime,
    model: bc,
    serialNumber: "BC20-PRIME-01",
    ownershipType: "Outright",
  });
  await installMachine({
    tenantId: tenant._id,
    lab: prime,
    model: encoreModels["Ensight DC80"],
    serialNumber: "DC80-PRIME-01",
    ownershipType: "Reagent Rental",
  });
  await installMachine({
    tenantId: tenant._id,
    lab: prime,
    model: strumedModels["Infla Quick PROE D 30"],
    serialNumber: "ESR30-PRIME-01",
    ownershipType: "Outright",
  });
  await installMachine({
    tenantId: tenant._id,
    lab: oasis,
    model: xn,
    serialNumber: "XN550-OASIS-01",
    ownershipType: "Outright",
  });
  await installMachine({
    tenantId: tenant._id,
    lab: oasis,
    model: bc,
    serialNumber: "BC20-OASIS-01",
    ownershipType: "Reagent Rental",
  });
  await installMachine({
    tenantId: tenant._id,
    lab: oasis,
    model: sysmexModels["XN-1000"],
    serialNumber: "XN1000-OASIS-01",
    ownershipType: "Reagent Rental",
  });
  await installMachine({
    tenantId: tenant._id,
    lab: oasis,
    model: sysmexModels["CA-101"],
    serialNumber: "CA101-OASIS-01",
    ownershipType: "Outright",
  });
  await installMachine({
    tenantId: tenant._id,
    lab: oasis,
    model: cpcModels.PlexMAT,
    serialNumber: "PLEX-OASIS-01",
    ownershipType: "Reagent Rental",
  });
  await installMachine({
    tenantId: tenant._id,
    lab: oasis,
    model: visionModels["Vision Pro"],
    serialNumber: "VPRO-OASIS-01",
    ownershipType: "Outright",
  });

  const haematology = await ReagentCategory.create({ tenantId: tenant._id, name: "Haematology" });
  const diluent = await Reagent.create({
    tenantId: tenant._id,
    categoryId: haematology._id,
    code: "RG-DIL-01",
    productName: "Cell Diluent",
  });
  const lyse = await Reagent.create({
    tenantId: tenant._id,
    categoryId: haematology._id,
    code: "RG-LYS-01",
    productName: "Lysing Reagent",
  });
  const control = await Reagent.create({
    tenantId: tenant._id,
    categoryId: haematology._id,
    code: "AE344243",
    productName: "Assay Control Level 1",
  });
  const sheath = await Reagent.create({
    tenantId: tenant._id,
    categoryId: haematology._id,
    code: "RG-SHT-01",
    productName: "Sheath Fluid",
  });
  const rinse = await Reagent.create({
    tenantId: tenant._id,
    categoryId: haematology._id,
    code: "RG-RNS-01",
    productName: "Rinse Solution",
  });

  const diluentPack = await Pack.create({
    tenantId: tenant._id,
    reagentId: diluent._id,
    packLabel: "20 L",
    minimumQuantity: 1,
    orderMultiple: 1,
    gstRate: "5.00",
    isOrderable: true,
  });
  const lysePack = await Pack.create({
    tenantId: tenant._id,
    reagentId: lyse._id,
    packLabel: "5 L",
    minimumQuantity: 2,
    orderMultiple: 2,
    gstRate: "5.00",
    isOrderable: true,
  });
  const controlPack = await Pack.create({
    tenantId: tenant._id,
    reagentId: control._id,
    packLabel: "12 x 3 mL",
    minimumQuantity: 1,
    orderMultiple: 1,
    gstRate: "0.00",
    isOrderable: true,
  });
  const sheathPack = await Pack.create({
    tenantId: tenant._id,
    reagentId: sheath._id,
    packLabel: "20 L",
    minimumQuantity: 1,
    orderMultiple: 1,
    gstRate: "5.00",
    isOrderable: true,
  });
  const rinsePack = await Pack.create({
    tenantId: tenant._id,
    reagentId: rinse._id,
    packLabel: "5 L",
    minimumQuantity: 1,
    orderMultiple: 1,
    gstRate: "5.00",
    isOrderable: true,
  });

  await PackRate.create({
    tenantId: tenant._id,
    packId: diluentPack._id,
    rate: "4200.00",
    effectiveFrom: "2026-01-01",
  });
  await PackRate.create({
    tenantId: tenant._id,
    packId: lysePack._id,
    rate: "1850.00",
    effectiveFrom: "2026-01-01",
  });
  await PackRate.create({
    tenantId: tenant._id,
    packId: controlPack._id,
    rate: "960.00",
    effectiveFrom: "2026-01-01",
  });
  await PackRate.create({
    tenantId: tenant._id,
    packId: sheathPack._id,
    rate: "3100.00",
    effectiveFrom: "2026-01-01",
  });
  await PackRate.create({
    tenantId: tenant._id,
    packId: rinsePack._id,
    rate: "1450.00",
    effectiveFrom: "2026-01-01",
  });

  const xnFamily = [
    sysmexModels["XN-330"],
    sysmexModels["XN-350"],
    sysmexModels["XN-550"],
    sysmexModels["XN-1000"],
  ];
  for (const model of xnFamily) {
    await ReagentCompatibility.create({ tenantId: tenant._id, machineModelId: model._id, reagentId: diluent._id });
    await ReagentCompatibility.create({ tenantId: tenant._id, machineModelId: model._id, reagentId: lyse._id });
    await ReagentCompatibility.create({ tenantId: tenant._id, machineModelId: model._id, reagentId: control._id });
    await ReagentCompatibility.create({ tenantId: tenant._id, machineModelId: model._id, reagentId: rinse._id });
  }
  await ReagentCompatibility.create({ tenantId: tenant._id, machineModelId: bc._id, reagentId: diluent._id });
  await ReagentCompatibility.create({ tenantId: tenant._id, machineModelId: bc._id, reagentId: control._id });
  await ReagentCompatibility.create({ tenantId: tenant._id, machineModelId: bc._id, reagentId: sheath._id });
  await ReagentCompatibility.create({ tenantId: tenant._id, machineModelId: bc._id, reagentId: rinse._id });

  await CustomerSpecificPrice.create({
    tenantId: tenant._id,
    customerId: city.customer._id,
    packId: diluentPack._id,
    rate: "4100.00",
    effectiveFrom: "2026-01-01",
    effectiveUntil: "2026-06-30",
  });
  await CustomerSpecificPrice.create({
    tenantId: tenant._id,
    customerId: city.customer._id,
    packId: diluentPack._id,
    rate: "3950.00",
    effectiveFrom: "2026-07-01",
  });
  await CustomerSpecificPrice.create({
    tenantId: tenant._id,
    customerId: city.customer._id,
    packId: lysePack._id,
    rate: "1725.00",
    effectiveFrom: "2026-04-01",
  });
  await CustomerSpecificPrice.create({
    tenantId: tenant._id,
    customerId: metro.customer._id,
    packId: diluentPack._id,
    rate: "4080.00",
    effectiveFrom: "2026-03-01",
  });
  await CustomerSpecificPrice.create({
    tenantId: tenant._id,
    customerId: metro.customer._id,
    packId: controlPack._id,
    rate: "875.00",
    effectiveFrom: "2026-03-01",
  });
  await CustomerSpecificPrice.create({
    tenantId: tenant._id,
    customerId: metro.customer._id,
    packId: sheathPack._id,
    rate: "2920.00",
    effectiveFrom: "2026-05-01",
  });
  await CustomerSpecificPrice.create({
    tenantId: tenant._id,
    customerId: river.customer._id,
    packId: lysePack._id,
    rate: "1790.00",
    effectiveFrom: "2026-06-01",
  });
  await CustomerSpecificPrice.create({
    tenantId: tenant._id,
    customerId: river.customer._id,
    packId: controlPack._id,
    rate: "920.00",
    effectiveFrom: "2026-06-01",
  });
  await CustomerSpecificPrice.create({
    tenantId: tenant._id,
    customerId: river.customer._id,
    packId: rinsePack._id,
    rate: "1380.00",
    effectiveFrom: "2026-08-01",
  });
  await CustomerSpecificPrice.create({
    tenantId: tenant._id,
    customerId: prime.customer._id,
    packId: diluentPack._id,
    rate: "4000.00",
    effectiveFrom: "2026-02-01",
  });
  await CustomerSpecificPrice.create({
    tenantId: tenant._id,
    customerId: prime.customer._id,
    packId: sheathPack._id,
    rate: "2980.00",
    effectiveFrom: "2026-02-01",
  });

  await OrderSequence.create({ tenantId: tenant._id, lastNumber: 0 });

  console.log("Seed complete.");
  console.log("platform / DiagnosticIQ!2026");
  console.log("northstar.admin / DiagnosticIQ!2026");
  console.log("citylab / DiagnosticIQ!2026");
  console.log("metrohosp / DiagnosticIQ!2026");
  console.log("riverdale / DiagnosticIQ!2026");
  console.log("primelab / DiagnosticIQ!2026");
  console.log("oasislab / DiagnosticIQ!2026");
  console.log(`Admin user ${admin.username} ready.`);
}

const isDirectRun = process.argv[1]?.includes("seed.js");
if (isDirectRun) {
  connectDb()
    .then(() => runSeed({ reset: true }))
    .then(() => disconnectDb())
    .catch(async (error) => {
      console.error(error);
      await disconnectDb();
      process.exit(1);
    });
}
