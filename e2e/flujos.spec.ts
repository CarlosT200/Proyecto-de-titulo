import { expect, test, type Page } from "@playwright/test";
import { api, CUENTAS, diaEnChile, entrar } from "./ayudas";

test.describe("SOS (solo modo demostración)", () => {
  test("el residente activa un SOS: no se abre ninguna llamada y conserjería recibe la alerta [DEMO]", async ({ browser }) => {
    const residente = await browser.newPage();
    // Registro de cualquier intento de abrir "tel:" (navegación o petición).
    const intentosTel: string[] = [];
    residente.on("framenavigated", (f) => f.url().startsWith("tel:") && intentosTel.push(f.url()));
    residente.on("request", (r) => r.url().startsWith("tel:") && intentosTel.push(r.url()));

    await entrar(residente, CUENTAS.residente);
    await expect(residente.getByTestId("banner-modo-demo")).toBeVisible();
    const config = await residente.request.get("/api/config");
    expect(await config.json()).toMatchObject({ sosModoDemo: true });

    const urlAntes = residente.url();
    await residente.getByRole("button", { name: "Emergencia SOS" }).click();
    const dialogo = residente.getByRole("dialog", { name: "Emergencia" });
    await expect(dialogo.getByTestId("sos-aviso-modo")).toContainText("Modo demostración");
    await dialogo.getByRole("button", { name: /Bomberos/ }).click();
    await expect(residente.getByText(/No se llamó a ningún número real/)).toBeVisible();

    expect(intentosTel).toEqual([]);
    expect(residente.url()).toBe(urlAntes);

    const conserje = await browser.newPage();
    await entrar(conserje, CUENTAS.conserje);
    await conserje.goto("/alertas-sos");
    await expect(conserje.getByText(/emergencia(s)? activa/)).toBeVisible();
    await conserje.getByRole("button", { name: "Notificaciones" }).click();
    await expect(conserje.getByText(/\[DEMO\] 🚨 Alerta SOS: Bomberos/).first()).toBeVisible();
    await residente.close();
    await conserje.close();
  });
});

async function codigoDeInvitado(page: Page, nombre: string): Promise<string> {
  await page.goto("/qr");
  await page.getByRole("button", { name: "QR para un invitado" }).click();
  await page.getByLabel("Nombre del invitado (opcional)").fill(nombre);
  await page.getByRole("button", { name: "Generar QR" }).click();
  const modal = page.getByRole("dialog", { name: `QR de ${nombre}` });
  await expect(modal).toBeVisible();
  const texto = await modal.innerText();
  const codigo = texto.match(/\b([A-Z0-9]{3}-[A-Z0-9]{3})\b/)?.[1];
  expect(codigo, "el modal muestra el código manual").toBeTruthy();
  return codigo!;
}

async function validar(page: Page, codigo: string) {
  await page.getByLabel("Código").fill(codigo);
  await page.getByRole("button", { name: "Validar" }).click();
}

test.describe("visitas y QR", () => {
  test("el residente crea una visita con QR y conserjería la valida una sola vez", async ({ browser }) => {
    const residente = await browser.newPage();
    await entrar(residente, CUENTAS.residente);
    const codigo = await codigoDeInvitado(residente, "Visita E2E");

    // la visita queda en la lista de visitas autorizadas
    await residente.keyboard.press("Escape");
    await expect(residente.getByText("Visita E2E").first()).toBeVisible();

    const conserje = await browser.newPage();
    await entrar(conserje, CUENTAS.conserje);
    await conserje.goto("/validar");
    await validar(conserje, codigo);
    await expect(conserje.getByText("Acceso autorizado")).toBeVisible();

    // QR de un solo uso: el segundo intento se rechaza
    await validar(conserje, codigo);
    await expect(conserje.getByText("Acceso rechazado")).toBeVisible();
    await residente.close();
    await conserje.close();
  });
});

