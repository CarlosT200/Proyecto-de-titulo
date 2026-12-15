-- El residente puede quitar de SU historial una reserva o visita ya terminada. El registro no se borra:
-- la administracion y conserjeria conservan la trazabilidad.
ALTER TABLE "reservas" ADD COLUMN "ocultaParaResidente" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "visitas" ADD COLUMN "ocultaParaResidente" BOOLEAN NOT NULL DEFAULT false;
