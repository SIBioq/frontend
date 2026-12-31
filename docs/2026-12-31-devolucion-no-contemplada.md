# Devolución al paciente en movimientos no contemplados

- El diálogo es `components/protocolos/components/dialogs/unplanned-transactions-dialog.tsx`,
  con el formulario, la lista y los textos por tipo en `unplanned-*`.
- El selector Cargo / Devolución aparece sólo con `MANAGE_UNPLANNED_REFUNDS`.
- «Total después» se muestra sólo en devoluciones: con el mínimo particular, un cargo
  puede no subir el total peso por peso.
- El ingreso sólo admite cargos, y un borrador viejo pierde las devoluciones al leerse.
- Reglas, permiso y manual: `backend/docs/2026-12-31-devolucion-no-contemplada.md`.
- Pendiente: probar las pantallas en el navegador.
