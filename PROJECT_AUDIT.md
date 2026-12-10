# Auditoría técnica — RamsS Fotografía
Fecha: 2026-12-09
Repositorio: ramsesdavidjch-sudo/ramss-fotografia-web
Rama auditada como producción: main
Estado: auditoría inicial basada en GitHub, Supabase y Vercel. No equivale todavía a pruebas E2E ni a revisión completa línea por línea.

## 1. Resumen ejecutivo
- GitHub: repositorio público, rama predeterminada main.
- Ramas observadas: main, feat/admin-completo-contacto, feat/portfolio-hibrido-cms, feat/private-client-delivery-platform y dos ramas de Speed Insights.
- PR #1 y #2 están cerrados e integrados en main.
- PR #3 y #4 están cerrados e integrados; ambos tratan Speed Insights. PR #4 declara que la integración ya existía y no necesitó cambios funcionales. No deben tratarse como dos funcionalidades distintas.
- Vercel: proyecto ramss-fotografia-web enlazado al repositorio; último despliegue consultado READY en producción desde main, commit e9eedce (27-11-2026).
- Supabase: proyecto ramss-fotografia activo y saludable, PostgreSQL 17.11, región us-east-2.
- Supabase registra tres migraciones: secure_admin_authorization_function, hybrid_portfolio_and_site_settings y private_client_delivery_and_video_review.
- Buckets: ramss-portfolio público y ramss-deliveries privado (límite configurado de 2 GiB; tipos MIME no restringidos en bucket).
- La rama de entregas privadas tiene 27 commits por delante y 2 por detrás de main. Está divergida y no debe fusionarse sin rebase/revisión y pruebas.

## 2. Estado por áreas

### Página pública — implementada parcialmente, pruebas pendientes
Existe app/page.js y consume servicios, paquetes, imágenes, proyectos y site_settings desde Supabase. Incluye secciones de inicio, portafolio, servicios, paquetes, sobre mí y contacto.
Hallazgos:
- El formulario de solicitudes inserta directamente en public.inquiries desde el navegador.
- La política SQL actual permite INSERT público con WITH CHECK (true), sin rate limiting ni protección anti-spam en servidor observada en main.
- El formulario muestra alertas básicas de error y éxito; no se ha probado el envío real en producción.
- Hay servicios fallback si la consulta no entrega filas, por lo que hay que comprobar que no se publiquen datos de ejemplo por error.
- La página aplica metadatos SEO dinámicamente en cliente; debe revisarse su salida inicial/SEO indexable.
- Debe revisarse accesibilidad, enlaces, imágenes vacías, contenido real y responsive con pruebas visuales.

### Panel administrativo — base implementada, verificación pendiente
Existe app/admin/page.js con autenticación Supabase, dashboard, gestión de fotografías/proyectos, servicios, paquetes, solicitudes y ajustes del sitio.
Hallazgos:
- Las operaciones del panel usan consultas directas desde el navegador y dependen de RLS.
- La función public.is_site_admin() es SECURITY DEFINER y consulta admin_users usando auth.uid(); esto explica que admin_users no necesite una política directa para el flujo normal. El advisor RLS Enabled No Policy es informativo en este diseño, pero se debe revisar que la función conserve search_path seguro y privilegios EXECUTE adecuados.
- El dashboard y los formularios deben probarse con una cuenta administradora real; no se ha realizado una prueba de sesión autenticada.

