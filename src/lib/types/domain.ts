export type UserRole = "customer" | "admin";

export type OrderPipelineStatus =
  | "QUOTE"
  | "ORDER"
  | "ARTWORK"
  | "PROOF"
  | "PRODUCTION"
  | "COMPLETED";

export const ORDER_PIPELINE_STAGES: OrderPipelineStatus[] = [
  "QUOTE",
  "ORDER",
  "ARTWORK",
  "PROOF",
  "PRODUCTION",
  "COMPLETED",
];

export type ProofStatus =
  | "pending_review"
  | "changes_requested"
  | "approved"
  | "superseded";

export type Orientation = "landscape" | "portrait" | "square";

export type PrintFontFamily =
  | "Space Grotesk"
  | "Inter"
  | "JetBrains Mono"
  | "Instrument Serif";

export interface Organization {
  id: string;
  name: string;
  billingEmail: string;
  vatNumber?: string;
  accountCode: string;
  discountBonusPercent: number;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  companyName?: string;
  vatNumber?: string;
  phone?: string;
  organizationId?: string | null;
  status: "active" | "suspended";
  createdAt: string;
}

export interface Division {
  id: string;
  slug: string;
  name: string;
  code: string;
  tagline: string;
  description: string;
  leadTimeDays: string;
  accentHex: string;
  sortOrder: number;
  isActive: boolean;
}

export interface MaterialOption {
  id: string;
  name: string;
  spec: string;
  thicknessMm: number;
  priceMultiplier: number;
  swatchHex: string;
  recommendedFor?: string;
}

export interface FinishOption {
  id: string;
  name: string;
  description: string;
  addonPerUnit: number;
}

export interface VolumeTier {
  minQty: number;
  discountPercent: number;
  label: string;
}

export interface SizePreset {
  label: string;
  widthMm: number;
  heightMm: number;
}

export interface CutoutZone {
  id: string;
  label: string;
  shape: "circle" | "rect";
  /** Position in mm relative to trimmed canvas top-left */
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
}

export interface Product {
  id: string;
  divisionId: string;
  divisionSlug: string;
  slug: string;
  name: string;
  summary: string;
  minWidthMm: number;
  maxWidthMm: number;
  minHeightMm: number;
  maxHeightMm: number;
  defaultWidthMm: number;
  defaultHeightMm: number;
  bleedMm: number;
  safeMarginMm: number;
  dpiTarget: number;
  minUnitPrice: number;
  ratePerSqCm: number;
  setupFee: number;
  vatRate: number;
  supportsVariableData: boolean;
  supportsUpload: boolean;
  cutoutZones: CutoutZone[];
  presetSizes: SizePreset[];
  volumeTiers: VolumeTier[];
  materials: MaterialOption[];
  finishes: FinishOption[];
  isActive: boolean;
}

export interface PlaceholderFittingRule {
  shrinkToFit: boolean;
  minFontSizePt: number;
  maxFontSizePt: number;
  minTrackingEm: number;
  maxTrackingEm: number;
}

export interface BaseDesignElement {
  id: string;
  name: string;
  /** Left edge in mm on the trimmed print area */
  xMm: number;
  /** Top edge in mm on the trimmed print area */
  yMm: number;
  widthMm: number;
  heightMm: number;
  rotationDeg: number;
  opacity: number;
  locked?: boolean;
}

export interface TextDesignElement extends BaseDesignElement {
  type: "text";
  text: string;
  placeholderKey?: string;
  fontFamily: PrintFontFamily;
  fontWeight: 400 | 700;
  fontStyle: "normal" | "italic";
  fontSizePt: number;
  letterSpacingEm: number;
  color: string;
  textAlign: "left" | "center" | "right";
  fitting: PlaceholderFittingRule;
}

export interface ShapeDesignElement extends BaseDesignElement {
  type: "rect" | "circle" | "badge";
  fill: string;
  stroke: string;
  strokeWidthMm: number;
  cornerRadiusMm?: number;
  label?: string;
  labelColor?: string;
}

export interface ImageDesignElement extends BaseDesignElement {
  type: "image";
  /** Base64 data URL or uploaded asset reference */
  src: string;
  fileName: string;
  naturalWidthPx?: number;
  naturalHeightPx?: number;
  fitMode: "contain" | "cover";
}

export type DesignElement =
  | TextDesignElement
  | ShapeDesignElement
  | ImageDesignElement;

export interface UploadedArtworkMeta {
  fileName: string;
  fileType: "PDF" | "SVG" | "AI" | "PNG";
  mimeType: string;
  fileSizeBytes: number;
  storagePath: string;
  previewDataUrl?: string;
  naturalWidthPx?: number;
  naturalHeightPx?: number;
  estimatedDpi?: number;
  fitMode: "fit_safe" | "fill_bleed";
}

export interface DesignDocument {
  version: 1;
  mode: "designer" | "upload";
  backgroundColor: string;
  elements: DesignElement[];
  uploadedArtwork?: UploadedArtworkMeta | null;
  variableDataCsv?: string;
  variableDataPreviewRow?: number;
}

export interface ProductTemplate {
  id: string;
  productId: string;
  divisionSlug: string;
  name: string;
  description: string;
  defaultWidthMm: number;
  defaultHeightMm: number;
  backgroundColor: string;
  elements: DesignElement[];
  sampleCsv?: string;
  isActive: boolean;
}

