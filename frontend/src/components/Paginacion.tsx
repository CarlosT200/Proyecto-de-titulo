import clsx from "clsx";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import { paginasVisibles } from "../hooks/usePaginacion";

const BOTON =
  "inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-40 max-sm:h-11 max-sm:px-1";
const BOTON_NORMAL = "text-slate-700 enabled:hover:bg-slate-100 dark:text-slate-200 dark:enabled:hover:bg-slate-700";

// Con una sola pagina no se muestra nada.
export function Paginacion({
  pagina,
  totalPaginas,
  onCambio,
  etiqueta,
}: {
  pagina: number;
  totalPaginas: number;
  onCambio: (pagina: number) => void;
  /** Nombre de la lista, para lectores de pantalla. */
  etiqueta: string;
}) {
  if (totalPaginas <= 1) return null;
  return (
    <nav aria-label={etiqueta} className="flex flex-wrap items-center justify-center gap-0.5 border-t sm:gap-1 border-slate-100 px-3 py-3 dark:border-slate-700/60">
      <button type="button" aria-label="Página anterior" disabled={pagina === 1} onClick={() => onCambio(pagina - 1)} className={clsx(BOTON, BOTON_NORMAL)}>
        <CaretLeft size={16} weight="bold" aria-hidden />
      </button>
      {paginasVisibles(pagina, totalPaginas).map((p, i) =>
        p === "salto" ? (
          <span key={`salto-${i}`} aria-hidden className="text-sm text-slate-500 dark:text-slate-400 sm:px-1">
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            aria-label={`Página ${p}`}
            aria-current={p === pagina ? "page" : undefined}
            onClick={() => onCambio(p)}
            className={clsx(BOTON, p === pagina ? "bg-brand-600 text-white" : BOTON_NORMAL)}
          >
            {p}
          </button>
        )
      )}
      <button type="button" aria-label="Página siguiente" disabled={pagina === totalPaginas} onClick={() => onCambio(pagina + 1)} className={clsx(BOTON, BOTON_NORMAL)}>
        <CaretRight size={16} weight="bold" aria-hidden />
      </button>
    </nav>
  );
}
