import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type {
  Division,
  EmailNotificationLog,
  GalleryItem,
  OrderRecord,
  OrderStatusLog,
  Organization,
  Product,
  ProductTemplate,
  ProductionFileRecord,
  ProofAuditLog,
  ProofRevision,
  SavedDesign,
  UserProfile,
} from "@/lib/types/domain";
import {
  SEED_DIVISIONS,
  SEED_EMAIL_LOGS,
  SEED_GALLERY,
  SEED_ORDERS,
  SEED_ORGANIZATIONS,
  SEED_PRODUCTS,
  SEED_PROOF_LOGS,
  SEED_PROOFS,
  SEED_SAVED_DESIGNS,
  SEED_STATUS_LOGS,
  SEED_TEMPLATES,
  SEED_USERS,
} from "./seed";

export interface LocalUserRecord extends UserProfile {
  passwordHash: string;
}

export interface LocalDbSchema {
  organizations: Organization[];
  users: LocalUserRecord[];
  divisions: Division[];
  products: Product[];
  templates: ProductTemplate[];
  gallery: GalleryItem[];
  savedDesigns: SavedDesign[];
  orders: OrderRecord[];
  proofs: ProofRevision[];
  proofLogs: ProofAuditLog[];
  statusLogs: OrderStatusLog[];
  productionFiles: ProductionFileRecord[];
  emailLogs: EmailNotificationLog[];
}

const DATA_DIR = path.join(process.cwd(), ".local-data");
const DB_PATH = path.join(DATA_DIR, "store.json");
const FILES_DIR = path.join(DATA_DIR, "files");

let memoryFallback: LocalDbSchema | null = null;

export function hashPassword(password: string): string {
  return crypto
    .createHash("sha256")
    .update(`dh_salt_2026:${password}`)
    .digest("hex");
}

function createInitialDb(): LocalDbSchema {
  return {
    organizations: structuredClone(SEED_ORGANIZATIONS),
    users: SEED_USERS.map((u) => {
      const { password, ...profile } = u;
      return {
        ...profile,
        passwordHash: hashPassword(password),
      };
    }),
    divisions: structuredClone(SEED_DIVISIONS),
    products: structuredClone(SEED_PRODUCTS),
    templates: structuredClone(SEED_TEMPLATES),
    gallery: structuredClone(SEED_GALLERY),
    savedDesigns: structuredClone(SEED_SAVED_DESIGNS),
    orders: structuredClone(SEED_ORDERS),
    proofs: structuredClone(SEED_PROOFS),
    proofLogs: structuredClone(SEED_PROOF_LOGS),
    statusLogs: structuredClone(SEED_STATUS_LOGS),
    productionFiles: [],
    emailLogs: structuredClone(SEED_EMAIL_LOGS),
  };
}

export function readLocalDb(): LocalDbSchema {
  try {
    if (!fs.existsSync(DB_PATH)) {
      const initial = createInitialDb();
      writeLocalDb(initial);
      return initial;
    }
    const raw = fs.readFileSync(DB_PATH, "utf-8");
    return JSON.parse(raw) as LocalDbSchema;
  } catch {
    if (!memoryFallback) {
      memoryFallback = createInitialDb();
    }
    return memoryFallback;
  }
}

export function writeLocalDb(db: LocalDbSchema): void {
  memoryFallback = db;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), "utf-8");
  } catch {
    // Read-only filesystem fallback uses in-memory store
  }
}

export function writeLocalBinaryFile(
  relativeStoragePath: string,
  buffer: Buffer
): void {
  try {
    const safeRel = relativeStoragePath.replace(/^\/+/, "");
    const target = path.join(FILES_DIR, safeRel);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, buffer);
  } catch {
    // Ignore on read-only fs
  }
}

export function readLocalBinaryFile(
  relativeStoragePath: string
): Buffer | null {
  try {
    const safeRel = relativeStoragePath.replace(/^\/+/, "");
    const target = path.join(FILES_DIR, safeRel);
    if (fs.existsSync(target)) {
      return fs.readFileSync(target);
    }
    return null;
  } catch {
    return null;
  }
}

const COOKIE_SECRET =
  process.env.LOCAL_SESSION_SECRET || "dh-printworks-dev-session-2026";
export const LOCAL_SESSION_COOKIE = "dh_local_session";

export function signLocalSessionToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ userId, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", COOKIE_SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyLocalSessionToken(token: string): string | null {
  const [payload, sig] = (token || "").split(".");
  if (!payload || !sig) return null;
  const expected = crypto
    .createHmac("sha256", COOKIE_SECRET)
    .update(payload)
    .digest("base64url");
  if (sig !== expected) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf-8")
    ) as { userId: string; exp: number };
    if (parsed.exp < Date.now()) return null;
    return parsed.userId;
  } catch {
    return null;
  }
}
