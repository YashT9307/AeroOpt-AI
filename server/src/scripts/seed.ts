
import dotenv from "dotenv";
import path from "path";

dotenv.config({
  path: path.resolve(process.cwd(), "../.env"),
});

import bcrypt from "bcryptjs";
import { connectDatabase } from "../config/database";
import {
  User,
  AircraftRecord,
  CrewRecord,
  MaintenanceRecord,
  InventoryRecord,
  DataSource,
  Notification,
} from "../models";

type DemoRole = "data_manager" | "analyst";

async function createRoleAccount(
  name: string,
  emailValue: string | undefined,
  password: string | undefined,
  role: DemoRole
) {
  if (!emailValue || !password) {
    throw new Error(
      `Set the email and password environment variables for ${role}.`
    );
  }

  const email = emailValue.toLowerCase();

  if (password.length < 12) {
    throw new Error(`${role} password must be at least 12 characters.`);
  }

  const existingUser = await User.findOne({ email });

  if (existingUser) {
    if (existingUser.role !== role) {
      throw new Error(
        `Email ${email} already belongs to another role. No changes made.`
      );
    }

    console.log(`${role} account already exists: ${email}`);
    return;
  }

  await User.create({
    name,
    email,
    passwordHash: await bcrypt.hash(password, 12),
    role,
  });

  console.log(`${role} account created: ${email}`);
}

async function seed() {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is required");
  }

  await connectDatabase(process.env.MONGODB_URI);

  // System Admin
  const adminEmail = (
    process.env.SEED_ADMIN_EMAIL ?? "admin@aeroopt.local"
  ).toLowerCase();

  const adminPassword = process.env.SEED_ADMIN_PASSWORD;

  if (!adminPassword || adminPassword.length < 12) {
    throw new Error(
      "Set SEED_ADMIN_PASSWORD to a unique password of at least 12 characters."
    );
  }

  let admin = await User.findOne({ email: adminEmail });

  if (!admin) {
    admin = await User.create({
      name: "AeroOpt Administrator",
      email: adminEmail,
      passwordHash: await bcrypt.hash(adminPassword, 12),
      role: "system_admin",
    });
  }

  // Data Manager account
  await createRoleAccount(
    "AeroOpt Data Manager",
    process.env.SEED_DATA_MANAGER_EMAIL,
    process.env.SEED_DATA_MANAGER_PASSWORD,
    "data_manager"
  );

  // Analyst account
  await createRoleAccount(
    "AeroOpt Analyst",
    process.env.SEED_ANALYST_EMAIL,
    process.env.SEED_ANALYST_PASSWORD,
    "analyst"
  );

  // Synthetic demo dataset
  const source = await DataSource.findOneAndUpdate(
    { name: "Synthetic Demo Dataset" },
    {
      $set: {
        sourceType: "json",
        description:
          "Generated synthetic records for local development only",
        status: "active",
        reliabilityScore: 0.95,
        createdBy: admin.id,
      },
    },
    { upsert: true, new: true }
  );

  if ((await AircraftRecord.countDocuments()) === 0) {
    await AircraftRecord.insertMany(
      Array.from({ length: 12 }, (_, i) => ({
        resourceCode: `SYN-AIR-${String(i + 1).padStart(3, "0")}`,
        category: ["training", "transport", "administrative"][i % 3],
        availabilityStatus:
          i % 4 === 0 ? "unavailable" : "available",
        maintenanceStatus: i % 5 === 0 ? "scheduled" : "clear",
        lastUpdatedAt: new Date(),
        sourceId: source.id,
        recordClassification: "simulated",
      }))
    );
  }

  if ((await CrewRecord.countDocuments()) === 0) {
    await CrewRecord.insertMany(
      Array.from({ length: 20 }, (_, i) => ({
        personnelCode: `SYN-STAFF-${String(i + 1).padStart(3, "0")}`,
        roleCategory: ["technical", "administrative", "support"][i % 3],
        availabilityStatus: i % 6 === 0 ? "leave" : "available",
        qualificationValid: i % 7 !== 0,
        dutyAvailable: i % 6 !== 0,
        lastUpdatedAt: new Date(),
        sourceId: source.id,
        recordClassification: "simulated",
      }))
    );
  }

  if ((await MaintenanceRecord.countDocuments()) === 0) {
    await MaintenanceRecord.insertMany(
      Array.from({ length: 15 }, (_, i) => ({
        recordCode: `SYN-MNT-${String(i + 1).padStart(3, "0")}`,
        resourceCode: `SYN-AIR-${String((i % 12) + 1).padStart(3, "0")}`,
        maintenanceCategory: [
          "routine inspection",
          "scheduled servicing",
          "documentation review",
        ][i % 3],
        status: ["planned", "in_progress", "completed", "delayed"][i % 4],
        openedAt: new Date(Date.now() - i * 86400000),
        estimatedCompletionAt: new Date(
          Date.now() + (i + 1) * 86400000
        ),
        workloadHours: 4 + (i % 6) * 2,
        sourceId: source.id,
        recordClassification: "simulated",
      }))
    );
  }

  if ((await InventoryRecord.countDocuments()) === 0) {
    await InventoryRecord.insertMany(
      Array.from({ length: 10 }, (_, i) => ({
        itemCode: `SYN-INV-${String(i + 1).padStart(3, "0")}`,
        category: [
          "safety supplies",
          "office equipment",
          "maintenance consumables",
        ][i % 3],
        availableQuantity: 30 + i * 4,
        allocatedQuantity: 5 + i,
        minimumThreshold: 25,
        unit: "units",
        lastUpdatedAt: new Date(),
        sourceId: source.id,
        recordClassification: "simulated",
      }))
    );
  }

  if ((await Notification.countDocuments()) === 0) {
    await Notification.create({
      category: "data_quality",
      severity: "info",
      title: "Synthetic dataset loaded",
      message:
        "Demo records are simulated and must not be treated as live operational information.",
    });
  }

  console.log("Seed complete.");
  console.log(`Admin: ${adminEmail}`);
  console.log(`Data Manager: ${process.env.SEED_DATA_MANAGER_EMAIL}`);
  console.log(`Analyst: ${process.env.SEED_ANALYST_EMAIL}`);

  process.exit(0);
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
