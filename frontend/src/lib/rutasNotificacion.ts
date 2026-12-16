// A que seccion lleva cada aviso. public/sw.js tiene una copia de este mapa porque el service worker no
// puede importar nada de la aplicacion; rutasNotificacion.test.ts comprueba que sean iguales.
export const RUTA_POR_ENTIDAD: Record<string, string> = {
  Incidencia: "/incidencias",
  Multa: "/multas",
  Encomienda: "/encomiendas",
  Comunicado: "/comunicados",
  AlertaSos: "/alertas-sos",
  CobroGastoComun: "/gastos-comunes",
  // aviso a la administracion: comprobante de pago por revisar
  ComprobantePago: "/gastos-comunes?vista=comprobantes",
};

// Estas secciones abren ademas el detalle (?ver=<id>).
const CON_DETALLE = ["Incidencia", "Encomienda", "CobroGastoComun"];

export function rutaDeNotificacion(entidadTipo?: string | null, entidadId?: string | null): string | null {
  const ruta = entidadTipo ? RUTA_POR_ENTIDAD[entidadTipo] : undefined;
  if (!ruta) return null;
  return entidadId && CON_DETALLE.includes(entidadTipo!) ? `${ruta}?ver=${encodeURIComponent(entidadId)}` : ruta;
}

// Donde el service worker deja anotada la seccion que se toco, y cuanto vale esa anotacion.
export const CACHE_AVISO = "habitasmart-aviso";
export const CLAVE_AVISO = "/__aviso-tocado";
const VIGENCIA_AVISO_MS = 2 * 60 * 1000;

const rutaInterna = (ruta: unknown): ruta is string => typeof ruta === "string" && /^\/(?![/\\])/.test(ruta);

// Lee (y borra) la seccion anotada por el service worker al tocar una notificacion del sistema.
export async function tomarAvisoTocado(): Promise<string | null> {
  try {
    if (!("caches" in window)) return null;
    const cache = await caches.open(CACHE_AVISO);
    const guardado = await cache.match(CLAVE_AVISO);
    if (!guardado) return null;
    await cache.delete(CLAVE_AVISO);
    const { ruta, en } = (await guardado.json()) as { ruta?: unknown; en?: unknown };
    return rutaInterna(ruta) && typeof en === "number" && Date.now() - en < VIGENCIA_AVISO_MS ? ruta : null;
  } catch {
    return null;
  }
}
