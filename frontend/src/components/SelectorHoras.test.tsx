import { useState } from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SelectorHoras } from "./CalendarioReservas";
import type { EspacioComun } from "../types";

const espacio = { id: "e1", nombre: "Quincho", horarioInicio: "09:00", horarioFin: "21:00" } as EspacioComun;
const ocupados = [{ horaInicio: "13:00", horaFin: "14:00" }];

function Prueba() {
  const [h, setH] = useState({ ini: "", fin: "" });
  return (
    <>
      <SelectorHoras espacio={espacio} fecha="2099-01-16" ocupados={ocupados} horaInicio={h.ini} horaFin={h.fin} onCambio={(ini, fin) => setH({ ini, fin })} />
      <output>{`${h.ini}-${h.fin}`}</output>
    </>
  );
}

const tocar = (hora: string) => userEvent.click(screen.getByRole("button", { name: new RegExp(`^${hora} a`) }));
const elegidas = () => screen.getAllByRole("button", { pressed: true }).length;

describe("SelectorHoras", () => {
  it("parte sin ninguna hora marcada", () => {
    render(<Prueba />);
    expect(screen.queryAllByRole("button", { pressed: true })).toHaveLength(0);
  });

  it("dos horas separadas no marcan las del medio, en ningún orden", async () => {
    render(<Prueba />);
    await tocar("17:00");
    await tocar("11:00");
    expect(elegidas()).toBe(1);
    expect(screen.getByRole("status")).toHaveTextContent("11:00-12:00");
    await tocar("17:00");
    expect(elegidas()).toBe(1);
    expect(screen.getByRole("status")).toHaveTextContent("17:00-18:00");
  });

  it("la hora de al lado alarga la reserva, y tocar una elegida la quita", async () => {
    render(<Prueba />);
    await tocar("10:00");
    await tocar("11:00");
    expect(screen.getByRole("status")).toHaveTextContent("10:00-12:00");
    await tocar("09:00");
    expect(screen.getByRole("status")).toHaveTextContent("09:00-12:00");
    await tocar("11:00");
    expect(screen.getByRole("status")).toHaveTextContent("09:00-11:00");
    await tocar("09:00");
    await tocar("10:00");
    expect(screen.queryAllByRole("button", { pressed: true })).toHaveLength(0);
  });

  it("una hora reservada no se puede tocar", () => {
    render(<Prueba />);
    expect(screen.getByRole("button", { name: /^13:00 a/ })).toBeDisabled();
  });
});
