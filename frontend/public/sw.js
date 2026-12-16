// Service worker de HabitaSmart: solo maneja Web Push (mostrar la
// notificacion del sistema operativo y abrir la app al tocarla). No cachea
// nada ni funciona offline a proposito -- el objetivo es que llegue la
// alerta SOS (y el resto de notificaciones) aunque la pestaña este cerrada,
// no convertir esto en una PWA offline-first.

// Debe ser un archivo JS plano servido en la raiz (no puede importar nada
// del bundle de React: corre en un contexto separado del navegador). El
// mapa de rutas esta duplicado a proposito desde src/lib/rutasNotificacion.ts
// -- si se agrega una entidad nueva ahi, agregarla aca tambien (una prueba
// comprueba que ambos sean iguales).
const RUTA_POR_ENTIDAD = {
  Incidencia: "/incidencias",
  Multa: "/multas",
  Encomienda: "/encomiendas",
  Comunicado: "/comunicados",
  AlertaSos: "/alertas-sos",
  CobroGastoComun: "/gastos-comunes",
  ComprobantePago: "/gastos-comunes?vista=comprobantes",
};
const CON_DETALLE = ["Incidencia", "Encomienda", "CobroGastoComun"];

function rutaDeNotificacion(entidadTipo, entidadId) {
  const ruta = RUTA_POR_ENTIDAD[entidadTipo];
  if (!ruta) return "/";
  return entidadId && CON_DETALLE.includes(entidadTipo) ? `${ruta}?ver=${encodeURIComponent(entidadId)}` : ruta;
}

// Una version nueva de este archivo empieza a funcionar de inmediato, sin
// esperar a que se cierre la aplicacion en el celular.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// Deja anotada la seccion para que la aplicacion la abra (ver AbrirAvisoTocado.tsx). Es lo que funciona
// en todos los celulares: "navigate" falla si la ventana no esta controlada por este service worker, y
// en el iPhone la aplicacion puede abrirse siempre en el inicio.
async function anotarAviso(ruta) {
  try {
    const cache = await caches.open("habitasmart-aviso");
    await cache.put("/__aviso-tocado", new Response(JSON.stringify({ ruta, en: Date.now() })));
  } catch {
    // sin almacenamiento disponible: queda la apertura directa de mas abajo
  }
}

self.addEventListener("push", (event) => {
  let datos = {};
  try {
    datos = event.data ? event.data.json() : {};
  } catch {
    datos = { titulo: "HabitaSmart", mensaje: event.data ? event.data.text() : "" };
  }

  const titulo = datos.titulo || "HabitaSmart";
  const opciones = {
    body: datos.mensaje || "",
    icon: "/icon-192.png",
    badge: "/icon-96.png",
    data: { entidadTipo: datos.entidadTipo, entidadId: datos.entidadId },
  };

  event.waitUntil(self.registration.showNotification(titulo, opciones));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const datos = event.notification.data || {};
  const ruta = rutaDeNotificacion(datos.entidadTipo, datos.entidadId);

  event.waitUntil(
    (async () => {
      const anotado = anotarAviso(ruta);
      const ventanas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const ventana = ventanas.find((c) => c.focused) || ventanas[0];
      if (!ventana) {
        await Promise.all([anotado, self.clients.openWindow(new URL(ruta, self.location.origin).href)]);
        return;
      }
      await Promise.all([anotado, ventana.focus().catch(() => {})]);
      ventana.postMessage({ tipo: "AVISO_TOCADO" });
    })()
  );
});