test.describe("historial de visitas", () => {
  test("no hay botón Registrar, se muestran 7 por página y el QR se renueva en 30 segundos", async ({ page }) => {
    await entrar(page, CUENTAS.residente);
    for (let i = 1; i <= 16; i++) {
      expect((await api(page, "POST", "/api/qr/visitas/rapida", { nombreVisita: `Invitado ${i}` })).ok()).toBe(true);
    }
    await page.goto("/qr");
    await expect(page.getByRole("button", { name: "Registrar" })).toHaveCount(0);
    const texto = await page.getByText(/se renueva en \d+ s/).innerText();
    expect(Number(texto.match(/(\d+) s/)![1])).toBeLessThanOrEqual(30);

    const paginas = page.getByRole("navigation", { name: "Páginas del historial de visitas" });
    const filas = page.getByRole("button", { name: "Revocar" });
    await expect(filas).toHaveCount(7);
    await paginas.getByRole("button", { name: "Página 2" }).click();
    await expect(filas).toHaveCount(7);
    await paginas.getByRole("button", { name: "Página 3" }).click();
    await expect(paginas.getByRole("button", { name: "Página siguiente" })).toBeVisible();
  });

  test("la X borra del historial una visita revocada, con confirmación; las vigentes no la tienen", async ({ page }) => {
    await entrar(page, CUENTAS.residente);
    const { visitaId } = await (await api(page, "POST", "/api/qr/visitas/rapida", { nombreVisita: "Visita para borrar" })).json();
    expect((await api(page, "PATCH", `/api/qr/visitas/${visitaId}/ocultar`)).status()).toBe(409);
    await page.goto("/qr");
    const equis = page.getByRole("button", { name: /^Borrar del historial: Visita para borrar/ });
    await expect(page.getByText("Visita para borrar")).toBeVisible();
    await expect(equis).toHaveCount(0);

    expect((await api(page, "PATCH", `/api/qr/visitas/${visitaId}/revocar`)).ok()).toBe(true);
    await page.reload();
    const paginas = page.getByRole("navigation", { name: "Páginas del historial de visitas" });
    const siguiente = paginas.getByRole("button", { name: "Página siguiente" });
    await expect(page.getByRole("button", { name: "Revocar" }).first()).toBeVisible();
    while (!(await equis.isVisible()) && (await siguiente.isEnabled())) await siguiente.click();
    await equis.click();
    const aviso = page.getByRole("dialog", { name: "Borrar del historial" });
    await expect(aviso).toContainText("Visita para borrar");
    await aviso.getByRole("button", { name: "Sí, borrar" }).click();
    await expect(page.getByText("Visita borrada de tu historial.")).toBeVisible();
    const mias = await (await api(page, "GET", "/api/qr/visitas/mias")).json();
    expect(mias.some((v: { id: string }) => v.id === visitaId)).toBe(false);
  });
});

test.describe("encomiendas", () => {
  test("conserjería registra una encomienda y la entrega", async ({ page }) => {
    await entrar(page, CUENTAS.conserje);
    await page.goto("/encomiendas?registrar=1");
    await page.getByLabel("Residente", { exact: true }).selectOption({ label: "Roberto Residente (Torre A 101)" });
    await page.getByLabel("Remitente o empresa (opcional)").selectOption({ label: "Otro…" });
    await page.getByLabel("Especifica el remitente").fill("Tienda E2E");
    await page.getByRole("button", { name: "Registrar y notificar" }).click();
    await expect(page.getByText(/registrada|notific/i).first()).toBeVisible();

    const fila = page.getByRole("row").filter({ hasText: "Tienda E2E" }).first();
    await fila.getByRole("button", { name: "Entregar" }).click();
    const detalle = page.getByRole("dialog", { name: "Encomienda de Tienda E2E" });
    await detalle.getByLabel("Nombre de quien la retira").fill("Roberto Residente");
    await detalle.getByRole("button", { name: "Confirmar entrega" }).click();
    await expect(page.getByText("Encomienda entregada.")).toBeVisible();
  });
});

