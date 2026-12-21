
import dotenv from "dotenv";
import path from "path";
import mongoose from "mongoose";

dotenv.config({
  path: path.resolve(process.cwd(), "../.env"),
});

import { connectDatabase } from "../config/database";
import {
  User,
  Organisation,
  DataSource,
  AircraftRecord,
  CrewRecord,
  MaintenanceRecord,
  InventoryRecord,
  Notification,
} from "../models";
import { generateOperationalAlerts } from "../services/operationalAlerts";

async function seedOrganization() {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is required.");
  }

  const adminEmail = process.env.SEED_ORG_ADMIN_EMAIL?.toLowerCase().trim();

  if (!adminEmail) {
    throw new Error("SEED_ORG_ADMIN_EMAIL is required.");
  }

  await connectDatabase(process.env.MONGODB_URI);

  const aircraftIds: mongoose.Types.ObjectId[] = [];
  const crewIds: mongoose.Types.ObjectId[] = [];
  const maintenanceIds: mongoose.Types.ObjectId[] = [];
  const inventoryIds: mongoose.Types.ObjectId[] = [];

  const infoNotificationId = new mongoose.Types.ObjectId();

  let organizationId: mongoose.Types.ObjectId | undefined;
  let sourceId: mongoose.Types.ObjectId | undefined;
  let sourceCreated = false;

  const rollbackAlertKeys: string[] = [];

  try {
    // 1. Find active organisation administrator.
    const admin = await User.findOne({
      email: adminEmail,
      role: "organization_admin",
      status: "active",
    });

    if (!admin?.organizationId) {
      throw new Error("Active organisation administrator not found.");
    }

    // 2. Verify organisation status.
    const organisation = await Organisation.findOne({
      _id: admin.organizationId,
      status: "active",
    });

    if (!organisation) {
      throw new Error("Organisation is not active.");
    }

    organizationId = organisation._id;

    console.log("Organisation:", organisation.name);
    console.log("Admin:", admin.email);

    // 3. Safe preflight.
    // Preserve existing AC-004, CRW-001 and other non-demo records.
    const [
      aircraftCollision,
      crewCollision,
      maintenanceCollision,
      inventoryCollision,
      notificationCount,
    ] = await Promise.all([
      AircraftRecord.countDocuments({
        organizationId,
        resourceCode: /^ORG-AIR-/,
      }),
      CrewRecord.countDocuments({
        organizationId,
        personnelCode: /^ORG-STAFF-/,
      }),
      MaintenanceRecord.countDocuments({
        organizationId,
        recordCode: /^ORG-MNT-/,
      }),
      InventoryRecord.countDocuments({
        organizationId,
        itemCode: /^ORG-INV-/,
      }),
      Notification.countDocuments({ organizationId }),
    ]);

    if (
      aircraftCollision +
      crewCollision +
      maintenanceCollision +
      inventoryCollision +
      notificationCount > 0
    ) {
      throw new Error(
        "Demo codes already exist or organisation has notifications. Nothing was changed."
      );
    }

    // 4. Create or reuse organisation data source.
    let source = await DataSource.findOne({
      organizationId,
      name: "AeroOpt Organisation Demo Dataset",
    });

    if (!source) {
      source = await DataSource.create({
        organizationId,
        name: "AeroOpt Organisation Demo Dataset",
        sourceType: "json",
        description:
          "Synthetic demonstration records. Not live operational data.",
        status: "active",
        reliabilityScore: 0.95,
        createdBy: admin._id,
      });

      sourceCreated = true;
    }

    sourceId = source._id;

    const now = new Date();

    // 5. Prepare aircraft with tracked IDs.
    const aircraftDocs = Array.from({ length: 12 }, (_, i) => {
      const _id = new mongoose.Types.ObjectId();
      aircraftIds.push(_id);

      return {
        _id,
        organizationId,
        resourceCode: `ORG-AIR-${String(i + 1).padStart(3, "0")}`,
        category: ["training", "transport", "administrative"][i % 3],
        availabilityStatus: i === 0 ? "unavailable" : "available",
        maintenanceStatus:
          i === 1 ? "overdue" : i % 4 === 0 ? "scheduled" : "clear",
        lastUpdatedAt: now,
        createdBy: admin._id,
        sourceId: source._id,
        recordClassification: "simulated",
      };
    });

    // 6. Prepare crew.
    const crewDocs = Array.from({ length: 20 }, (_, i) => {
      const _id = new mongoose.Types.ObjectId();
      crewIds.push(_id);

      return {
        _id,
        organizationId,
        personnelCode: `ORG-STAFF-${String(i + 1).padStart(3, "0")}`,
        roleCategory: ["technical", "administrative", "support"][i % 3],
        availabilityStatus: i === 0 ? "leave" : "available",
        qualificationValid: i % 7 !== 0,
        dutyAvailable: i !== 0 && i % 6 !== 0,
        lastUpdatedAt: now,
        createdBy: admin._id,
        sourceId: source._id,
        recordClassification: "simulated",
      };
    });

    // 7. Prepare maintenance linked to new aircraft.
    const maintenanceDocs = Array.from({ length: 15 }, (_, i) => {
      const _id = new mongoose.Types.ObjectId();
      maintenanceIds.push(_id);

      const isDelayed = i === 0;
      const isOverdueDate = i === 0 || i === 1;

      return {
        _id,
        organizationId,
        recordCode: `ORG-MNT-${String(i + 1).padStart(3, "0")}`,
        resourceCode: `ORG-AIR-${String((i % 12) + 1).padStart(3, "0")}`,
        maintenanceCategory: [
          "routine inspection",
          "scheduled servicing",
          "documentation review",
        ][i % 3],
        status: isDelayed
          ? "delayed"
          : ["planned", "in_progress", "completed"][i % 3],
        openedAt: new Date(
          now.getTime() - (i + 1) * 86400000
        ),
        estimatedCompletionAt: isOverdueDate
          ? new Date(now.getTime() - 86400000)
          : new Date(now.getTime() + (i + 1) * 86400000),
        completedAt:
          i % 3 === 2 && !isDelayed ? now : undefined,
        lastUpdatedAt: now,
        workloadHours: 4 + (i % 6) * 2,
        notes: "Synthetic demonstration maintenance record.",
        createdBy: admin._id,
        sourceId: source._id,
        recordClassification: "simulated",
      };
    });

    // 8. Prepare inventory.
    const inventoryDocs = Array.from({ length: 10 }, (_, i) => {
      const _id = new mongoose.Types.ObjectId();
      inventoryIds.push(_id);

      return {
        _id,
        organizationId,
        itemCode: `ORG-INV-${String(i + 1).padStart(3, "0")}`,
        itemName: [
          "Safety Equipment",
          "Maintenance Consumables",
          "Hydraulic Supplies",
          "Electrical Components",
          "Workshop Tools",
        ][i % 5],
        storageLocation: `Store-${String((i % 3) + 1).padStart(2, "0")}`,
        category: [
          "safety supplies",
          "maintenance consumables",
          "technical components",
        ][i % 3],
        availableQuantity: i < 2 ? 5 : 30 + i * 4,
        allocatedQuantity: 5 + i,
        minimumThreshold: 25,
        unit: "units",
        lastUpdatedAt: now,
        createdBy: admin._id,
        sourceId: source._id,
        recordClassification: "simulated",
      };
    });

    // 9. Track alerts generated by these demo records.
    rollbackAlertKeys.push(
      `aircraft-unavailable-${aircraftIds[0]}`,
      `aircraft-maintenance-overdue-${aircraftIds[1]}`,
      `maintenance-delayed-${maintenanceIds[0]}`,
      `maintenance-date-overdue-${maintenanceIds[0]}`,
      `maintenance-date-overdue-${maintenanceIds[1]}`,
      `inventory-low-stock-${inventoryIds[0]}`,
      `inventory-low-stock-${inventoryIds[1]}`
    );

    // 10. Insert records.
    await AircraftRecord.insertMany(aircraftDocs);
    await CrewRecord.insertMany(crewDocs);
    await MaintenanceRecord.insertMany(maintenanceDocs);
    await InventoryRecord.insertMany(inventoryDocs);

    // 11. Create informational notification.
    await Notification.create({
      _id: infoNotificationId,
      organizationId,
      category: "data_quality",
      severity: "info",
      title: "Organisation demo dataset loaded",
      message:
        "Synthetic demonstration records were created. They are not live operational information.",
      isRead: false,
      isActive: true,
    });

    // 12. Generate operational alerts.
    await generateOperationalAlerts(String(organizationId));

    console.log("");
    console.log("Organisation seed completed successfully.");
    console.log("New aircraft: 12");
    console.log("New crew: 20");
    console.log("New maintenance: 15");
    console.log("New inventory: 10");
    console.log("Operational alerts generated.");
  } catch (error) {
    console.error("Seed failed. Starting targeted rollback...");

    if (organizationId) {
      try {
        await AircraftRecord.deleteMany({
          organizationId,
          _id: { $in: aircraftIds },
        });

        await CrewRecord.deleteMany({
          organizationId,
          _id: { $in: crewIds },
        });

        await MaintenanceRecord.deleteMany({
          organizationId,
          _id: { $in: maintenanceIds },
        });

        await InventoryRecord.deleteMany({
          organizationId,
          _id: { $in: inventoryIds },
        });

        await Notification.deleteMany({
          organizationId,
          $or: [
            { _id: infoNotificationId },
            { alertKey: { $in: rollbackAlertKeys } },
          ],
        });

        if (sourceCreated && sourceId) {
          await DataSource.deleteOne({
            _id: sourceId,
            organizationId,
          });
        }

        console.log("Targeted rollback completed.");
      } catch (rollbackError) {
        console.error(
          "Rollback error. Inspect organisation data before retrying.",
          rollbackError
        );
      }
    }

    throw error;
  } finally {
    await mongoose.disconnect();
  }
}

seedOrganization().catch((error) => {
  console.error("Organisation seed failed:", error);
  process.exitCode = 1;
});
