import { useState } from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Paginacion } from "./Paginacion";
import { paginasVisibles, usePaginacion } from "../hooks/usePaginacion";

function Lista({ inicial }: { inicial: number }) {
  const [n, setN] = useState(inicial);
  const pag = usePaginacion(Array.from({ length: n }, (_, i) => `Visita ${i + 1}`));
  return (
    <>
      <ul>{pag.visibles.map((v) => <li key={v}>{v}</li>)}</ul>
      <Paginacion pagina={pag.pagina} totalPaginas={pag.totalPaginas} onCambio={pag.setPagina} etiqueta="Páginas" />
      <button onClick={() => setN(8)}>achicar</button>
    </>
  );
}

const textos = () => screen.getAllByRole("listitem").map((li) => li.textContent);

describe("Paginacion", () => {
  it("muestra 7 por página y cambia con los números", async () => {
    render(<Lista inicial={16} />);
    expect(textos()).toHaveLength(7);
    await userEvent.click(screen.getByRole("button", { name: "Página 3" }));
    expect(textos()).toEqual(["Visita 15", "Visita 16"]);
    expect(screen.getByRole("button", { name: "Página 3" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Página siguiente" })).toBeDisabled();
  });

  it("con 7 o menos no aparece", () => {
    render(<Lista inicial={7} />);
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("si la lista se achica no queda en una página vacía", async () => {
    render(<Lista inicial={16} />);
    await userEvent.click(screen.getByRole("button", { name: "Página 3" }));
    await userEvent.click(screen.getByText("achicar"));
    expect(textos()).toEqual(["Visita 8"]);
  });

  it("con muchas páginas acorta los números", () => {
    expect(paginasVisibles(1, 6)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(paginasVisibles(1, 12)).toEqual([1, 2, 3, 4, "salto", 12]);
    expect(paginasVisibles(6, 12)).toEqual([1, "salto", 5, 6, 7, "salto", 12]);
    expect(paginasVisibles(12, 12)).toEqual([1, "salto", 9, 10, 11, 12]);
  });
});
