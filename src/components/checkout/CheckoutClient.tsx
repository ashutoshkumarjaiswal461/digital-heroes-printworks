"use client";

import React, { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  CreditCard,
  Lock,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { ArtworkPreviewSvg } from "@/components/print/ArtworkPreviewSvg";
import { calculatePrice, formatGBP } from "@/lib/pricing/engine";
import { parseCsvData } from "@/lib/print/csv";
import type {
  DesignDocument,
  Product,
  ProductConfiguration,
  UserProfile,
} from "@/lib/types/domain";

interface CheckoutDraft {
  productId: string;
  jobTitle: string;
  config: ProductConfiguration;
  design: DesignDocument;
}

export function CheckoutClient({
  products,
  currentUser,
  stripeConfigured,
}: {
  products: Product[];
  currentUser: UserProfile | null;
  stripeConfigured: boolean;
}) {
  const router = useRouter();
  const rawDraft = useSyncExternalStore(
    () => () => {},
    () => sessionStorage.getItem("dh_checkout_draft"),
    () => "__SSR__"
  );
  const loaded = rawDraft !== "__SSR__";
  const draft = useMemo<CheckoutDraft | null>(() => {
    if (!rawDraft || rawDraft === "__SSR__") return null;
    try {
      return JSON.parse(rawDraft) as CheckoutDraft;
    } catch {
      return null;
    }
  }, [rawDraft]);
  const [recipientName, setRecipientName] = useState(
    currentUser?.fullName || ""
  );
  const [companyName, setCompanyName] = useState(
    currentUser?.companyName || ""
  );
  const [line1, setLine1] = useState("14 Foundry Yard");
  const [city, setCity] = useState("Edinburgh");
  const [postcode, setPostcode] = useState("EH1 3DG");
  const [country, setCountry] = useState("United Kingdom");
  const [paymentMethod, setPaymentMethod] = useState<"stripe" | "sandbox_pci">(
    stripeConfigured ? "stripe" : "sandbox_pci"
  );
  const [cardLast4, setCardLast4] = useState("4242 4242 4242 4242");
  const [cardExpiry, setCardExpiry] = useState("12/28");
  const [cardCvc, setCardCvc] = useState("424");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const product = useMemo(() => {
    if (!draft) return null;
    return (
      products.find(
        (p) => p.id === draft.productId || p.slug === draft.config.productSlug
      ) ?? null
    );
  }, [draft, products]);

  const pricing = useMemo(() => {
    if (!product || !draft) return null;
    return calculatePrice(product, draft.config);
  }, [product, draft]);

  const firstCsvRow = useMemo(() => {
    if (!draft?.design.variableDataCsv) return null;
    return parseCsvData(draft.design.variableDataCsv).rows[0] ?? null;
  }, [draft]);

  const csvRowCount = useMemo(() => {
    if (!draft?.design.variableDataCsv) return 0;
    return parseCsvData(draft.design.variableDataCsv).rows.length;
  }, [draft]);

  async function handleCheckoutSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft || !product) return;
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          jobTitle: draft.jobTitle,
          config: draft.config,
          design: draft.design,
          shippingAddress: {
            recipientName,
            companyName,
            line1,
            city,
            postcode,
            country,
          },
          paymentMethod,
          saveToLibrary: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Order capture failed");
        setSubmitting(false);
        return;
      }

      sessionStorage.removeItem("dh_checkout_draft");
      router.push(`/dashboard/orders/${data.order.id}?created=1`);
      router.refresh();
    } catch {
      setError("Network error submitting order");
      setSubmitting(false);
    }
  }

  if (!loaded) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 font-mono text-xs text-slate-text">
        Loading checkout session...
      </div>
    );
  }

  if (!draft || !product || !pricing) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-ink">
          No active print job in checkout
        </h1>
        <p className="mt-2 text-sm text-slate-text">
          Configure a product and finalize your artwork inside the safe-zone studio
          first.
        </p>
        <Link
          href="/studio/tyvek-race-bibs"
          className="mt-6 inline-block rounded-sm bg-accent px-5 py-3 text-sm font-bold text-white"
        >
          Open Print Studio
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-hairline pb-5">
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-accent">
          § 05 · Transactional Order Capture · No Subscription
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold text-ink">
          Complete order &amp; lock Proof v1
        </h1>
      </div>

      {!currentUser && (
        <div className="mt-6 flex flex-col justify-between gap-4 rounded-sm border border-copper bg-copper-soft p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-base font-bold text-ink">
              Sign in or register to capture this order against your account
            </h2>
            <p className="mt-1 text-xs text-slate-text">
              Your configured design ({draft.jobTitle}) is preserved in this browser
              session.
            </p>
          </div>
          <Link
            href="/login?next=/checkout"
            className="shrink-0 rounded-sm bg-ink px-4 py-2.5 text-xs font-bold text-paper hover:bg-accent"
          >
            Sign In / Register to Continue
          </Link>
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <form onSubmit={handleCheckoutSubmit} className="space-y-6 lg:col-span-7">
          {error && (
            <div className="rounded-sm border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
              {error}
            </div>
          )}

          {/* Shipping */}
          <div className="rounded-sm border border-hairline bg-surface p-6">
            <div className="flex items-center gap-2 border-b border-hairline pb-3">
              <Truck className="h-4 w-4 text-accent" />
              <h2 className="font-display text-base font-bold text-ink">
                1. Dispatch &amp; Billing Contact
              </h2>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-mono text-[10px] uppercase text-slate-text">
                  Recipient Name
                </label>
                <input
                  type="text"
                  required
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  className="mt-1 w-full rounded-sm border border-hairline bg-paper px-3 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase text-slate-text">
                  Company / Event Org
                </label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="mt-1 w-full rounded-sm border border-hairline bg-paper px-3 py-2 text-sm text-ink"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-mono text-[10px] uppercase text-slate-text">
                  Street Address
                </label>
                <input
                  type="text"
                  required
                  value={line1}
                  onChange={(e) => setLine1(e.target.value)}
                  className="mt-1 w-full rounded-sm border border-hairline bg-paper px-3 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase text-slate-text">
                  City
                </label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1 w-full rounded-sm border border-hairline bg-paper px-3 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase text-slate-text">
                  Postcode / Country
                </label>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={postcode}
                    onChange={(e) => setPostcode(e.target.value)}
                    className="rounded-sm border border-hairline bg-paper px-3 py-2 text-sm text-ink"
                  />
                  <input
                    type="text"
                    required
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="rounded-sm border border-hairline bg-paper px-3 py-2 text-sm text-ink"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Payment */}
          <div className="rounded-sm border border-hairline bg-surface p-6">
            <div className="flex items-center justify-between border-b border-hairline pb-3">
              <div className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-accent" />
                <h2 className="font-display text-base font-bold text-ink">
                  2. Transactional Payment Gateway
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-accent font-bold">
                <Lock className="h-3 w-3" />
                {stripeConfigured ? "Stripe Live/Test Key Active" : "PCI Sandbox Checkout Mode"}
              </span>
            </div>

            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setPaymentMethod("sandbox_pci")}
                className={`rounded-sm border p-3 text-left text-xs ${
                  paymentMethod === "sandbox_pci"
                    ? "border-accent bg-accent-soft/60 font-semibold text-ink"
                    : "border-hairline bg-paper text-slate-text"
                }`}
              >
                <span className="block font-bold">Integrated Test Card Gateway</span>
                <span className="mt-0.5 block text-[11px]">
                  Instant order &amp; Xero receipt capture
                </span>
              </button>
              <button
                type="button"
                disabled={!stripeConfigured}
                onClick={() => setPaymentMethod("stripe")}
                className={`rounded-sm border p-3 text-left text-xs disabled:opacity-50 ${
                  paymentMethod === "stripe"
                    ? "border-accent bg-accent-soft/60 font-semibold text-ink"
                    : "border-hairline bg-paper text-slate-text"
                }`}
              >
                <span className="block font-bold">Stripe PaymentIntent API</span>
                <span className="mt-0.5 block text-[11px]">
                  {stripeConfigured ? "Connected via STRIPE_SECRET_KEY" : "Add STRIPE_SECRET_KEY to enable"}
                </span>
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="block font-mono text-[10px] uppercase text-slate-text">
                  Card Number (Test)
                </label>
                <input
                  type="text"
                  value={cardLast4}
                  onChange={(e) => setCardLast4(e.target.value)}
                  className="mt-1 w-full rounded-sm border border-hairline bg-paper px-3 py-2 font-mono text-sm text-ink"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-mono text-[10px] uppercase text-slate-text">
                    Exp
                  </label>
                  <input
                    type="text"
                    value={cardExpiry}
                    onChange={(e) => setCardExpiry(e.target.value)}
                    className="mt-1 w-full rounded-sm border border-hairline bg-paper px-2 py-2 font-mono text-sm text-ink"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-slate-text">
                    CVC
                  </label>
                  <input
                    type="text"
                    value={cardCvc}
                    onChange={(e) => setCardCvc(e.target.value)}
                    className="mt-1 w-full rounded-sm border border-hairline bg-paper px-2 py-2 font-mono text-sm text-ink"
                  />
                </div>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={!currentUser || submitting}
            className="flex w-full items-center justify-center gap-2 rounded-sm bg-accent px-6 py-4 text-sm font-bold text-white transition hover:bg-accent-hover disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4" />
            {submitting
              ? "Capturing Order & Generating Proof v1..."
              : `Pay ${formatGBP(pricing.totalGross)} & Submit Proof v1`}
          </button>
        </form>

        {/* Right: Proof & Pricing Summary */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-sm border border-hairline bg-surface p-5">
            <div className="checker-cut-bg flex items-center justify-center rounded-sm border border-hairline p-4">
              <div className="w-full max-w-[280px]">
                <ArtworkPreviewSvg
                  product={product}
                  widthMm={draft.config.widthMm}
                  heightMm={draft.config.heightMm}
                  design={draft.design}
                  rowData={firstCsvRow}
                  showTechnicalGuides={false}
                />
              </div>
            </div>

            <h3 className="mt-4 font-display text-lg font-bold text-ink">
              {draft.jobTitle}
            </h3>
            <p className="font-mono text-xs text-slate-text">
              {product.name} · {draft.config.widthMm} × {draft.config.heightMm} mm
            </p>
            <p className="mt-1 font-mono text-xs text-slate-text">
              {draft.config.materialName} · {draft.config.finishName}
            </p>

            {csvRowCount > 0 && (
              <div className="mt-3 flex items-center gap-2 rounded-xs border border-accent/30 bg-accent-soft px-2.5 py-1.5 font-mono text-[11px] font-semibold text-accent">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {csvRowCount} Variable-Data CSV Rows Attached
              </div>
            )}

            <dl className="mt-5 space-y-2 border-t border-hairline pt-4 font-mono text-xs tabular-nums">
              <div className="flex justify-between">
                <dt className="text-slate-text">Quantity</dt>
                <dd className="font-bold text-ink">{draft.config.quantity} units</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-text">Unit Net ({pricing.discountPercent}% off)</dt>
                <dd className="text-ink">{formatGBP(pricing.discountedUnitPrice)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-text">Net Subtotal</dt>
                <dd className="text-ink">{formatGBP(pricing.netSubtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-text">VAT (20%)</dt>
                <dd className="text-ink">{formatGBP(pricing.vatAmount)}</dd>
              </div>
              <div className="flex justify-between border-t border-hairline pt-2 text-sm font-bold">
                <dt className="text-ink">Total (incl. VAT)</dt>
                <dd className="text-accent">{formatGBP(pricing.totalGross)}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
