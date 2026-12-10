import { consumePrivateRateLimit, jsonError, requireSiteAdmin } from "../../../../../../lib/private-delivery";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const photoMimes = ["image/jpeg", "image/png", "image/webp"];
const videoMimes = ["video/mp4", "video/webm", "video/quicktime"];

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

  const originalSize = Number(body.original_size);
  const maxOriginal = kind === "photo" ? 50 * 1024 * 1024 : 1024 * 1024 * 1024;
  if (!Number.isSafeInteger(originalSize) || originalSize <= 0 || originalSize > maxOriginal) {
    return jsonError(kind === "photo" ? "La fotografía original supera el límite de 50 MB." : "El vídeo original supera el límite de 1 GB.");
  }

  if (kind === "photo" && !photoMimes.includes(body.original_mime)) return jsonError("Formato de fotografía no permitido.");
  if (kind === "video") {
    if (!videoMimes.includes(body.original_mime) || body.original_mime !== body.preview_mime) {
      return jsonError("El original y la previsualización del vídeo deben usar un formato permitido e idéntico.");
    }
    const previewSize = Number(body.preview_size);
    if (!Number.isSafeInteger(previewSize) || previewSize <= 0 || previewSize > 512 * 1024 * 1024) {
      return jsonError("El vídeo de previsualización supera el límite de 512 MB.");
    }
  }

  const { data: gallery, error: galleryError } = await auth.admin
    .from("client_galleries").select("id").eq("id", id).maybeSingle();
  if (galleryError) return jsonError("No se pudo comprobar la galería", 500);
  if (!gallery) return jsonError("Galería no encontrada", 404);

  const base = id + "/" + crypto.randomUUID();
  const safeExt = value => String(value || "bin").split("/").pop().split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8) || "bin";
  const originalPath = base + "-original." + safeExt(body.original_name);
  const bucket = auth.admin.storage.from("ramss-deliveries");
  const original = await bucket.createSignedUploadUrl(originalPath, { upsert: false });
  if (original.error) return jsonError("No se pudo preparar la carga segura", 500);

  if (kind === "photo") {
    return Response.json({
      kind,
      original: { path: originalPath, token: original.data.token },
      preview_path: base + "-preview.webp"
    }, { headers: { "Cache-Control": "no-store" } });
  }

  const previewPath = base + "-preview." + safeExt(body.preview_name);
  const preview = await bucket.createSignedUploadUrl(previewPath, { upsert: false });
  if (preview.error) return jsonError("No se pudo preparar la carga de previsualización", 500);
  return Response.json({
    kind,
    original: { path: originalPath, token: original.data.token },
    preview: { path: previewPath, token: preview.data.token }
  }, { headers: { "Cache-Control": "no-store" } });
}
