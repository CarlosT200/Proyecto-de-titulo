import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { tomarAvisoTocado } from "../lib/rutasNotificacion";

// Al tocar una notificacion en el celular, lleva a la seccion que corresponde (multas, encomiendas...).
// El service worker anota la seccion y avisa con un mensaje. Se revisa tambien al abrir la aplicacion y al
// volver a ella, porque en el iPhone la app puede abrirse antes de que llegue ese mensaje, o abrirse
// siempre en el inicio.
export function AbrirAvisoTocado() {
  const navigate = useNavigate();

  useEffect(() => {
    let activo = true;
    const temporizadores: number[] = [];

    async function revisar() {
      const ruta = await tomarAvisoTocado();
      // "aviso" cambia en cada toque: si ya se estaba en esa seccion, se vuelve a cargar con lo nuevo.
      if (activo && ruta) navigate(ruta, { state: { aviso: Date.now() } });
    }
    function revisarAlVolver() {
      if (document.visibilityState !== "visible") return;
      revisar();
      temporizadores.push(window.setTimeout(revisar, 700), window.setTimeout(revisar, 2000));
    }
    function alRecibir(e: MessageEvent) {
      if ((e.data as { tipo?: string } | null)?.tipo === "AVISO_TOCADO") revisar();
    }

    revisarAlVolver();
    // que el celular no se quede con una version antigua del service worker
    navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => undefined);
    document.addEventListener("visibilitychange", revisarAlVolver);
    window.addEventListener("pageshow", revisarAlVolver);
    navigator.serviceWorker?.addEventListener("message", alRecibir);
    return () => {
      activo = false;
      temporizadores.forEach((t) => window.clearTimeout(t));
      document.removeEventListener("visibilitychange", revisarAlVolver);
      window.removeEventListener("pageshow", revisarAlVolver);
      navigator.serviceWorker?.removeEventListener("message", alRecibir);
    };
  }, [navigate]);

  return null;
}
