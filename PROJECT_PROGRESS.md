# Progreso del proyecto — RamsS Fotografía
Última actualización: 2026-12-10

## Estado general
- [x] Auditoría inicial de GitHub, Supabase y Vercel.
- [x] Integración de la plataforma de entregas privadas en `main` (PR #6).
- [x] Configuración de `SUPABASE_SERVICE_ROLE_KEY` en Production, Preview y Development de Vercel (solo se verificaron los ámbitos; nunca se leyó el valor).
- [x] Preview de la rama de integración compilada y READY.
- [x] Rama separada de hardening creada para corregir validaciones de carga y persistencia de auditoría.
- [ ] Validación funcional real de acceso privado, contraseñas, caducidad, suspensión, pagos y descargas.
- [ ] Procesamiento automático y verificable de marcas de agua.
- [x] Rate limiting distribuido en base de datos para accesos a galerías, comentarios, aprobaciones, descargas, creación de galerías y cargas administrativas (límites por ventana).
- [ ] Pruebas E2E de administración y aislamiento entre clientes.
- [ ] Hardening de Supabase Auth y revisión de políticas.
- [ ] Verificar que los overrides de PostCSS (>=8.5.23) y Sharp (>=0.35.6) eliminan los hallazgos de npm audit en el nuevo build.
- [ ] Revisión final de contenido real, SEO, accesibilidad y responsive.
- [ ] Publicación final y smoke tests de producción.

## Hitos confirmados
- [x] PR #5 integrado (auditoría/documentación).
- [x] PR #6 integrado: https://github.com/ramsesdavidjch-sudo/ramss-fotografia-web/pull/6
- [x] Proyecto Supabase `ramss-fotografia` activo.
- [x] Buckets `ramss-portfolio` (público) y `ramss-deliveries` (privado).
- [x] Proyecto Vercel vinculado al repositorio.
- [x] `SUPABASE_SERVICE_ROLE_KEY` presente en los tres ámbitos de Vercel; no se consultó ni expuso el secreto.
- [x] Deployment Preview del commit `455fcd8` alcanzó READY. Build correcto; mostró warnings de Autoprefixer y 2 hallazgos de npm audit (1 moderado, 1 alto).
- [ ] El acceso real a endpoints privados aún no está verificado mediante una sesión/galería de prueba.
- [ ] No se ha hecho despliegue ni promoción a producción desde esta actualización.

## Hardening en curso — rama `fix/private-delivery-hardening-2026-12-10`
- [x] Añadidos límites de tamaño declarados para carga: fotos originales 50 MB, previews de foto 25 MB; vídeos originales 1 GB, previews de vídeo 512 MB.
- [x] La API de registro verifica metadatos de Storage (tamaño y MIME) antes de registrar los archivos; elimina cargas que no superan las comprobaciones.
- [x] Corregido manejo silencioso de errores de auditoría en cargas, comentarios, aprobaciones y descargas.
- [x] Corregido manejo silencioso de errores de auditoría e historial de pago/entrega en acciones administrativas.
- [x] La interfaz administrativa envía tamaños de archivos para su validación.\n- [x] Migración Supabase `private_delivery_rate_limits_and_fk_indexes` aplicada y registrada.\n- [x] Probada la función de rate limit: permitió 2 solicitudes, bloqueó la 3.ª y se limpió la fila de prueba.\n- [x] Verificado que `service_role` puede ejecutar la función y que las advertencias de claves foráneas sin índice desaparecieron.\n- [x] Añadidos overrides de dependencias para PostCSS `^8.5.23` y Sharp `^0.35.6`; falta comprobar el resultado con npm audit en CI/Preview.
- [ ] Confirmar compatibilidad de los metadatos devueltos por Storage mediante una carga de prueba real.
- [ ] Verificar la compilación Preview de esta rama y confirmar npm audit sin hallazgos.
- [ ] Abrir PR #7 y revisar sus checks antes de integrar.

## Hallazgos Supabase vigentes
- [ ] Protección contra contraseñas filtradas desactivada (requiere activación en Auth settings).
- [x] Añadidos los 4 índices faltantes para claves foráneas de la plataforma privada.
- [ ] 19 advertencias de múltiples políticas permisivas en tablas existentes; revisar cuidadosamente, sin eliminar políticas sin probar el modelo de acceso.
- [ ] `admin_users` tiene RLS sin política directa; no abrir acceso público. El flujo usa una función SECURITY DEFINER y requiere revisar grants/search_path.
- [ ] Índices sin uso: no eliminar en este momento; el proyecto tiene poco tráfico.

## Restricciones de release
- No habilitar producción para entregas privadas hasta cerrar los bloqueadores P0 y completar pruebas con datos ficticios.
- No ejecutar cambios destructivos ni migraciones de esquema en producción sin backup y revisión.
- Nunca exponer `SUPABASE_SERVICE_ROLE_KEY`, claves secretas, contraseñas de galerías ni tokens de cliente en logs o repositorio.
- La previsualización con marca de agua se carga manualmente: todavía no existe un pipeline automático que aplique/verifique la marca en imágenes y vídeos. El servidor comprueba tamaño/MIME y la existencia de archivos distintos, pero no puede demostrar que la marca esté incrustada.
- El build correcto no demuestra que autenticación, permisos, pagos, descargas o aislamiento funcionen de extremo a extremo.