export interface GalleryItem {
  id: string;
  divisionSlug: string;
  productSlug: string;
  title: string;
  clientLabel: string;
  dimensionsLabel: string;
  widthMm: number;
  heightMm: number;
  materialLabel: string;
  finishLabel: string;
  quantityLabel: string;
  specHighlight: string;
  accentColor: string;
  previewElements: DesignElement[];
  backgroundColor: string;
}

export interface ProductConfiguration {
  productId: string;
  productSlug: string;
  divisionSlug: string;
  widthMm: number;
  heightMm: number;
  orientation: Orientation;
  materialId: string;
  materialName: string;
  finishId: string;
  finishName: string;
  quantity: number;
}

export interface PriceBreakdown {
  areaSqCm: number;
  baseUnitPrice: number;
  materialMultiplier: number;
  finishAddonPerUnit: number;
  rawUnitPrice: number;
  discountPercent: number;
  discountedUnitPrice: number;
  setupFee: number;
  netSubtotal: number;
  vatRate: number;
  vatAmount: number;
  totalGross: number;
  currency: "GBP";
  nextTierHint?: {
    minQty: number;
    discountPercent: number;
    unitsAway: number;
  };
}

export interface PreflightCheck {
  key: "safe_zone" | "cutout_clearance" | "font_fitting" | "resolution_bleed";
  label: string;
  passed: boolean;
  points: number;
  maxPoints: number;
  detail: string;
}

export interface PreflightReport {
  score: number;
  status: "READY" | "WARNING" | "BLOCKED";
  checks: PreflightCheck[];
  clampedCount: number;
}

export interface SavedDesign {
  id: string;
  userId: string;
  productId: string;
  productName: string;
  divisionSlug: string;
  templateId?: string | null;
  title: string;
  config: ProductConfiguration;
  design: DesignDocument;
  preflightScore: number;
  preflightReport: PreflightReport;
  previewSvg: string;
  createdAt: string;
  updatedAt: string;
}

export interface ShippingAddress {
  recipientName: string;
  companyName?: string;
  line1: string;
  line2?: string;
  city: string;
  postcode: string;
  country: string;
}

export interface XeroLineItem {
  Description: string;
  Quantity: number;
  UnitAmount: number;
  AccountCode: string;
  TaxType: string;
  LineAmount: number;
}

export interface XeroInvoicePayload {
  Type: "ACCREC";
  InvoiceNumber: string;
  Contact: {
    Name: string;
    EmailAddress: string;
    TaxNumber?: string;
  };
  Date: string;
  DueDate: string;
  LineAmountTypes: "Inclusive" | "Exclusive";
  CurrencyCode: string;
  Reference: string;
  Status: "AUTHORISED" | "PAID";
  LineItems: XeroLineItem[];
  SubTotal: number;
  TotalTax: number;
  Total: number;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  userId: string;
  customerEmail: string;
  customerName: string;
  organizationId?: string | null;
  productId: string;
  productName: string;
  divisionSlug: string;
  jobTitle: string;
  status: OrderPipelineStatus;
  paymentStatus: "unpaid" | "paid" | "refunded";
  paymentProvider: "stripe" | "sandbox_pci";
  paymentIntentId: string;
  config: ProductConfiguration;
  design: DesignDocument;
  pricing: PriceBreakdown;
  preflightReport: PreflightReport;
  variableRowCount: number;
  shippingAddress: ShippingAddress;
  xeroPayload: XeroInvoicePayload;
  xeroSyncStatus: "ready" | "exported";
  productionUnlocked: boolean;
  approvedProofVersion: number | null;
  latestProofVersion: number;
  outputFolderName: string;
  sourceOrderId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProofRevision {
  id: string;
  orderId: string;
  version: number;
  status: ProofStatus;
  design: DesignDocument;
  config: ProductConfiguration;
  previewSvg: string;
  preflightScore: number;
  createdByUserId: string;
  createdByName: string;
  createdAt: string;
}

export interface ProofAuditLog {
  id: string;
  proofId: string;
  orderId: string;
  version: number;
  action: "submitted" | "approved" | "changes_requested";
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  comment?: string;
  createdAt: string;
}

export interface OrderStatusLog {
  id: string;
  orderId: string;
  fromStatus: OrderPipelineStatus | null;
  toStatus: OrderPipelineStatus;
  actorId: string;
  actorName: string;
  note?: string;
  createdAt: string;
}

export interface ProductionFileRecord {
  id: string;
  orderId: string;
  proofVersion: number;
  fileType: "pdf" | "png" | "zip" | "csv_row_pdf" | "csv_row_png";
  fileName: string;
  relativePath: string;
  storagePath: string;
  rowIndex?: number | null;
  dpi: number;
  fileSizeBytes: number;
  createdAt: string;
}

export interface EmailNotificationLog {
  id: string;
  orderId?: string | null;
  recipientEmail: string;
  eventType:
    | "order_confirmed"
    | "proof_ready"
    | "proof_approved"
    | "changes_requested"
    | "pipeline_updated"
    | "order_completed";
  subject: string;
  bodyPreview: string;
  status: "sent" | "logged_sandbox" | "failed";
  createdAt: string;
}
