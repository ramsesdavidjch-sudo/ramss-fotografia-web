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