### Entregas privadas — implementadas solo en rama independiente
La rama feat/private-client-delivery-platform incluye portal cliente, administración de entregas, endpoints de clientes y administradores, tablas y documentación.
Hallazgos de código:
- Las rutas de cliente resuelven slug + token hasheado, comprueban contraseña, expiración y suspensión.
- Los originales se almacenan en ramss-deliveries privado; las descargas se autorizan solo si payment_status='paid' y delivery_released_at no es null.
- La aprobación audiovisual está separada del pago.
- La carga requiere que el administrador proporcione original y preview. No existe generación automática de marca de agua en el código inspeccionado.
- El endpoint de registro de assets confía en body.watermarked === true; ese booleano no demuestra que la marca de agua esté incrustada realmente.
- La interfaz solicita que se suba manualmente una previsualización marcada. Por tanto, la generación automática de marcas de agua de imagen y vídeo sigue pendiente.
- En la página de cliente, los enlaces de descarga son enlaces HTML normales y no envían el encabezado x-gallery-password. Las galerías con contraseña pueden fallar al descargar aunque la sesión de visualización se haya validado. Debe corregirse antes de producción.
- Las cargas firmadas validan MIME, pero en el código revisado no se observa validación robusta de tamaño real del archivo en servidor antes de emitir/registrar las cargas.
- Los endpoints de comentarios públicos no muestran rate limiting; añadir límites por token/IP y controles anti-abuso.
- La creación de eventos de auditoría/pago ignora algunos errores de inserción; las operaciones críticas deben ser transaccionales o comprobar y reportar esos errores.
- El cliente envía token en query string; revisar mitigación de exposición en logs, analytics y referrer.
- El código del servidor usa SUPABASE_SERVICE_ROLE_KEY en lib/private-delivery.js, exclusivamente server-side con server-only, lo cual es el patrón esperado. El archivo .env.example de main no contiene todavía variables para esta rama.

### Supabase — infraestructura activa, hardening pendiente
- RLS aparece habilitado en las tablas inspeccionadas.
- admin_users tiene RLS sin política. El diseño usa una función SECURITY DEFINER para consultar la tabla; revisar función, permisos y advisor, sin abrir lectura pública.
- El advisor reporta protección de contraseñas filtradas desactivada.
- El advisor reporta 4 claves foráneas sin índice: client_galleries.created_by, gallery_audit_events.actor_user_id, gallery_payment_events.performed_by y gallery_video_versions.uploaded_by.
- El advisor reporta múltiples políticas permisivas en varias tablas; revisar consolidación solo si se demuestra que no altera permisos.
- El advisor reporta índices sin uso; no eliminarlos basándose solo en el advisor, porque el proyecto tiene poco tráfico y esos índices pueden ser necesarios.
- ramss-deliveries no define allowed_mime_types a nivel de bucket; imponer validación MIME/tamaño en servidor y configurar límites adecuados.
- No se ejecutó ninguna migración ni se alteró el esquema durante esta auditoría.

### Vercel — publicación existente, configuración completa pendiente
- Proyecto enlazado al repo y rama main.
- Último deployment consultado: READY, producción, commit e9eedce, URL https://ramss-fotografia-5iqtlkk9f-ramss-fotografia.vercel.app.
- No se ha comprobado el funcionamiento real de formularios, autenticación, cargas, descargas o variables de entorno en producción.
- No se ha confirmado dominio personalizado.
- No se debe publicar la rama de entregas privadas hasta cerrar hallazgos críticos y probarla.

## 3. Dependencias y riesgos prioritarios
P0 — antes de cualquier release de entregas:
1. Rebase de feat/private-client-delivery-platform sobre main y resolución revisada de los 2 commits divergentes.
2. Corregir descarga con contraseña sin exponer la contraseña en URL.
3. No confiar en el booleano watermarked; automatizar procesamiento o imponer una validación de flujo verificable.
4. Validar tamaño, MIME, duración y resultado de cargas en servidor.
5. Asegurar rate limiting en comentarios, acceso a galería y formularios.
6. Comprobar autorización del servidor para todas las acciones y que un cliente no acceda a otra galería.
7. Corregir persistencia transaccional y errores de eventos de pago/auditoría.

P1 — antes de producción:
1. Pruebas automatizadas de formularios, admin, RLS, token, contraseña, caducidad, suspensión, aprobación, pago y descargas.
2. Revisar política RLS, SECURITY DEFINER y grants.
3. Activar protección de contraseñas filtradas en Supabase Auth.
4. Agregar índices faltantes tras verificar planes de consulta.
5. Revisar políticas permisivas redundantes.
6. Validar variables de entorno y secretos en Vercel.

P2 — calidad y cierre:
1. Accesibilidad, responsive, SEO y contenido real.
2. Documentación operativa y recuperación.
3. Prueba E2E en preview antes de producción.
4. Confirmar despliegue y smoke tests de producción.

## 4. Pruebas ejecutadas en esta auditoría
- Lectura de ramas y PRs mediante GitHub.
- Comparación de main con rama de entregas y ramas de Speed Insights.
- Lectura de package.json, páginas, endpoints, librerías y SQL relevantes.
- Lectura de tablas, migraciones, buckets y políticas en Supabase.
- Consulta de advisors de seguridad, rendimiento y salud.
- Consulta del último deployment de Vercel.

