# Progreso del proyecto — RamsS Fotografía
Última actualización: 2026-12-09

## Estado general
- [x] Auditoría inicial de GitHub, Supabase y Vercel realizada.
- [ ] Auditoría completa de todas las rutas y componentes.
- [ ] Build reproducible en entorno de trabajo.
- [ ] Suite de pruebas automatizadas.
- [ ] Correcciones P0 de entregas privadas.
- [ ] Hardening de Supabase y Auth.
- [ ] Pruebas E2E en Preview.
- [ ] Revisión final de contenido y responsive.
- [ ] Publicación final y smoke tests.

## Hitos confirmados
- [x] PR #1 integrado.
- [x] PR #2 integrado.
- [x] PR #3 integrado.
- [x] PR #4 integrado.
- [x] Proyecto Supabase ramss-fotografia activo.
- [x] Buckets ramss-portfolio (público) y ramss-deliveries (privado).
- [x] Proyecto Vercel vinculado al repositorio.
- [x] Último deployment consultado READY desde main, commit e9eedce.

## Hallazgos abiertos
- [ ] PR #3 y #4 tienen objetivo duplicado (Speed Insights).
- [ ] Rama feat/private-client-delivery-platform: 27 commits ahead / 2 behind main; necesita rebase y revisión.
- [ ] Descarga en galerías con contraseña no transmite x-gallery-password desde los enlaces HTML actuales.
- [ ] Marcas de agua automáticas pendientes; el booleano watermarked no verifica el archivo.
- [ ] Validación robusta de tamaño y contenido de archivos pendiente.
- [ ] Rate limiting / anti-spam para formularios y comentarios pendiente.
- [ ] Persistencia de eventos críticos de pago/auditoría debe comprobar errores.
- [ ] Supabase Auth leaked password protection desactivada.
- [ ] Cuatro índices de claves foráneas recomendados por advisor.
- [ ] Revisar políticas permisivas redundantes.
- [ ] Dominio personalizado y smoke tests de producción sin confirmar.
- [ ] Material real de portafolio, biografía, tarifas y datos comerciales por completar.

## Evidencia
Consultar PROJECT_AUDIT.md. No se marcarán como terminadas funcionalidades solo por compilar o existir en una rama.

## Trabajo del 2026-12-09
- [x] Se creó la rama chore/project-audit-2026-12-09.
- [x] Se añadieron PROJECT_AUDIT.md y PROJECT_PROGRESS.md.
- [x] Se abrió PR #5 (documentación únicamente): https://github.com/ramsesdavidjch-sudo/ramss-fotografia-web/pull/5
- [x] CI del primer commit documental completó con éxito.
- [ ] CI del último commit documental está en cola al momento de esta actualización.
- [x] Confirmado que main tuvo un workflow CI exitoso en su último run consultado.
- [x] Confirmado que la rama de entregas privadas tuvo workflows CI exitosos en commits anteriores; esto no valida la rama actual tras rebase ni sustituye pruebas funcionales.
- [x] Vercel runtime errors: no se encontraron errores en la ventana consultada de 7 días.
- [ ] Configurar SUPABASE_SERVICE_ROLE_KEY en Vercel Preview antes de probar endpoints de entregas en Preview. Solo se observó en Production.


## Seguimiento de integración
- [x] Se integró la rama de entregas privadas sobre el HEAD actual de main en la rama temporal integration/private-delivery-on-main.
- [x] Se abrió el PR #6 como borrador; no está fusionado ni publicado en producción.
- [x] Se corrigió el flujo de descarga para enviar x-gallery-password mediante encabezado y solicitar el enlace firmado desde la API.
- [x] Se añadieron mensajes de error de descarga y estilo para los controles.
- [x] Vercel Preview compiló y quedó READY para el commit 01a8dc5.
- [x] Smoke test HTTP de la página principal en Preview respondió 200.
- [x] Smoke test de la ruta API privada confirmó el bloqueo esperado por falta de SUPABASE_SERVICE_ROLE_KEY en Preview (500 de configuración, no prueba de autenticación funcional).
- [ ] Configurar SUPABASE_SERVICE_ROLE_KEY en el entorno Preview de Vercel, sin compartir el secreto por chat.
- [ ] Repetir pruebas de acceso de cliente, contraseña, caducidad, suspensión, aprobación y descarga.
- [ ] Resolver generación/validación de marca de agua, límites de carga, rate limiting y persistencia de auditoría/pagos.
- [ ] Revisar las 2 vulnerabilidades npm reportadas por el build (1 moderada y 1 alta) antes de release.
- [ ] No fusionar hasta completar pruebas y resolver bloqueadores.
