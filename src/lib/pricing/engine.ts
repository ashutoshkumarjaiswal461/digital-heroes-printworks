import type {
  PriceBreakdown,
  Product,
  ProductConfiguration,
} from "@/lib/types/domain";

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function clampDimensions(
  product: Product,
  widthMm: number,
  heightMm: number
): { widthMm: number; heightMm: number } {
  const clampedW = Math.min(
    product.maxWidthMm,
    Math.max(product.minWidthMm, Math.round(widthMm))
  );
  const clampedH = Math.min(
    product.maxHeightMm,
    Math.max(product.minHeightMm, Math.round(heightMm))
  );
  return { widthMm: clampedW, heightMm: clampedH };
}

export function calculatePrice(
  product: Product,
  config: Pick<
    ProductConfiguration,
    "widthMm" | "heightMm" | "materialId" | "finishId" | "quantity"
  >
): PriceBreakdown {
  const { widthMm, heightMm } = clampDimensions(
    product,
    config.widthMm,
    config.heightMm
  );
  const quantity = Math.max(1, Math.min(50000, Math.floor(config.quantity || 1)));
  const areaSqCm = roundMoney((widthMm * heightMm) / 100);

  const material =
    product.materials.find((m) => m.id === config.materialId) ??
    product.materials[0];
  const finish =
    product.finishes.find((f) => f.id === config.finishId) ??
    product.finishes[0];

  const materialMultiplier = material?.priceMultiplier ?? 1;
  const finishAddonPerUnit = finish?.addonPerUnit ?? 0;

  const baseUnitPrice = roundMoney(
    product.minUnitPrice + areaSqCm * product.ratePerSqCm
  );
  const rawUnitPrice = roundMoney(
    baseUnitPrice * materialMultiplier + finishAddonPerUnit
  );

  const sortedTiers = [...product.volumeTiers].sort(
    (a, b) => a.minQty - b.minQty
  );

  let activeTier = sortedTiers[0] ?? {
    minQty: 1,
    discountPercent: 0,
    label: "Standard",
  };
  for (const tier of sortedTiers) {
    if (quantity >= tier.minQty) {
      activeTier = tier;
    }
  }

  const nextTier = sortedTiers.find((t) => t.minQty > quantity);
  const discountPercent = activeTier.discountPercent;
  const discountedUnitPrice = roundMoney(
    rawUnitPrice * (1 - discountPercent / 100)
  );

  const setupFee = roundMoney(product.setupFee || 0);
  const netSubtotal = roundMoney(discountedUnitPrice * quantity + setupFee);
  const vatRate = product.vatRate ?? 0.2;
  const vatAmount = roundMoney(netSubtotal * vatRate);
  const totalGross = roundMoney(netSubtotal + vatAmount);

  return {
    areaSqCm,
    baseUnitPrice,
    materialMultiplier,
    finishAddonPerUnit,
    rawUnitPrice,
    discountPercent,
    discountedUnitPrice,
    setupFee,
    netSubtotal,
    vatRate,
    vatAmount,
    totalGross,
    currency: "GBP",
    nextTierHint: nextTier
      ? {
          minQty: nextTier.minQty,
          discountPercent: nextTier.discountPercent,
          unitsAway: nextTier.minQty - quantity,
        }
      : undefined,
  };
}

export function formatGBP(amount: number): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
