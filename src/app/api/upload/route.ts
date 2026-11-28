import { NextResponse } from "next/server";
import { getCurrentUser, storeCustomerUploadedFile } from "@/lib/data/repository";

const ALLOWED_EXTENSIONS = new Set(["pdf", "svg", "ai", "png", "jpg", "jpeg"]);
const MAX_UPLOAD_BYTES = 12 * 1024 * 1024; // 12MB

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Sign in required to upload artwork" },
      { status: 401 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const targetWidthMm = Number(formData.get("widthMm") || "100");
    const naturalWidthPx = Number(formData.get("naturalWidthPx") || "0");
    const naturalHeightPx = Number(formData.get("naturalHeightPx") || "0");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "File exceeds 12MB upload limit" },
        { status: 400 }
      );
    }

    const ext = (file.name.split(".").pop() || "").toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return NextResponse.json(
        {
          error:
            "Unsupported format. Accepted formats: PDF, SVG, AI, PNG (and JPG logos).",
        },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const storagePath = await storeCustomerUploadedFile({
      userId: user.id,
      fileName: file.name,
      mimeType: file.type || "application/octet-stream",
      buffer,
    });

    const normalizedType =
      ext === "pdf"
        ? "PDF"
        : ext === "svg"
          ? "SVG"
          : ext === "ai"
            ? "AI"
            : "PNG";

    let previewDataUrl: string | undefined;
    if (ext === "png" || ext === "jpg" || ext === "jpeg") {
      const mime = ext === "png" ? "image/png" : "image/jpeg";
      previewDataUrl = `data:${mime};base64,${buffer.toString("base64")}`;
    } else if (ext === "svg") {
      previewDataUrl = `data:image/svg+xml;base64,${buffer.toString("base64")}`;
    }

    const estimatedDpi =
      naturalWidthPx > 0 && targetWidthMm > 0
        ? Math.round((naturalWidthPx / targetWidthMm) * 25.4)
        : normalizedType === "PNG"
          ? 300
          : undefined;

    return NextResponse.json({
      upload: {
        fileName: file.name,
        fileType: normalizedType,
        mimeType: file.type || "application/octet-stream",
        fileSizeBytes: file.size,
        storagePath,
        previewDataUrl,
        naturalWidthPx: naturalWidthPx || undefined,
        naturalHeightPx: naturalHeightPx || undefined,
        estimatedDpi,
        fitMode: "fit_safe" as const,
      },
    });
  } catch (err) {
    console.error("Upload error:", err);
    return NextResponse.json({ error: "File upload failed" }, { status: 500 });
  }
}
