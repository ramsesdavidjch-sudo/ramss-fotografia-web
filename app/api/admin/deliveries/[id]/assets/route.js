import { jsonError, requireSiteAdmin } from "../../../../../../lib/private-delivery";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const allowed = {
  photo: ["image/jpeg", "image/png", "image/webp"],
  video: ["video/mp4", "video/webm", "video/quicktime"]
};

export async function POST(request, context) {
  const auth = await requireSiteAdmin(request);
  if (auth.error) return jsonError(auth.error, auth.status);
  const { id } = await context.params;
  let body;
  try { body = await request.json(); } catch { return jsonError("Solicitud no válida"); }

  const kind = body.kind === "video" ? "video" : body.kind === "photo" ? "photo" : null;
  if (!kind) return jsonError("Tipo de archivo no válido.");
  if (!allowed[kind].includes(body.original_mime)) return jsonError("Formato original no permitido.");
  const expectedSize = Number(body.original_size);
  const maxSize = kind === "photo" ? 50 * 1024 * 1024 : 1024 * 1024 * 1024;
  if (!Number.isSafeInteger(expectedSize) || expectedSize <= 0 || expectedSize > maxSize) {
    return jsonError("El tamaño del archivo original no es válido.");
  }

  const { data: gallery, error: galleryError } = await auth.admin
    .from("client_galleries").select("id").eq("id", id).maybeSingle();
  if (galleryError) return jsonError("No se pudo comprobar la galería", 500);
  if (!gallery) return jsonError("Galería no encontrada", 404);

  const paths = [body.preview_path, body.original_path];
  if (paths[0] === paths[1] || paths.some(path => typeof path !== "string" || !path.startsWith(id + "/"))) {
    return jsonError("Rutas de archivo no válidas.");
  }

  const bucket = auth.admin.storage.from("ramss-deliveries");
  const folder = await bucket.list(id, { limit: 1000 });
  if (folder.error) return jsonError("No se pudo verificar el almacenamiento", 500);
  const objects = new Map((folder.data || []).map(item => [id + "/" + item.name, item]));
  const previewObject = objects.get(body.preview_path);
  const originalObject = objects.get(body.original_path);
  if (!previewObject || !originalObject) return jsonError("No se encontraron ambos archivos en el almacenamiento.", 409);

  const metadataSize = item => Number(item.metadata?.size ?? item.metadata?.contentLength ?? NaN);
  const metadataMime = item => item.metadata?.mimetype || item.metadata?.contentType || "";
  const previewSize = metadataSize(previewObject);
  const originalActualSize = metadataSize(originalObject);
  const previewMime = metadataMime(previewObject);
  const originalMime = metadataMime(originalObject);
  const maxPreview = kind === "photo" ? 25 * 1024 * 1024 : 512 * 1024 * 1024;

  const metadataValid =
    Number.isSafeInteger(previewSize) && previewSize > 0 && previewSize <= maxPreview &&
    Number.isSafeInteger(originalActualSize) && originalActualSize === expectedSize &&
    allowed[kind].includes(previewMime) && allowed[kind].includes(originalMime) &&
    previewMime === body.original_mime && originalMime === body.original_mime;

  if (!metadataValid) {
    await bucket.remove(paths);
    return jsonError("Los archivos no superan la verificación de tamaño y formato. Se eliminaron las cargas no válidas.", 415);
  }

  if (kind === "photo") {
    const { error } = await auth.admin.from("gallery_assets").insert({
      gallery_id: id, asset_type: "photo", title: String(body.title || "").slice(0, 160),
      original_path: body.original_path, preview_path: body.preview_path,
      mime_type: originalMime, file_size_bytes: originalActualSize,
      sort_order: Number.isSafeInteger(Number(body.sort_order)) ? Number(body.sort_order) : 0
    });
    if (error) return jsonError("No se pudo registrar la fotografía", 500);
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
    details: { kind, original_size: originalActualSize, watermark_method: "manual_preview_unverified" }
  });
  if (auditError) return jsonError("El archivo quedó registrado, pero falló el registro de auditoría. No repitas la carga.", 503);
  return Response.json({ ok: true }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