test.describe("reservas", () => {
  test("una reserva se confirma y un segundo intento en el mismo horario se rechaza por conflicto", async ({ page }) => {
    await entrar(page, CUENTAS.residente);
    const espacios = await (await api(page, "GET", "/api/condominio/espacios-comunes?activos=true")).json();
    const quincho = espacios.find((e: { nombre: string }) => e.nombre === "Quincho");
    const fecha = diaEnChile(20);
    const datos = { espacioComunId: quincho.id, fecha, horaInicio: "15:00", horaFin: "17:00" };

    const primera = await api(page, "POST", "/api/reservas", datos);
    expect(primera.status()).toBe(201);
    const conflicto = await api(page, "POST", "/api/reservas", { ...datos, horaInicio: "16:00", horaFin: "18:00" });
    expect(conflicto.status()).toBe(409);
    expect((await conflicto.json()).error).toMatch(/ya se encuentra reservado/);

    await page.goto("/reservas");
    await expect(page.getByText("Quincho").first()).toBeVisible();
  });

  test("el horario parte sin marcar, dos horas separadas no se juntan y el historial se pagina de a 7", async ({ page }) => {
    await entrar(page, CUENTAS.residente);
    const espacios = await (await api(page, "GET", "/api/condominio/espacios-comunes?activos=true")).json();
    const quincho = espacios.find((e: { nombre: string }) => e.nombre === "Quincho");
    await page.goto("/reservas");
    await page.getByLabel("Espacio común").selectOption(quincho.id);

    const horas = page.getByRole("group", { name: "Horarios disponibles" });
    const marcadas = horas.getByRole("button", { pressed: true });
    // Elige el dia que es dentro de n dias, pasando de mes en el calendario si hace falta.
    let mesVisible = diaEnChile(0).slice(0, 7);
    const elegirDia = async (n: number) => {
      const fecha = diaEnChile(n);
      if (fecha.slice(0, 7) !== mesVisible) {
        await page.getByRole("button", { name: "Mes siguiente" }).click();
        mesVisible = fecha.slice(0, 7);
      }
      await page.getByRole("button", { name: new RegExp(`\\b${Number(fecha.slice(8))} de `) }).click();
    };
    await elegirDia(1);
    await expect(horas).toBeVisible();
    await expect(marcadas).toHaveCount(0);
    await page.getByRole("button", { name: "Confirmar reserva" }).click();
    await expect(page.getByText("Elige un horario para tu reserva.")).toBeVisible();

    await horas.getByRole("button", { name: /^17:00 a/ }).click();
    await horas.getByRole("button", { name: /^11:00 a/ }).click();
    await expect(marcadas).toHaveCount(1);
    await elegirDia(2);
    await expect(marcadas).toHaveCount(0);

    await horas.getByRole("button", { name: /^11:00 a/ }).click();
    await horas.getByRole("button", { name: /^12:00 a/ }).click();
    await expect(marcadas).toHaveCount(2);
    await page.getByRole("button", { name: "Confirmar reserva" }).click();
    await expect(page.getByRole("dialog")).toContainText("11:00");
    await page.keyboard.press("Escape");
    await expect(marcadas).toHaveCount(0);

    // Las que cancela la administracion si quedan en el historial del residente.
    const admin = await (await page.context().browser()!.newContext()).newPage();
    await entrar(admin, CUENTAS.admin);
    for (let i = 0; i < 8; i++) {
      const r = await api(page, "POST", "/api/reservas", { espacioComunId: quincho.id, fecha: diaEnChile(3 + i), horaInicio: "10:00", horaFin: "11:00" });
      expect(r.status()).toBe(201);
      expect((await api(admin, "PATCH", `/api/reservas/${(await r.json()).id}/cancelar`)).ok()).toBe(true);
    }
    await admin.context().close();
    await page.reload();
    const paginas = page.getByRole("navigation", { name: "Páginas de reservas anteriores" });
    await paginas.getByRole("button", { name: "Página 2" }).click();
    await expect(paginas.getByRole("button", { name: "Página 2" })).toHaveAttribute("aria-current", "page");
  });

  test("la X borra una reserva del historial solo si se confirma, y la administración la conserva", async ({ browser }) => {
    const page = await browser.newPage();
    await entrar(page, CUENTAS.residente);
    const espacios = await (await api(page, "GET", "/api/condominio/espacios-comunes?activos=true")).json();
    const quincho = espacios.find((e: { nombre: string }) => e.nombre === "Quincho");
    const creada = await (await api(page, "POST", "/api/reservas", { espacioComunId: quincho.id, fecha: diaEnChile(25), horaInicio: "19:00", horaFin: "20:00" })).json();
    // pendiente: no se puede ocultar, se cancela
    expect((await api(page, "PATCH", `/api/reservas/${creada.id}/ocultar`)).status()).toBe(409);
    const admin = await browser.newPage();
    await entrar(admin, CUENTAS.admin);
    expect((await api(admin, "PATCH", `/api/reservas/${creada.id}/cancelar`)).ok()).toBe(true);

    await page.goto("/reservas");
    const equis = page.getByRole("button", { name: /^Borrar del historial: .*19:00$/ });
    await equis.click();
    const aviso = page.getByRole("dialog", { name: "Borrar del historial" });
    await expect(aviso).toContainText("¿Seguro que quieres borrar");
    await aviso.getByRole("button", { name: "No, volver" }).click();
    await expect(equis).toBeVisible();

    await equis.click();
    await aviso.getByRole("button", { name: "Sí, borrar" }).click();
    await expect(page.getByText("Reserva borrada de tu historial.")).toBeVisible();
    await expect(equis).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Mis reservas" })).toBeVisible();
    await expect(equis).toHaveCount(0);

    const todas = await (await api(admin, "GET", "/api/reservas")).json();
    expect(todas.some((r: { id: string }) => r.id === creada.id)).toBe(true);
    await page.close();
    await admin.close();
  });
});

