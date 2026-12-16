-- Desde ahora, la reserva que cancela el propio residente sale de su lista al instante. Se aplica lo mismo
-- a las que ya habia cancelado. Las que cancelo la administracion (quedan en el registro de actividad) se
-- siguen mostrando, para que el residente se entere. No se borra ningun registro.
UPDATE "reservas" AS r
SET "ocultaParaResidente" = true
WHERE r."estado" = 'CANCELADA'
  AND NOT EXISTS (
    SELECT 1 FROM "auditoria" AS a
    WHERE a."entidad" = 'Reserva' AND a."accion" = 'CANCELAR' AND a."entidadId" = r."id"
  );
