import { useState } from "react";

export const ELEMENTOS_POR_PAGINA = 7;

// Parte una lista en paginas. Si la lista se achica (por ejemplo, al cancelar) y la pagina actual deja
// de existir, se muestra la ultima que quede en vez de una lista vacia.
export function usePaginacion<T>(lista: T[], porPagina = ELEMENTOS_POR_PAGINA) {
  const [elegida, setPagina] = useState(1);
  const totalPaginas = Math.max(1, Math.ceil(lista.length / porPagina));
  const pagina = Math.min(elegida, totalPaginas);
  const desde = (pagina - 1) * porPagina;
  return { pagina, setPagina, totalPaginas, visibles: lista.slice(desde, desde + porPagina) };
}

// Hasta 6 paginas se muestran todas (es lo que cabe en un celular); con mas, la primera, la ultima y las
// vecinas de la actual.
export function paginasVisibles(pagina: number, total: number): (number | "salto")[] {
  if (total <= 6) return Array.from({ length: total }, (_, i) => i + 1);
  const inicio = Math.min(Math.max(2, pagina - 1), total - 3);
  const fin = Math.max(Math.min(total - 1, pagina + 1), 4);
  const medio = Array.from({ length: fin - inicio + 1 }, (_, i) => inicio + i);
  return [1, ...(inicio > 2 ? (["salto"] as const) : []), ...medio, ...(fin < total - 1 ? (["salto"] as const) : []), total];
}
