import { roundMoney } from "@/lib/pricing/engine";
import type {
  OrderRecord,
  PriceBreakdown,
  ProductConfiguration,
  UserProfile,
  XeroInvoicePayload,
} from "@/lib/types/domain";

export function buildXeroInvoicePayload(params: {
  orderNumber: string;
  user: Pick<UserProfile, "fullName" | "email" | "companyName" | "vatNumber">;
  productName: string;
  config: ProductConfiguration;
  pricing: PriceBreakdown;
  dateIso?: string;
}): XeroInvoicePayload {
  const dateStr = (params.dateIso || new Date().toISOString()).slice(0, 10);
  const contactName = params.user.companyName
    ? `${params.user.fullName} (${params.user.companyName})`
    : params.user.fullName || params.user.email;

  const lineItems: XeroInvoicePayload["LineItems"] = [
    {
      Description: `${params.productName} (${params.config.widthMm}x${params.config.heightMm}mm, ${params.config.materialName}, ${params.config.finishName})`,
      Quantity: params.config.quantity,
      UnitAmount: params.pricing.discountedUnitPrice,
      AccountCode: "200",
      TaxType: "OUTPUT2",
      LineAmount: roundMoney(
        params.pricing.discountedUnitPrice * params.config.quantity
      ),
    },
  ];

  if (params.pricing.setupFee > 0) {
    lineItems.push({
      Description: "Prepress Setup & Calibration",
      Quantity: 1,
      UnitAmount: params.pricing.setupFee,
      AccountCode: "200",
      TaxType: "OUTPUT2",
      LineAmount: params.pricing.setupFee,
    });
  }

  return {
    Type: "ACCREC",
    InvoiceNumber: `INV-${params.orderNumber}`,
    Contact: {
      Name: contactName,
      EmailAddress: params.user.email,
      TaxNumber: params.user.vatNumber || undefined,
    },
    Date: dateStr,
    DueDate: dateStr,
    LineAmountTypes: "Exclusive",
    CurrencyCode: params.pricing.currency,
    Reference: params.orderNumber,
    Status: "PAID",
    LineItems: lineItems,
    SubTotal: params.pricing.netSubtotal,
    TotalTax: params.pricing.vatAmount,
    Total: params.pricing.totalGross,
  };
}

function escapeCsvCell(val: string | number | undefined): string {
  const s = String(val ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportOrdersToXeroCsv(orders: OrderRecord[]): string {
  const headers = [
    "ContactName",
    "EmailAddress",
    "InvoiceNumber",
    "Reference",
    "InvoiceDate",
    "DueDate",
    "Description",
    "Quantity",
    "UnitAmount",
    "AccountCode",
    "TaxType",
    "TaxAmount",
    "Total",
    "Currency",
  ];

  const lines = [headers.join(",")];
  for (const order of orders) {
    const x = order.xeroPayload;
    for (const item of x.LineItems) {
      lines.push(
        [
          x.Contact.Name,
          x.Contact.EmailAddress,
          x.InvoiceNumber,
          x.Reference,
          x.Date,
          x.DueDate,
          item.Description,
          item.Quantity,
          item.UnitAmount.toFixed(2),
          item.AccountCode,
          item.TaxType,
          x.TotalTax.toFixed(2),
          x.Total.toFixed(2),
          x.CurrencyCode,
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }
  }

  return lines.join("\n");
}
