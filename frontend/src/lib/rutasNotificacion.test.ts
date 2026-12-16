import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CACHE_AVISO, CLAVE_AVISO, RUTA_POR_ENTIDAD, rutaDeNotificacion, tomarAvisoTocado } from "./rutasNotificacion";

type Manejador = (evento: unknown) => void;
type Ventana = { focused: boolean; focus: () => Promise<void>; postMessage: (m: unknown) => void };

// Carga public/sw.js con un entorno de mentira y devuelve lo que expone.
function cargarSw(ventanas: Ventana[]) {
  const manejadores: Record<string, Manejador> = {};
  const guardado = new Map<string, string>();
  const self = {
    location: { origin: "https://ejemplo.test" },
    skipWaiting: vi.fn(),
    registration: { showNotification: vi.fn() },
    clients: { claim: vi.fn(), matchAll: vi.fn().mockResolvedValue(ventanas), openWindow: vi.fn().mockResolvedValue(null) },
    addEventListener: (tipo: string, fn: Manejador) => (manejadores[tipo] = fn),
  };
  const caches = { open: vi.fn(async () => ({ put: async (k: string, r: Response) => void guardado.set(k, await r.text()) })) };
  const codigo = readFileSync("public/sw.js", "utf8");
  const { mapa, ruta } = new Function("self", "caches", `${codigo}; return { mapa: RUTA_POR_ENTIDAD, ruta: rutaDeNotificacion };`)(self, caches);
  async function tocar(data: unknown) {
    let espera: Promise<unknown> = Promise.resolve();
    manejadores.notificationclick({ notification: { close: vi.fn(), data }, waitUntil: (p: Promise<unknown>) => (espera = p) });
    await espera;
  }
  return { mapa, ruta, self, caches, guardado, tocar };
}

describe("rutas de las notificaciones", () => {
  it("el service worker lleva a las mismas secciones que la aplicación", () => {
    const { mapa, ruta } = cargarSw([]);
    expect(mapa).toEqual(RUTA_POR_ENTIDAD);
    for (const tipo of Object.keys(RUTA_POR_ENTIDAD)) expect(ruta(tipo, "id-1")).toBe(rutaDeNotificacion(tipo, "id-1"));
    expect(ruta("Multa", "id-1")).toBe("/multas");
    expect(ruta(undefined)).toBe("/");
  });

  it("con la aplicación cerrada se abre en la sección, y además queda anotada", async () => {
    const sw = cargarSw([]);
    await sw.tocar({ entidadTipo: "Multa", entidadId: "m-1" });
    expect(sw.self.clients.openWindow).toHaveBeenCalledWith("https://ejemplo.test/multas");
    expect(sw.caches.open).toHaveBeenCalledWith(CACHE_AVISO);
    expect(JSON.parse(sw.guardado.get(CLAVE_AVISO)!).ruta).toBe("/multas");
  });

  it("con la aplicación abierta la trae al frente y le avisa, aunque el celular rechace el foco", async () => {
    const ventana = { focused: false, focus: vi.fn().mockRejectedValue(new Error("sin permiso")), postMessage: vi.fn() };
    const sw = cargarSw([ventana]);
    await sw.tocar({ entidadTipo: "Encomienda", entidadId: "e-1" });
    expect(ventana.postMessage).toHaveBeenCalledWith({ tipo: "AVISO_TOCADO" });
    expect(JSON.parse(sw.guardado.get(CLAVE_AVISO)!).ruta).toBe("/encomiendas?ver=e-1");
    expect(sw.self.clients.openWindow).not.toHaveBeenCalled();
  });
});

describe("tomarAvisoTocado", () => {
  afterEach(() => vi.unstubAllGlobals());

  function conAviso(contenido: unknown) {
    let valor: unknown = contenido;
    vi.stubGlobal("caches", {
      open: async () => ({
        match: async () => {
          const leido = valor;
          return leido ? { json: async () => leido } : undefined;
        },
        delete: async () => void (valor = undefined),
      }),
    });
  }

  it("devuelve la sección una sola vez", async () => {
    conAviso({ ruta: "/multas", en: Date.now() });
    expect(await tomarAvisoTocado()).toBe("/multas");
    expect(await tomarAvisoTocado()).toBeNull();
  });

  it("ignora un aviso viejo o una dirección externa", async () => {
    conAviso({ ruta: "/multas", en: Date.now() - 10 * 60 * 1000 });
    expect(await tomarAvisoTocado()).toBeNull();
    conAviso({ ruta: "//otro-sitio.test", en: Date.now() });
    expect(await tomarAvisoTocado()).toBeNull();
  });
});
