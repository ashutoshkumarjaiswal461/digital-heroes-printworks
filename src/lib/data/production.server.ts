import crypto from "node:crypto";
import {
  buildProductionBundle,
  type GeneratedBundleOutput,
} from "@/lib/print/bundle.server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import type { UserProfile } from "@/lib/types/domain";
import {
  readLocalDb,
  writeLocalBinaryFile,
  writeLocalDb,
} from "./local-store.server";
import { getOrderDetailForActor } from "./repository";

/**
 * Generates (and persists) print-ready PDF, 300 DPI PNG, and CSV row outputs
 * STRICTLY enforcing:
 *   1) Actor must be an active administrator
 *   2) Order must have productionUnlocked === true (approved proof!)
 */
export async function generateAndStoreProductionBundle(params: {
  orderId: string;
  actor: UserProfile;
}): Promise<GeneratedBundleOutput> {
  if (params.actor.role !== "admin") {
    throw new Error(
      "FORBIDDEN_ROLE: Only administrators can access production files."
    );
  }
  const detail = await getOrderDetailForActor(params.orderId, params.actor);
  if (!detail || !detail.product) {
    throw new Error("NOT_FOUND: Order or product not found");
  }
  if (!detail.order.productionUnlocked || !detail.order.approvedProofVersion) {
    throw new Error(
      "APPROVAL_GATE_LOCKED: Production files unlock only after customer proof approval."
    );
  }

  const bundle = await buildProductionBundle({
    order: detail.order,
    product: detail.product,
  });

  const now = new Date().toISOString();
  const zipRelPath = `${bundle.folderName}/${detail.order.orderNumber}_production_bundle.zip`;

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    if (admin) {
      await admin.storage
        .from("production-files")
        .upload(zipRelPath, bundle.zipBuffer, {
          contentType: "application/zip",
          upsert: true,
        });

      await admin
        .from("production_files")
        .delete()
        .eq("order_id", detail.order.id);

      const recordsToInsert = [
        {
          order_id: detail.order.id,
          proof_version: detail.order.approvedProofVersion,
          file_type: "zip",
          file_name: `${detail.order.orderNumber}_production_bundle.zip`,
          relative_path: zipRelPath,
          storage_path: zipRelPath,
          row_index: null,
          dpi: bundle.effectiveDpi,
          file_size_bytes: bundle.zipBuffer.length,
          created_at: now,
        },
        ...bundle.filesManifest.map((f) => ({
          order_id: detail.order.id,
          proof_version: detail.order.approvedProofVersion!,
          file_type: f.fileType,
          file_name: f.fileName,
          relative_path: f.relativePath,
          storage_path: f.relativePath,
          row_index: f.rowIndex,
          dpi: bundle.effectiveDpi,
          file_size_bytes: f.sizeBytes,
          created_at: now,
        })),
      ];

      await admin.from("production_files").insert(recordsToInsert);
    }
  } else {
    writeLocalBinaryFile(zipRelPath, bundle.zipBuffer);
    for (const f of bundle.filesManifest) {
      writeLocalBinaryFile(f.relativePath, f.buffer);
    }
    const db = readLocalDb();
    db.productionFiles = db.productionFiles.filter(
      (f) => f.orderId !== detail.order.id
    );
    db.productionFiles.unshift(
      {
        id: crypto.randomUUID(),
        orderId: detail.order.id,
        proofVersion: detail.order.approvedProofVersion,
        fileType: "zip",
        fileName: `${detail.order.orderNumber}_production_bundle.zip`,
        relativePath: zipRelPath,
        storagePath: zipRelPath,
        rowIndex: null,
        dpi: bundle.effectiveDpi,
        fileSizeBytes: bundle.zipBuffer.length,
        createdAt: now,
      },
      ...bundle.filesManifest.map((f) => ({
        id: crypto.randomUUID(),
        orderId: detail.order.id,
        proofVersion: detail.order.approvedProofVersion!,
        fileType: f.fileType,
        fileName: f.fileName,
        relativePath: f.relativePath,
        storagePath: f.relativePath,
        rowIndex: f.rowIndex,
        dpi: bundle.effectiveDpi,
        fileSizeBytes: f.sizeBytes,
        createdAt: now,
      }))
    );
    writeLocalDb(db);
  }

  return bundle;
}
