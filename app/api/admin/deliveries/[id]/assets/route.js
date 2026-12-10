import sharp from "sharp";
import { jsonError, requireSiteAdmin } from "../../../../../../lib/private-delivery";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const photoMimes = ["image/jpeg", "image/png", "image/webp"];
const videoMimes = ["video/mp4", "video/webm", "video/quicktime"];

function watermarkSvg(width, height) {
  const fontSize = Math.max(20, Math.min(42, Math.round(width / 34)));
  const tileWidth = Math.max(280, Math.round(width * 0.42));
  const tileHeight = Math.max(150, Math.round(height * 0.22));
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <defs>
      <pattern id="watermark" width="${tileWidth}" height="${tileHeight}" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)">
        <text x="0" y="${Math.round(tileHeight * 0.55)}" fill="#ffffff" fill-opacity="0.34" stroke="#111111" stroke-opacity="0.12" stroke-width="1" font-family="Arial, Helvetica, sans-serif" font-size="${fontSize}" font-weight="700" letter-spacing="2">RAMSS FOTOGRAFÍA</text>
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="url(#watermark)"/>
  </svg>`);
}

async function makeWatermarkedPreview(source) {
  const resized = await sharp(source, { failOn: "error", limitInputPixels: 100_000_000 })
    .rotate()
    .resize({ width: 2200, height: 2200, fit: "inside", withoutEnlargement: true })
    .toBuffer();
  const dimensions = await sharp(resized).metadata();
  if (!dimensions.width || !dimensions.height) throw new Error("No se pudieron leer las dimensiones de la fotografía.");
  let preview = await sharp(resized)
    .composite([{ input: watermarkSvg(dimensions.width, dimensions.height), blend: "over" }])
    .webp({ quality: 82, effort: 4 })
    .toBuffer();
  if (preview.length > 25 * 1024 * 1024) {
    preview = await sharp(resized)
      .composite([{ input: watermarkSvg(dimensions.width, dimensions.height), blend: "over" }])
      .webp({ quality: 70, effort: 4 })
      .toBuffer();
  }
  if (preview.length > 25 * 1024 * 1024) throw new Error("La previsualización generada supera el límite de 25 MB.");
  return preview;
}

export async function POST(request, context) {
  const auth = await requireSiteAdmin(request);
  if (auth.error) return jsonError(auth.error, auth.status);
  const { id } = await context.params;
  let body;
  try { body = await request.json(); } catch { return jsonError("Solicitud no válida"); }

  const kind = body.kind === "video" ? "video" : body.kind === "photo" ? "photo" : null;
  if (!kind) return jsonError("Tipo de archivo no válido.");
  const allowed = kind === "photo" ? photoMimes : videoMimes;
  if (!allowed.includes(body.original_mime)) return jsonError("Formato original no permitido.");

  const expectedSize = Number(body.original_size);
  const maxOriginal = kind === "photo" ? 50 * 1024 * 1024 : 1024 * 1024 * 1024;
  if (!Number.isSafeInteger(expectedSize) || expectedSize <= 0 || expectedSize > maxOriginal) {
    return jsonError("El tamaño del archivo original no es válido.");
  }

  const { data: gallery, error: galleryError } = await auth.admin
    .from("client_galleries").select("id").eq("id", id).maybeSingle();
  if (galleryError) return jsonError("No se pudo comprobar la galería", 500);
  if (!gallery) return jsonError("Galería no encontrada", 404);

  const bucket = auth.admin.storage.from("ramss-deliveries");
  const folder = await bucket.list(id, { limit: 1000 });
  if (folder.error) return jsonError("No se pudo verificar el almacenamiento", 500);
  const objects = new Map((folder.data || []).filter(item => item.id !== null).map(item => [id + "/" + item.name, item]));
  const originalObject = objects.get(body.original_path);
  if (!originalObject || typeof body.original_path !== "string" || !body.original_path.startsWith(id + "/")) {
    return jsonError("No se encontró el archivo original en el almacenamiento.", 409);
  }

  const metadataSize = item => Number(item.metadata?.size ?? item.metadata?.contentLength ?? NaN);
  const metadataMime = item => item.metadata?.mimetype || item.metadata?.contentType || "";
  const originalActualSize = metadataSize(originalObject);
  const originalMime = metadataMime(originalObject);
  if (!Number.isSafeInteger(originalActualSize) || originalActualSize !== expectedSize || originalActualSize > maxOriginal || originalMime !== body.original_mime) {
    await bucket.remove([body.original_path]);
    return jsonError("El original no supera la verificación de tamaño y formato. Se eliminó la carga no válida.", 415);
  }

  let watermarkMethod = "manual_preview_unverified";
  let previewMime = "";
  let previewSize = 0;

  if (kind === "photo") {
    const previewPath = body.preview_path;
    if (typeof previewPath !== "string" || !previewPath.startsWith(id + "/") || !previewPath.endsWith("-preview.webp") || previewPath === body.original_path) {
      return jsonError("Ruta de previsualización no válida.");
    }
    const download = await bucket.download(body.original_path);
    if (download.error || !download.data) return jsonError("No se pudo procesar la fotografía original.", 500);

    try {
      const source = Buffer.from(await download.data.arrayBuffer());
      const imageInfo = await sharp(source, { failOn: "error", limitInputPixels: 100_000_000 }).metadata();
      const actualMime = imageInfo.format === "jpeg" ? "image/jpeg" : imageInfo.format === "png" ? "image/png" : imageInfo.format === "webp" ? "image/webp" : "";
      if (!photoMimes.includes(actualMime) || actualMime !== originalMime) {
        await bucket.remove([body.original_path]);
        return jsonError("El contenido real de la fotografía no coincide con su formato declarado.", 415);
      }
      const previewBuffer = await makeWatermarkedPreview(source);
      const upload = await bucket.upload(previewPath, previewBuffer, {
        contentType: "image/webp", cacheControl: "0", upsert: false
      });
      if (upload.error) {
        await bucket.remove([body.original_path]);
        return jsonError("No se pudo guardar la previsualización con marca de agua.", 500);
      }
      previewMime = "image/webp";
      previewSize = previewBuffer.length;
      watermarkMethod = "server_generated_sharp";
    } catch {
      await bucket.remove([body.original_path]);
      return jsonError("No se pudo procesar la fotografía. Usa una imagen JPEG, PNG o WebP válida.", 415);
    }
  } else {
    if (!videoMimes.includes(body.original_mime) || body.preview_mime !== body.original_mime) {
      return jsonError("El vídeo original y su previsualización deben usar el mismo formato permitido.");
    }
    const previewPath = body.preview_path;
    if (typeof previewPath !== "string" || !previewPath.startsWith(id + "/") || previewPath === body.original_path) {
      return jsonError("Ruta de previsualización no válida.");
    }
    const previewObject = objects.get(previewPath);
    if (!previewObject) return jsonError("No se encontró la previsualización del vídeo.", 409);
    previewSize = metadataSize(previewObject);
    previewMime = metadataMime(previewObject);
    if (!Number.isSafeInteger(previewSize) || previewSize <= 0 || previewSize > 512 * 1024 * 1024 || previewMime !== body.preview_mime) {
      await bucket.remove([body.preview_path, body.original_path]);
      return jsonError("El vídeo de previsualización no supera la verificación de tamaño y formato.", 415);
    }
  }

  if (kind === "photo") {
    const { error } = await auth.admin.from("gallery_assets").insert({
      gallery_id: id, asset_type: "photo", title: String(body.title || "").slice(0, 160),
      original_path: body.original_path, preview_path: body.preview_path,
      mime_type: originalMime, file_size_bytes: originalActualSize,
      sort_order: Number.isSafeInteger(Number(body.sort_order)) ? Number(body.sort_order) : 0
    });
    if (error) {
      await bucket.remove([body.preview_path, body.original_path]);
      return jsonError("No se pudo registrar la fotografía", 500);
    }
  } else {
    const { data: latest, error: latestError } = await auth.admin.from("gallery_video_versions")
      .select("version_number").eq("gallery_id", id).order("version_number", { ascending: false }).limit(1).maybeSingle();
    if (latestError) return jsonError("No se pudo consultar la versión anterior", 500);
    const versionNumber = (latest?.version_number || 0) + 1;
    const { error: clearError } = await auth.admin.from("gallery_video_versions")
      .update({ is_current: false }).eq("gallery_id", id);
    if (clearError) return jsonError("No se pudo actualizar la versión actual", 500);
    const { error } = await auth.admin.from("gallery_video_versions").insert({
      gallery_id: id, version_number: versionNumber, title: String(body.title || "").slice(0, 160),
      preview_path: body.preview_path, original_path: body.original_path,
      mime_type: originalMime, file_size_bytes: originalActualSize,
      duration_seconds: body.duration_seconds ? Number(body.duration_seconds) : null,
      is_current: true, uploaded_by: auth.user.id
    });
    if (error) return jsonError("No se pudo registrar la versión de vídeo", 500);
  }

  const { error: auditError } = await auth.admin.from("gallery_audit_events").insert({
    gallery_id: id, actor_user_id: auth.user.id,
    event_type: kind === "photo" ? "photo_uploaded" : "video_version_uploaded",
    details: { kind, original_size: originalActualSize, preview_size: previewSize, watermark_method: watermarkMethod }
  });
  if (auditError) return jsonError("El archivo quedó registrado, pero falló el registro de auditoría. No repitas la carga.", 503);
  return Response.json({ ok: true, preview_mime: previewMime, watermark_method: watermarkMethod }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
