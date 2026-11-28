import React from "react";
import Link from "next/link";
import { Printer } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-hairline bg-ink text-paper">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
        <div className="md:col-span-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-sm bg-accent text-white">
              <Printer className="h-4 w-4" />
            </span>
            <span className="font-display text-lg font-bold">
              Digital Heroes Printworks
            </span>
          </div>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-paper/75">
            Subscription-free multi-division web-to-print platform. Parameter-driven
            pricing, constrained safe-zone design studio, versioned proof approvals,
            and server-side 300 DPI PDF/PNG &amp; CSV variable-data output.
          </p>
          <p className="mt-4 font-mono text-xs uppercase tracking-wider text-copper">
            § 2026 Edition · 6 Divisions · 1 Owned Platform
          </p>
        </div>

        <div>
          <h3 className="font-mono text-xs font-bold uppercase tracking-widest text-paper/60">
            Divisions
          </h3>
          <ul className="mt-3 space-y-2 text-sm text-paper/85">
            <li>
              <Link href="/studio/die-cut-vinyl-labels" className="hover:text-white">
                01 · Labels &amp; Stickers
              </Link>
            </li>
            <li>
              <Link href="/studio/tyvek-race-bibs" className="hover:text-white">
                02 · Race &amp; Event Numbers
              </Link>
            </li>
            <li>
              <Link href="/studio/downhill-mtb-number-plate" className="hover:text-white">
                03 · MTB Boards
              </Link>
            </li>
            <li>
              <Link href="/studio/self-inking-precision-stamp" className="hover:text-white">
                04 · Stamps
              </Link>
            </li>
            <li>
              <Link href="/studio/custom-acrylic-engraved-trophy" className="hover:text-white">
                05 · Trophies
              </Link>
            </li>
            <li>
              <Link href="/studio/precision-laser-cut-signage" className="hover:text-white">
                06 · Laser-Cut Work
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="font-mono text-xs font-bold uppercase tracking-widest text-paper/60">
            Portals
          </h3>
          <ul className="mt-3 space-y-2 text-sm text-paper/85">
            <li>
              <Link href="/gallery" className="hover:text-white">
                Live Work Gallery
              </Link>
            </li>
            <li>
              <Link href="/dashboard" className="hover:text-white">
                Customer Dashboard
              </Link>
            </li>
            <li>
              <Link href="/admin" className="hover:text-white">
                Admin Production Console
              </Link>
            </li>
            <li>
              <Link href="/login" className="hover:text-white">
                Sign In / Test Credentials
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
