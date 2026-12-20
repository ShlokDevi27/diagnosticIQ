import "dotenv/config";

import { hashPassword } from "./auth.js";
import { connectDb, disconnectDb } from "./db.js";
import {
  Branch,
  Contact,
  Customer,
  CustomerUser,
  DeliveryAddress,
  InstalledMachine,
  MachineModel,
  Manufacturer,
  OrderSequence,
  Pack,
  PackRate,
  PlatformUser,
  Reagent,
  ReagentCategory,
  ReagentCompatibility,
  Tenant,
  User,
} from "./models.js";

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
      Tenant.deleteMany({}),
      User.deleteMany({}),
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
      CustomerUser.deleteMany({}),
      OrderSequence.deleteMany({}),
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

  const city = await Customer.create({
    tenantId: tenant._id,
    code: "CITY01",
    legalName: "City Path Lab",
    customerType: "Independent lab",
    gstin: "24CITYL1234F1Z5",
  });
  const metro = await Customer.create({
    tenantId: tenant._id,
    code: "METRO01",
    legalName: "Metro Hospital Lab",
    customerType: "Hospital lab",
    gstin: "27METRO1234F1Z5",
  });

  const cityBranch = await Branch.create({
    tenantId: tenant._id,
    customerId: city._id,
    name: "Main branch",
    addressLine: "22 CG Road",
    city: "Ahmedabad",
    state: "Gujarat",
    pincode: "380009",
  });
  const metroBranch = await Branch.create({
    tenantId: tenant._id,
    customerId: metro._id,
    name: "Main branch",
    addressLine: "8 Linking Road",
    city: "Mumbai",
    state: "Maharashtra",
    pincode: "400050",
  });
  await DeliveryAddress.create({
    tenantId: tenant._id,
    customerId: city._id,
    branchId: cityBranch._id,
    addressLine: "22 CG Road",
    city: "Ahmedabad",
    state: "Gujarat",
    pincode: "380009",
  });
  await DeliveryAddress.create({
    tenantId: tenant._id,
    customerId: metro._id,
    branchId: metroBranch._id,
    addressLine: "8 Linking Road",
    city: "Mumbai",
    state: "Maharashtra",
    pincode: "400050",
  });
  await Contact.create({
    tenantId: tenant._id,
    customerId: city._id,
    role: "Primary",
    name: "Asha Mehta",
    email: "citylab@example.com",
    mobile: "9876500011",
  });
  await Contact.create({
    tenantId: tenant._id,
    customerId: metro._id,
    role: "Primary",
    name: "Rohit Shah",
    email: "metro@example.com",
    mobile: "9876500012",
  });

  const cityUser = await User.create({
    tenantId: tenant._id,
    username: "citylab",
    email: "citylab@example.com",
    mobile: "9876500011",
    passwordHash,
    role: "customer",
  });
  const metroUser = await User.create({
    tenantId: tenant._id,
    username: "metrohosp",
    email: "metro@example.com",
    mobile: "9876500012",
    passwordHash,
    role: "customer",
  });
  await CustomerUser.create({ tenantId: tenant._id, userId: cityUser._id, customerId: city._id });
  await CustomerUser.create({ tenantId: tenant._id, userId: metroUser._id, customerId: metro._id });

  const sysmex = await Manufacturer.create({ tenantId: tenant._id, name: "Sysmex" });
  const mindray = await Manufacturer.create({ tenantId: tenant._id, name: "Mindray" });
  const xn = await MachineModel.create({
    tenantId: tenant._id,
    manufacturerId: sysmex._id,
    name: "XN-550",
  });
  const bc = await MachineModel.create({
    tenantId: tenant._id,
    manufacturerId: mindray._id,
    name: "BC-20s",
  });
  await InstalledMachine.create({
    tenantId: tenant._id,
    customerId: city._id,
    branchId: cityBranch._id,
    machineModelId: xn._id,
    serialNumber: "XN550-CITY-01",
    ownershipType: "Outright",
  });
  await InstalledMachine.create({
    tenantId: tenant._id,
    customerId: metro._id,
    branchId: metroBranch._id,
    machineModelId: bc._id,
    serialNumber: "BC20-METRO-01",
    ownershipType: "Reagent Rental",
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

  await ReagentCompatibility.create({ tenantId: tenant._id, machineModelId: xn._id, reagentId: diluent._id });
  await ReagentCompatibility.create({ tenantId: tenant._id, machineModelId: xn._id, reagentId: lyse._id });
  await ReagentCompatibility.create({ tenantId: tenant._id, machineModelId: xn._id, reagentId: control._id });
  await ReagentCompatibility.create({ tenantId: tenant._id, machineModelId: bc._id, reagentId: diluent._id });
  await ReagentCompatibility.create({ tenantId: tenant._id, machineModelId: bc._id, reagentId: control._id });

  await OrderSequence.create({ tenantId: tenant._id, lastNumber: 0 });

  console.log("Seed complete.");
  console.log("platform / DiagnosticIQ!2026");
  console.log("northstar.admin / DiagnosticIQ!2026");
  console.log("citylab / DiagnosticIQ!2026");
  console.log("metrohosp / DiagnosticIQ!2026");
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
