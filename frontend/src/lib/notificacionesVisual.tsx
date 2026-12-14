import type { ReactNode } from "react";
import { Bell, CheckCircle, Gavel, Megaphone, Package, Receipt, Siren, Wrench } from "@phosphor-icons/react";

// Icono y color por tipo de notificacion, para que cada aviso se reconozca de un vistazo
// (mismos colores que el resto de la app: encomiendas naranja, incidencias azul, pagos verde;
// las alertas SOS usan el color de su boton de emergencia).
export interface EstiloNotificacion {
  icono: ReactNode;
  // circulo del icono
  chip: string;
  // franja vertical a la izquierda del aviso
  acento: string;
  // nombre corto del tipo
  etiqueta: string;
  // etiqueta destacada (solo emergencias)
  urgente?: boolean;
}

const TAM = 19;

function sos(chip: string, acento: string): EstiloNotificacion {
  return { icono: <Siren size={TAM} weight="fill" />, chip, acento, etiqueta: "Emergencia", urgente: true };
}

const ESTILOS: Record<string, EstiloNotificacion> = {
  ENCOMIENDA: {
    icono: <Package size={TAM} weight="fill" />,
    chip: "bg-accent-100 text-accent-600 dark:bg-accent-500/15 dark:text-accent-400",
    acento: "bg-accent-500",
    etiqueta: "Encomienda",
  },
  INCIDENCIA: {
    icono: <Wrench size={TAM} weight="fill" />,
    chip: "bg-brand-100 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300",
    acento: "bg-brand-500",
    etiqueta: "Incidencia",
  },
  GASTO_COMUN: {
    icono: <Receipt size={TAM} weight="fill" />,
    chip: "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
    acento: "bg-emerald-500",
    etiqueta: "Gastos comunes",
  },
  MULTA: {
    icono: <Gavel size={TAM} weight="fill" />,
    chip: "bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400",
    acento: "bg-rose-500",
    etiqueta: "Multa",
  },
  COMUNICADO: {
    icono: <Megaphone size={TAM} weight="fill" />,
    chip: "bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300",
    acento: "bg-violet-500",
    etiqueta: "Comunicado",
  },
  SOS_ATENDIDA: {
    icono: <CheckCircle size={TAM} weight="fill" />,
    chip: "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
    acento: "bg-emerald-500",
    etiqueta: "Alerta SOS",
  },
  SOS_BOMBEROS: sos("bg-red-600 text-white shadow-md shadow-red-600/30", "bg-red-600"),
  SOS_CARABINEROS: sos("bg-emerald-600 text-white shadow-md shadow-emerald-600/30", "bg-emerald-600"),
  SOS_AMBULANCIA: sos("bg-amber-400 text-slate-900 shadow-md shadow-amber-400/30", "bg-amber-400"),
};

const SOS_GENERICO = sos("bg-red-600 text-white shadow-md shadow-red-600/30", "bg-red-600");

const GENERICO: EstiloNotificacion = {
  icono: <Bell size={TAM} weight="fill" />,
  chip: "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300",
  acento: "bg-slate-400",
  etiqueta: "Aviso",
};

export function estiloNotificacion(tipo: string): EstiloNotificacion {
  if (ESTILOS[tipo]) return ESTILOS[tipo];
  if (tipo.startsWith("SOS_")) return SOS_GENERICO;
  return GENERICO;
}

// El titulo de las alertas trae un emoji al inicio ("🚨 Alerta SOS: ..."); en el panel ya va el icono.
export function tituloSinEmoji(titulo: string): string {
  return titulo.replace(/^\p{Extended_Pictographic}️?\s*/u, "");
}
