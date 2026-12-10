import { consumePrivateRateLimit, jsonError, requireSiteAdmin } from "../../../../../../lib/private-delivery";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request, context) {
  const auth = await requireSiteAdmin(request);
  if (auth.error) return jsonError(auth.error, auth.status);
  const { id } = await context.params;
  const rate = await consumePrivateRateLimit(auth.admin, "admin-upload:" + auth.user.id + ":" + id, 25, 3600);
  if (rate.error) return jsonError("No se pudo validar el límite de carga. Inténtalo más tarde.", 503);
  if (!rate.allowed) return jsonError("Has alcanzado el límite de cargas para esta galería. Inténtalo más tarde.", 429);
  let body;
  try { body = await request.json(); } catch { return jsonError("Solicitud no válida"); }
  const kind = body.kind === "video" ? "video" : body.kind === "photo" ? "photo" : null;
  if (!kind) return jsonError("Tipo de archivo no válido.");
  const allowed = kind === "photo" ? ["image/jpeg", "image/png", "image/webp"] : ["video/mp4", "video/webm", "video/quicktime"];
  if (!allowed.includes(body.original_mime) || !allowed.includes(body.preview_mime)) return jsonError("Formato de archivo no permitido.");
  const originalSize = Number(body.original_size);
  const previewSize = Number(body.preview_size);
  const maxOriginal = kind === "photo" ? 50 * 1024 * 1024 : 1024 * 1024 * 1024;
  const maxPreview = kind === "photo" ? 25 * 1024 * 1024 : 512 * 1024 * 1024;
  if (!Number.isSafeInteger(originalSize) || originalSize <= 0 || originalSize > maxOriginal) {
    return jsonError(kind === "photo" ? "La fotografía original supera el límite de 50 MB." : "El vídeo original supera el límite de 1 GB.");
  }
  if (!Number.isSafeInteger(previewSize) || previewSize <= 0 || previewSize > maxPreview) {
    return jsonError(kind === "photo" ? "La previsualización supera el límite de 25 MB." : "El vídeo de previsualización supera el límite de 512 MB.");
  }
  if (body.original_mime !== body.preview_mime) return jsonError("El original y la previsualización deben usar el mismo formato.");
  const { data: gallery, error: galleryError } = await auth.admin.from("client_galleries").select("id").eq("id", id).maybeSingle();
  if (galleryError) return jsonError("No se pudo comprobar la galería", 500);
  if (!gallery) return jsonError("Galería no encontrada", 404);
  const base = id + "/" + crypto.randomUUID();
  const safeExt = value => String(value || "bin").split("/").pop().split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8) || "bin";
  const previewPath = base + "-preview." + safeExt(body.preview_name);
  const originalPath = base + "-original." + safeExt(body.original_name);
  const bucket = auth.admin.storage.from("ramss-deliveries");
  const [preview, original] = await Promise.all([
    bucket.createSignedUploadUrl(previewPath, { upsert: false }),
    bucket.createSignedUploadUrl(originalPath, { upsert: false })
  ]);
  if (preview.error || original.error) return jsonError("No se pudieron preparar las cargas seguras", 500);
  return Response.json({
    preview: { path: previewPath, token: preview.data.token },
    original: { path: originalPath, token: original.data.token }
  }, { headers: { "Cache-Control": "no-store" } });
}