test.describe("cancelar, eliminar y avisos", () => {
  test("al cancelar una reserva sale de la lista del residente; la administración la sigue viendo", async ({ browser }) => {
    const page = await browser.newPage();
    await entrar(page, CUENTAS.residente);
    const espacios = await (await api(page, "GET", "/api/condominio/espacios-comunes?activos=true")).json();
    const sala = espacios.find((e: { nombre: string }) => e.nombre === "Sala de eventos");
    const creada = await (await api(page, "POST", "/api/reservas", { espacioComunId: sala.id, fecha: diaEnChile(26), horaInicio: "09:00", horaFin: "10:00" })).json();
    await page.goto("/reservas");
    const fila = page.getByRole("listitem").filter({ hasText: "09:00 - 10:00" });
    await fila.getByRole("button", { name: "Cancelar reserva" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Cancelar reserva" }).click();
    await expect(page.getByText("Reserva cancelada y borrada de tu lista.")).toBeVisible();
    await expect(fila).toHaveCount(0);

    const admin = await browser.newPage();
    await entrar(admin, CUENTAS.admin);
    const todas = await (await api(admin, "GET", "/api/reservas")).json();
    expect(todas.find((r: { id: string }) => r.id === creada.id).estado).toBe("CANCELADA");
    await page.close();
    await admin.close();
  });

  test("al eliminar una multa desaparece también su aviso en la bandeja del residente", async ({ browser }) => {
    const admin = await browser.newPage();
    await entrar(admin, CUENTAS.admin);
    const usuarios = await (await api(admin, "GET", "/api/usuarios")).json();
    const residente = usuarios.find((u: { email: string }) => u.email === CUENTAS.residente);
    const multa = await (await api(admin, "POST", "/api/multas", { usuarioId: residente.id, motivo: "Multa por error", fecha: diaEnChile(0), monto: 10000 })).json();

    const page = await browser.newPage();
    await entrar(page, CUENTAS.residente);
    await page.getByRole("button", { name: /Notificaciones/ }).click();
    await expect(page.getByText(/Multa por error/).first()).toBeVisible();

    expect((await api(admin, "DELETE", `/api/multas/${multa.id}`)).ok()).toBe(true);
    await page.reload();
    await page.getByRole("button", { name: /Notificaciones/ }).click();
    await page.getByRole("tab", { name: /Todas/ }).click();
    await expect(page.getByText(/Multa por error/)).toHaveCount(0);
    await page.close();
    await admin.close();
  });

  test("al tocar una notificación del celular se abre la sección que corresponde", async ({ browser }) => {
    const contexto = await browser.newContext({ permissions: ["notifications"] });
    const page = await contexto.newPage();
    await entrar(page, CUENTAS.residente);
    await page.evaluate(async () => {
      await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
    });
    const sw = contexto.serviceWorkers()[0] ?? (await contexto.waitForEvent("serviceworker"));
    // Se simula el toque dentro del service worker real.
    const tocar = (datos: { entidadTipo: string; entidadId: string }) =>
      sw.evaluate(async (data) => {
        const reg = (self as unknown as { registration: ServiceWorkerRegistration }).registration;
        await reg.showNotification("Prueba", { data });
        const [notification] = await reg.getNotifications();
        const Evento = (self as unknown as { NotificationEvent: new (t: string, i: unknown) => Event }).NotificationEvent;
        self.dispatchEvent(new Evento("notificationclick", { notification }));
      }, datos);

    await tocar({ entidadTipo: "Multa", entidadId: "m-1" });
    await expect(page).toHaveURL(/\/multas$/);
    await tocar({ entidadTipo: "CobroGastoComun", entidadId: "c-1" });
    await expect(page).toHaveURL(/\/gastos-comunes\?ver=c-1$/);
    await contexto.close();
  });
});

test.describe("gastos comunes", () => {
  test("el residente consulta su estado de cuenta y la administración la morosidad", async ({ browser }) => {
    const residente = await browser.newPage();
    await entrar(residente, CUENTAS.residente);
    await residente.goto("/gastos-comunes");
    await expect(residente.getByRole("heading", { level: 1 })).toContainText(/Gastos comunes/i);
    await expect(residente.getByText(/\$\s?\d{1,3}(\.\d{3})+/).first()).toBeVisible();

    const admin = await browser.newPage();
    await entrar(admin, CUENTAS.admin);
    await admin.goto("/gastos-comunes");
    await expect(admin.getByRole("heading", { level: 1 })).toContainText(/Gastos comunes/i);
    await expect(admin.getByText(/\$\s?\d{1,3}(\.\d{3})+/).first()).toBeVisible();
    await residente.close();
    await admin.close();
  });
});