No ejecutadas:
- npm install / npm run build en un checkout local.
- Tests unitarios, integración o E2E.
- Login real con cuenta admin.
- Pruebas HTTP de producción.
- Pruebas reales de subida/descarga.
- Pruebas de aislamiento entre clientes.
- Procesamiento real de marca de agua.
No afirmar que estas pruebas pasaron.

## 5. Restricciones para la siguiente etapa
- No ejecutar SQL destructivo ni alterar producción sin backup y revisión.
- No publicar entregas privadas hasta resolver P0.
- Trabajar primero en una rama de integración/feature y generar Preview.
- No incluir credenciales ni secretos en commits, logs o documentación.
- Registrar evidencia de cada prueba y cada criterio de aceptación.

## 6. Configuración de entorno en Vercel (nombres únicamente; no se consultaron valores)
- Se observaron variables de conexión de Supabase para production y preview: NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY.
- SUPABASE_SERVICE_ROLE_KEY aparece configurada únicamente para production, no para preview.
- La rama de entregas privadas necesita SUPABASE_SERVICE_ROLE_KEY en runtime server-side. Por ello, su Preview no podrá ejecutar las rutas privadas hasta configurar ese secreto en Preview desde Vercel.
- No se leyeron ni mostraron valores secretos.
- Las variables de base de datos de Postgres y credenciales relacionadas no deben añadirse al frontend ni compartirse en documentación.
- Antes de habilitar preview de la rama de entregas, configurar el secreto en Preview desde el panel de Vercel y validar la protección de despliegue. No copiar el valor al chat ni a GitHub.


## 7. Actualización del 2026-12-10 — integración y hardening
- PR #6 fue fusionado a `main` (confirmado por GitHub). Esto integra la plataforma privada, pero no equivale a aprobación de producción.
- La variable `SUPABASE_SERVICE_ROLE_KEY` está presente en Vercel para Production, Preview y Development; su valor no fue leído ni expuesto.
- La rama de hardening `fix/private-delivery-hardening-2026-12-10` contiene cambios propuestos en PR #7.
- Se aplicó la migración `private_delivery_rate_limits_and_fk_indexes` en el proyecto Supabase conectado. Añade una tabla privada de límites de solicitudes, una función RPC ejecutable solo por `service_role` y cuatro índices para claves foráneas.
- La función de rate limit fue verificada con una prueba controlada (2 solicitudes permitidas, la tercera rechazada); el registro de prueba se eliminó.
- Tras la migración, el advisor dejó de reportar las cuatro claves foráneas sin índice.
- Se verificó que `anon` y `authenticated` no pueden leer la tabla de rate limit ni ejecutar la función; `service_role` sí puede ejecutarla.
- Se añadieron límites de tamaño y comprobación de metadatos de Storage antes de registrar assets. La forma de metadatos está documentada por Supabase (`size`, `mimetype`), pero falta una carga real de prueba para validar el comportamiento del bucket de este proyecto.
- Se corrigió el manejo silencioso de errores de auditoría e historial de pago. Si falla el registro posterior al cambio, la API avisa que el cambio puede haberse aplicado y que no se debe repetir.
- La marca de agua continúa siendo manual. El servidor comprueba que existe un archivo preview distinto y que su tamaño/MIME son válidos; no puede verificar visualmente que la marca esté incrustada.
- Se añadieron límites de solicitudes en base de datos a rutas privadas de cliente y operaciones administrativas.
- Se añadió un override de PostCSS a `^8.5.23` y Sharp a `^0.35.6` para resolver las versiones vulnerables conocidas en el árbol de dependencias. La verificación de npm audit y el nuevo build aún están pendientes.
- Supabase Auth mantiene desactivada la protección contra contraseñas filtradas; requiere habilitarse en Auth settings.
- Siguen pendientes las pruebas E2E de acceso/contraseña/expiración/suspensión/pago/descargas, la prueba real de carga de Storage, el contenido definitivo del sitio y la revisión responsive/SEO/accesibilidad.
- No se ha promovido ningún deployment de aplicación a producción en esta etapa.
