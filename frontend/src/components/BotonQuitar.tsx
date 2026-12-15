import clsx from "clsx";
import { X } from "@phosphor-icons/react";

// La "X" para quitar un registro del historial. Siempre va seguida de una confirmacion.
export function BotonQuitar({ etiqueta, onClick, className }: { etiqueta: string; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      title="Borrar del historial"
      onClick={onClick}
      className={clsx(
        "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 max-sm:h-11 max-sm:w-11 dark:text-slate-400 dark:hover:bg-red-500/10 dark:hover:text-red-300",
        className
      )}
    >
      <X size={16} weight="bold" aria-hidden />
    </button>
  );
}
