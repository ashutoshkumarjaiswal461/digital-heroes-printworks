import JSZip from "jszip";
import type { OrderRecord, Product } from "@/lib/types/domain";
import { parseCsvData, makeCsvRowSlug } from "./csv";
import { generatePrintPdfBuffer } from "./pdf-generator.server";
import { generatePrintPngBuffer } from "./png-generator.server";

export interface GeneratedBundleOutput {
  folderName: string;
  zipBuffer: Buffer;
  masterPdfBuffer: Buffer;
  masterPngBuffer: Buffer;
  effectiveDpi: number;
  filesManifest: Array<{
    fileName: string;
    relativePath: string;
    fileType: "pdf" | "png" | "zip" | "csv_row_pdf" | "csv_row_png";
    rowIndex: number | null;
    sizeBytes: number;
    buffer: Buffer;
  }>;
}

/**
 * Orchestrates the server-side production package under:
 * OrderID_ProductType_Date_Output/
 *   - manifest.json
 *   - <OrderID>_print_ready.pdf
 *   - <OrderID>_print_ready_300dpi.png
 *   - rows/row-001_<slug>.pdf & .png (for CSV variable-data merge jobs)
 */
export async function buildProductionBundle(params: {
  order: OrderRecord;
  product: Product;
}): Promise<GeneratedBundleOutput> {
  const { order, product } = params;
  const folderName = order.outputFolderName;
  const zip = new JSZip();
  const root = zip.folder(folderName)!;
  const manifestList: GeneratedBundleOutput["filesManifest"] = [];

  const parsedCsv = order.design.variableDataCsv
    ? parseCsvData(order.design.variableDataCsv)
    : { headers: [], rows: [], errors: [] };

  // Cap per-row PNG generation at 50 rows per synchronous zip call so serverless stays snappy;
  // full multi-page PDF always includes all rows!
  const rows = parsedCsv.rows;

  // 1. Master multi-page or single-page Print-Ready PDF
  const masterPdfBuffer = await generatePrintPdfBuffer({
    order,
    product,
    rows: rows.length > 0 ? rows : undefined,
  });
  const masterPdfName = `${order.orderNumber}_print_ready.pdf`;
  root.file(masterPdfName, masterPdfBuffer);
  manifestList.push({
    fileName: masterPdfName,
    relativePath: `${folderName}/${masterPdfName}`,
    fileType: "pdf",
    rowIndex: null,
    sizeBytes: masterPdfBuffer.length,
    buffer: masterPdfBuffer,
  });

  // 2. Master 300 DPI Print-Ready PNG (Row 1 or standard design)
  const masterPng = generatePrintPngBuffer({
    product,
    config: order.config,
    design: order.design,
    rowData: rows[0] ?? null,
    includeMarks: false,
  });
  const masterPngName = `${order.orderNumber}_print_ready_${masterPng.effectiveDpi}dpi.png`;
  root.file(masterPngName, masterPng.buffer);
  manifestList.push({
    fileName: masterPngName,
    relativePath: `${folderName}/${masterPngName}`,
    fileType: "png",
    rowIndex: null,
    sizeBytes: masterPng.buffer.length,
    buffer: masterPng.buffer,
  });

  // 3. Per-row CSV variable-data artwork files
  if (rows.length > 0) {
    const rowsDir = root.folder("rows")!;
    const pngLimit = Math.min(rows.length, 40);

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const slug = makeCsvRowSlug(row, i);

      const rowPdf = await generatePrintPdfBuffer({
        order,
        product,
        rows: [row],
      });
      const rowPdfName = `${slug}.pdf`;
      rowsDir.file(rowPdfName, rowPdf);
      manifestList.push({
        fileName: rowPdfName,
        relativePath: `${folderName}/rows/${rowPdfName}`,
        fileType: "csv_row_pdf",
        rowIndex: i + 1,
        sizeBytes: rowPdf.length,
        buffer: rowPdf,
      });

      if (i < pngLimit) {
        const rowPng = generatePrintPngBuffer({
          product,
          config: order.config,
          design: order.design,
          rowData: row,
          includeMarks: false,
        });
        const rowPngName = `${slug}_${rowPng.effectiveDpi}dpi.png`;
        rowsDir.file(rowPngName, rowPng.buffer);
        manifestList.push({
          fileName: rowPngName,
          relativePath: `${folderName}/rows/${rowPngName}`,
          fileType: "csv_row_png",
          rowIndex: i + 1,
          sizeBytes: rowPng.buffer.length,
          buffer: rowPng.buffer,
        });
      }
    }
  }

  // 4. Production manifest.json
  const manifestJson = JSON.stringify(
    {
      orderNumber: order.orderNumber,
      outputFolderName: folderName,
      division: order.divisionSlug,
      product: order.productName,
      dimensionsMm: {
        width: order.config.widthMm,
        height: order.config.heightMm,
        bleed: product.bleedMm,
        safeMargin: product.safeMarginMm,
      },
      material: order.config.materialName,
      finish: order.config.finishName,
      quantity: order.config.quantity,
      approvedProofVersion: order.approvedProofVersion,
      effectiveDpi: masterPng.effectiveDpi,
      variableRowCount: rows.length,
      generatedAt: new Date().toISOString(),
      files: manifestList.map((f) => ({
        fileName: f.fileName,
        relativePath: f.relativePath,
        type: f.fileType,
        rowIndex: f.rowIndex,
        sizeBytes: f.sizeBytes,
      })),
    },
    null,
    2
  );
  root.file("manifest.json", manifestJson);

  const zipBuffer = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });

  return {
    folderName,
    zipBuffer,
    masterPdfBuffer,
    masterPngBuffer: masterPng.buffer,
    effectiveDpi: masterPng.effectiveDpi,
    filesManifest: manifestList,
  };
}
