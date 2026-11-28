import { NextResponse } from "next/server";
import { generateAndStoreProductionBundle } from "@/lib/data/production.server";
import { getCurrentUser } from "@/lib/data/repository";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json(
      { error: "Forbidden: administrator role required for production files." },
      { status: 403 }
    );
  }

  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const format = (searchParams.get("format") || "zip").toLowerCase();
    const rowIndexParam = searchParams.get("row");

    const bundle = await generateAndStoreProductionBundle({
      orderId: id,
      actor: user,
    });

    if (format === "pdf") {
      if (rowIndexParam) {
        const idx = Number(rowIndexParam);
        const match = bundle.filesManifest.find(
          (f) => f.fileType === "csv_row_pdf" && f.rowIndex === idx
        );
        if (!match) {
          return NextResponse.json({ error: "Row PDF not found" }, { status: 404 });
        }
        return new NextResponse(new Uint8Array(match.buffer), {
          status: 200,
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename="${match.fileName}"`,
            "Cache-Control": "no-store",
          },
        });
      }

      return new NextResponse(new Uint8Array(bundle.masterPdfBuffer), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${bundle.folderName}_print_ready.pdf"`,
          "Cache-Control": "no-store",
        },
      });
    }

    if (format === "png") {
      if (rowIndexParam) {
        const idx = Number(rowIndexParam);
        const match = bundle.filesManifest.find(
          (f) => f.fileType === "csv_row_png" && f.rowIndex === idx
        );
        if (!match) {
          return NextResponse.json({ error: "Row PNG not found" }, { status: 404 });
        }
        return new NextResponse(new Uint8Array(match.buffer), {
          status: 200,
          headers: {
            "Content-Type": "image/png",
            "Content-Disposition": `attachment; filename="${match.fileName}"`,
            "Cache-Control": "no-store",
          },
        });
      }

      return new NextResponse(new Uint8Array(bundle.masterPngBuffer), {
        status: 200,
        headers: {
          "Content-Type": "image/png",
          "Content-Disposition": `attachment; filename="${bundle.folderName}_${bundle.effectiveDpi}dpi.png"`,
          "Cache-Control": "no-store",
        },
      });
    }

    // Default: Complete OrderID_ProductType_Date_Output ZIP package
    return new NextResponse(new Uint8Array(bundle.zipBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${bundle.folderName}.zip"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Production generation failed";
    const status = msg.startsWith("APPROVAL_GATE_LOCKED")
      ? 403
      : msg.startsWith("FORBIDDEN")
        ? 403
        : msg.startsWith("NOT_FOUND")
          ? 404
          : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  try {
    const { id } = await context.params;
    const bundle = await generateAndStoreProductionBundle({
      orderId: id,
      actor: user,
    });
    return NextResponse.json({
      folderName: bundle.folderName,
      effectiveDpi: bundle.effectiveDpi,
      zipSizeBytes: bundle.zipBuffer.length,
      files: bundle.filesManifest.map((f) => ({
        fileName: f.fileName,
        relativePath: f.relativePath,
        fileType: f.fileType,
        rowIndex: f.rowIndex,
        sizeBytes: f.sizeBytes,
      })),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Production generation failed";
    const status = msg.startsWith("APPROVAL_GATE_LOCKED") ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
