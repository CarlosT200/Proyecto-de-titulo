import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useAnimationControls } from "framer-motion";
import clsx from "clsx";
import { Bell, CaretRight, Checks, Trash, X } from "@phosphor-icons/react";
import { estiloNotificacion, tituloSinEmoji } from "../lib/notificacionesVisual";
import { haceCuanto } from "../lib/tiempo";
import type { Notificacion } from "../types";

// Campana + panel de notificaciones. Cada aviso lleva el icono y color de su tipo, cuanto hace que
// llego y un "Ver detalle" explicito; se agrupan por dia y se pueden filtrar entre sin leer y todas.
type Filtro = "sinLeer" | "todas";

function grupoDe(fecha: string, ahora: Date): "Hoy" | "Ayer" | "Anteriores" {
  const d = new Date(fecha);
  const inicioHoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()).getTime();
  if (d.getTime() >= inicioHoy) return "Hoy";
  if (d.getTime() >= inicioHoy - 24 * 60 * 60 * 1000) return "Ayer";
  return "Anteriores";
}

export function CampanaNotificaciones({
  notificaciones,
  tieneDetalle,
  onAbrir,
  onEliminar,
  onLeerTodas,
  onEliminarTodas,
}: {
  notificaciones: Notificacion[];
  tieneDetalle: (n: Notificacion) => boolean;
  onAbrir: (n: Notificacion) => void;
  onEliminar: (id: string) => void;
  onLeerTodas: () => void;
  onEliminarTodas: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const noLeidas = notificaciones.filter((n) => !n.leida).length;
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const contenedorRef = useRef<HTMLDivElement>(null);
  const campana = useAnimationControls();
  const previasRef = useRef(noLeidas);

  // La campana se mueve solo cuando llega algo nuevo (no en bucle).
  useEffect(() => {
    if (noLeidas > previasRef.current) {
      campana.start({ rotate: [0, -16, 13, -9, 5, 0], transition: { duration: 0.7 } });
    }
    previasRef.current = noLeidas;
  }, [noLeidas, campana]);

  useEffect(() => {
    if (!abierto) return;
    function alClickearFuera(e: MouseEvent) {
      if (contenedorRef.current && !contenedorRef.current.contains(e.target as Node)) setAbierto(false);
    }
    function alTeclear(e: KeyboardEvent) {
      if (e.key === "Escape") setAbierto(false);
    }
    document.addEventListener("mousedown", alClickearFuera);
    document.addEventListener("keydown", alTeclear);
    return () => {
      document.removeEventListener("mousedown", alClickearFuera);
      document.removeEventListener("keydown", alTeclear);
    };
  }, [abierto]);

  function alternar() {
    // al abrir, parte en "Sin leer" si hay algo pendiente
    if (!abierto) setFiltro(noLeidas > 0 ? "sinLeer" : "todas");
    setAbierto((v) => !v);
  }

  const ahora = new Date();
  const visibles = filtro === "sinLeer" ? notificaciones.filter((n) => !n.leida) : notificaciones;
  const grupos = (["Hoy", "Ayer", "Anteriores"] as const)
    .map((g) => ({ nombre: g, items: visibles.filter((n) => grupoDe(n.createdAt, ahora) === g) }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="sm:relative" ref={contenedorRef}>
      <button
        type="button"
        onClick={alternar}
        // El numero visible del globo forma parte del nombre (WCAG 2.5.3).
        aria-label={noLeidas > 0 ? `Notificaciones, ${noLeidas > 9 ? "9+" : noLeidas} sin leer` : "Notificaciones"}
        aria-expanded={abierto}
        title="Notificaciones"
        className={clsx(
          "relative flex h-10 w-10 items-center justify-center rounded-xl border transition-all max-sm:h-11 max-sm:w-11 max-[359px]:h-10 max-[359px]:w-10",
          noLeidas > 0
            ? "border-accent-200 bg-gradient-to-b from-accent-50 to-white text-accent-600 shadow-sm shadow-accent-500/20 hover:shadow-md dark:border-accent-500/30 dark:from-accent-500/20 dark:to-accent-500/5 dark:text-accent-400"
            : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700",
          abierto && "ring-2 ring-brand-500/40 ring-offset-1 ring-offset-white dark:ring-offset-slate-900"
        )}
      >
        <motion.span animate={campana} className="block origin-top">
          <Bell size={20} weight={noLeidas > 0 ? "fill" : "regular"} />
        </motion.span>
        <AnimatePresence>
          {noLeidas > 0 && (
            <motion.span
              key={noLeidas}
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.4, opacity: 0 }}
              transition={{ type: "spring", stiffness: 500, damping: 18 }}
              className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-gradient-to-br from-red-500 to-red-600 px-1 text-[10px] font-bold text-white shadow-md shadow-red-500/40 ring-2 ring-white dark:ring-slate-900"
            >
              {noLeidas > 9 ? "9+" : noLeidas}
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      <AnimatePresence>
        {abierto && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className="absolute inset-x-3 top-full z-30 mt-2 origin-top-right overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xl shadow-slate-900/15 sm:inset-x-auto sm:right-0 sm:top-auto sm:w-[25rem] dark:border-slate-700 dark:bg-slate-900 dark:shadow-black/40"
            role="dialog"
            aria-label="Notificaciones"
          >
            {/* Cabecera con el degradado de la marca (mismo lenguaje que la credencial) */}
            <div className="relative overflow-hidden bg-gradient-to-br from-brand-700 via-brand-600 to-brand-500 px-4 pb-3 pt-4 text-white">
              <div aria-hidden className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-accent-400/30 blur-2xl" />
              <div className="relative flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
                    <Bell size={20} weight="fill" />
                  </span>
                  <div>
                    <p className="font-display text-base font-bold leading-tight">Notificaciones</p>
                    <p className="text-xs text-brand-100">
                      {noLeidas > 0 ? `Tienes ${noLeidas} ${noLeidas === 1 ? "aviso sin leer" : "avisos sin leer"}` : "Estás al día"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAbierto(false)}
                  aria-label="Cerrar notificaciones"
                  className="rounded-lg p-1.5 text-white/80 transition-colors hover:bg-white/15 hover:text-white max-sm:p-3"
                >
                  <X size={18} weight="bold" />
                </button>
              </div>
              {/* Filtro explicito: las dos opciones siempre a la vista, la activa resaltada */}
              <div className="relative mt-3 grid grid-cols-2 gap-1 rounded-xl bg-black/15 p-1" role="tablist" aria-label="Filtrar notificaciones">
                {(
                  [
                    ["sinLeer", "Sin leer", noLeidas],
                    ["todas", "Todas", notificaciones.length],
                  ] as const
                ).map(([valor, texto, cantidad]) => (
                  <button
                    key={valor}
                    type="button"
                    role="tab"
                    aria-selected={filtro === valor}
                    onClick={() => setFiltro(valor)}
                    className={clsx(
                      "flex min-h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors max-sm:min-h-11",
                      filtro === valor ? "bg-white text-brand-700 shadow-sm" : "text-white/85 hover:bg-white/10"
                    )}
                  >
                    {texto}
                    <span
                      className={clsx(
                        "rounded-full px-1.5 py-px text-[10px]",
                        filtro === valor ? "bg-brand-100 text-brand-700" : "bg-white/20 text-white"
                      )}
                    >
                      {cantidad}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-[min(26rem,calc(100dvh-16rem))] overflow-y-auto overscroll-contain">
              {grupos.length === 0 ? (
                <div className="flex flex-col items-center px-6 py-10 text-center">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                    <Checks size={28} weight="bold" />
                  </span>
                  <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-100">
                    {filtro === "sinLeer" && notificaciones.length > 0 ? "Leíste todo" : "Sin notificaciones"}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Aquí te avisaremos de encomiendas, pagos, incidencias y más.</p>
                </div>
              ) : (
                grupos.map((g) => (
                  <section key={g.nombre}>
                    <h3 className="sticky top-0 z-10 border-b border-slate-100 bg-slate-50/95 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 dark:text-slate-500">
                      {g.nombre}
                    </h3>
                    {g.items.map((n) => {
                      const estilo = estiloNotificacion(n.tipo);
                      const detalle = tieneDetalle(n);
                      return (
                        <div
                          key={n.id}
                          className={clsx(
                            "relative flex gap-3 border-b border-slate-100 py-3 pl-4 pr-2 transition-colors dark:border-slate-800",
                            !n.leida ? "bg-brand-50/50 dark:bg-brand-500/[0.07]" : "bg-white dark:bg-slate-900",
                            detalle && "hover:bg-slate-50 dark:hover:bg-slate-800/60"
                          )}
                        >
                          {/* franja de color del tipo: fuerte si no esta leida */}
                          <span aria-hidden className={clsx("absolute inset-y-0 left-0 w-1", estilo.acento, n.leida && "opacity-30")} />
                          <span className={clsx("mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", estilo.chip)}>{estilo.icono}</span>
                          <button
                            type="button"
                            onClick={() => {
                              if (detalle) setAbierto(false);
                              onAbrir(n);
                            }}
                            disabled={!detalle && n.leida}
                            className="min-w-0 flex-1 text-left"
                          >
                            <span className="flex items-center gap-2">
                              <span
                                className={clsx(
                                  "truncate text-sm",
                                  n.leida ? "font-medium text-slate-600 dark:text-slate-300" : "font-semibold text-slate-900 dark:text-white"
                                )}
                              >
                                {tituloSinEmoji(n.titulo)}
                              </span>
                              {!n.leida && <span className="h-2 w-2 shrink-0 rounded-full bg-accent-500" aria-label="Sin leer" />}
                            </span>
                            <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-slate-500 dark:text-slate-400">{n.mensaje}</span>
                            <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
                              <span
                                className={clsx(
                                  "rounded-full px-2 py-0.5 font-semibold",
                                  estilo.urgente ? "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                )}
                              >
                                {estilo.etiqueta}
                              </span>
                              <span className="text-slate-400 dark:text-slate-500">{haceCuanto(n.createdAt, ahora)}</span>
                              {detalle && (
                                <span className="ml-auto flex items-center gap-0.5 font-semibold text-brand-600 dark:text-brand-400">
                                  Ver detalle <CaretRight size={11} weight="bold" />
                                </span>
                              )}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onEliminar(n.id)}
                            className="self-start rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-100 hover:text-red-600 max-sm:p-3 dark:text-slate-500 dark:hover:bg-red-500/20 dark:hover:text-red-400"
                            aria-label="Eliminar notificación"
                            title="Eliminar notificación"
                          >
                            <Trash size={15} />
                          </button>
                        </div>
                      );
                    })}
                  </section>
                ))
              )}
            </div>

            {notificaciones.length > 0 && (
              <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/80 px-2 py-1.5 dark:border-slate-800 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={onLeerTodas}
                  disabled={noLeidas === 0}
                  className="flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-brand-600 transition-colors hover:bg-brand-50 disabled:text-slate-400 disabled:hover:bg-transparent max-sm:min-h-11 dark:text-brand-400 dark:hover:bg-brand-500/10 dark:disabled:text-slate-600"
                >
                  <Checks size={15} weight="bold" /> Marcar todas como leídas
                </button>
                <button
                  type="button"
                  onClick={onEliminarTodas}
                  className="flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600 max-sm:min-h-11 dark:text-slate-400 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                >
                  <Trash size={14} /> Borrar todas
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
