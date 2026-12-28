// @vitest-environment jsdom
// ════════════════════════════════════════════════════════════════════════════
//  Tests de renderizado: pulsar, escribir y mirar lo que sale.
//
//  El entorno jsdom se declara solo en este fichero (la línea de arriba) para
//  que los otros tests, que son de datos y lógica pura, sigan corriendo en node
//  sin montar un DOM que no necesitan.
//
//  Se prueban los recorridos que hasta ahora solo se comprobaban a mano en el
//  navegador: adivinar en el minijuego, montar un equipo del Fantasy y el aviso
//  de las ligas sin cuenta.
// ════════════════════════════════════════════════════════════════════════════
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, cleanup, within, fireEvent } from "@testing-library/react";
import { I18nProvider } from "../../i18n/index.jsx";
import Games from "../games/AdivinaPiloto.jsx";
import JuegosMenu from "../screens/Games.jsx";
import Fantasy from "../screens/Fantasy.jsx";
import { BarraPartida, EquiposRivales, BarraLiga, InformeMercado } from "../screens/FantasyLeagues.jsx";
import { buildPool, retoDelDia, hoyISO, categoriasPiloto } from "../../data/minigames.js";
import { SERIES_KEY } from "../../data/seriesKeys.js";
import QuienGano from "../games/QuienGano.jsx";
import Semaforo from "../games/Semaforo.jsx";

afterEach(cleanup);
beforeEach(() => localStorage.clear());

const pintar = (nodo) => render(<I18nProvider>{nodo}</I18nProvider>);

// El proveedor carga el español de forma síncrona, así que no hace falta
// esperar a nada para que aparezcan los textos.
describe("minijuego", () => {
  // Estos casos son los de una sola categoría (F1); el global va aparte.
  beforeEach(() => localStorage.setItem("ms_juego_categorias_v1", JSON.stringify({ piloto: ["F1"] })));

  it("arranca con los ocho intentos y sin ninguna fila", () => {
    pintar(<Games />);
    // "8 intentos" sale dos veces: en el contador y en el texto de ayuda.
    expect(screen.getAllByText(/8 intentos/).length).toBeGreaterThan(0);
    expect(document.querySelector("tbody")).toBeNull();
  });

  it("ofrece sugerencias al escribir y añade la fila al elegir una", () => {
    pintar(<Games />);
    const caja = screen.getByPlaceholderText(/Escribe un piloto/);
    const objetivo = buildPool("f1").find(p => p.nombre.includes("Norris"));
    expect(objetivo, "hace falta Norris en el pool de F1").toBeTruthy();

    fireEvent.change(caja, { target: { value: "norris" } });
    const sug = screen.getByRole("button", { name: new RegExp(objetivo.nombre) });
    fireEvent.click(sug);

    const filas = document.querySelectorAll("tbody tr");
    expect(filas).toHaveLength(1);
    expect(within(filas[0]).getByText(objetivo.nombre)).toBeTruthy();
    expect(screen.getByText(/7 intentos/)).toBeTruthy();
  });

  it("da la partida por ganada al acertar el piloto del día", () => {
    pintar(<Games />);
    const solucion = retoDelDia("f1", hoyISO());
    const caja = screen.getByPlaceholderText(/Escribe un piloto/);
    fireEvent.change(caja, { target: { value: solucion.nombre.slice(0, 6) } });
    fireEvent.click(screen.getByRole("button", { name: new RegExp(solucion.nombre) }));

    expect(screen.getByText(/¡Acertado en 1!/)).toBeTruthy();
    expect(screen.getByText(/La respuesta era/)).toBeTruthy();
    expect(document.body.textContent).toContain(solucion.nombre);
    // Al terminar desaparece la caja: no se puede seguir probando.
    expect(screen.queryByPlaceholderText(/Escribe un piloto/)).toBeNull();
  });

  it("no deja repetir un piloto ya probado", () => {
    pintar(<Games />);
    const caja = screen.getByPlaceholderText(/Escribe un piloto/);
    const pool = buildPool("f1");
    const solucion = retoDelDia("f1", hoyISO());
    const otro = pool.find(p => p.id !== solucion.id && p.nombre.split(" ").length > 1);

    fireEvent.change(caja, { target: { value: otro.nombre } });
    fireEvent.click(screen.getByRole("button", { name: new RegExp(otro.nombre) }));
    // Al volver a escribirlo ya no aparece entre las sugerencias.
    fireEvent.change(screen.getByPlaceholderText(/Escribe un piloto/), {
      target: { value: otro.nombre },
    });
    expect(screen.queryByRole("button", { name: new RegExp(otro.nombre + " ·") })).toBeNull();
  });

  it("guarda la partida del día y la recupera al volver a montar", () => {
    const primera = pintar(<Games />);
    const objetivo = buildPool("f1").find(p => p.nombre.includes("Norris"));
    fireEvent.change(screen.getByPlaceholderText(/Escribe un piloto/), { target: { value: "norris" } });
    fireEvent.click(screen.getByRole("button", { name: new RegExp(objetivo.nombre) }));
    primera.unmount();

    pintar(<Games />);
    expect(document.querySelectorAll("tbody tr")).toHaveLength(1);
    expect(screen.getByText(/7 intentos/)).toBeTruthy();
  });
});

describe("Fantasy", () => {
  // Con la jornada de Las Vegas abierta: sin fecha fija, al acabar la temporada
  // los botones se desactivan y el test dependería del día en que se pase.
  beforeEach(() => vi.useFakeTimers({ now: Date.UTC(2026, 10, 15, 12), toFake: ["Date"] }));
  afterEach(() => vi.useRealTimers());

  it("empieza con el presupuesto entero y sin equipo", () => {
    pintar(<Fantasy />);
    // "Presupuesto" sale dos veces: como panel y como tipo de plaza. Las
    // etiquetas se ven en mayúsculas por CSS, pero el texto va tal cual.
    expect(screen.getAllByText("Presupuesto").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Elegir").length).toBeGreaterThan(0);
  });

  it("«Sugerir equipo» deja un equipo válido dentro del presupuesto", () => {
    pintar(<Fantasy />);
    fireEvent.click(screen.getByRole("button", { name: /Sugerir equipo/ }));
    expect(screen.getByText(/Equipo válido/)).toBeTruthy();
    // Ninguna plaza queda por elegir.
    expect(screen.queryAllByText("Elegir")).toHaveLength(0);
  });

  it("«Vaciar equipo» lo devuelve al estado inicial", () => {
    pintar(<Fantasy />);
    fireEvent.click(screen.getByRole("button", { name: /Sugerir equipo/ }));
    fireEvent.click(screen.getByRole("button", { name: /Vaciar equipo/ }));
    expect(screen.getAllByText("Elegir").length).toBeGreaterThan(0);
  });

  it("no enseña el estado de sincronización sin cuenta", () => {
    pintar(<Fantasy />);
    expect(screen.queryByText(/guardado en tu cuenta/)).toBeNull();
    expect(screen.queryByText(/sin guardar en el servidor/)).toBeNull();
  });
});

describe("ligas", () => {
  beforeEach(() => vi.useFakeTimers({ now: Date.UTC(2026, 10, 15, 12), toFake: ["Date"] }));
  afterEach(() => vi.useRealTimers());

  it("sin cuenta se juega en individual y se explica qué hace falta para una liga", () => {
    pintar(<Fantasy />);
    expect(screen.getByRole("tab", { name: /Individual · F1/ })).toBeTruthy();
    expect(screen.getByText(/Inicia sesión en Cuenta/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Crear liga/ })).toBeNull();
    expect(screen.queryByRole("tab", { name: /Equipos rivales/ })).toBeNull();
  });

  it("con cuenta, crear una liga con categorías elegidas manda esas categorías", async () => {
    const crear = vi.fn(async () => ({ codigo: "ABCDEF" }));
    const onSel = vi.fn();
    const lg = { disponible: true, ligas: [], crear, entrar: vi.fn(), salir: vi.fn() };
    pintar(<BarraPartida lg={lg} sel="solo:f1" onSel={onSel} t={(k) => k} />);
    fireEvent.click(screen.getByRole("button", { name: /fantasy.partida.crear/ }));
    fireEvent.change(screen.getByPlaceholderText("fantasy.leagues.newPlaceholder"), { target: { value: "Amigos GT" } });
    fireEvent.click(screen.getByRole("tab", { name: /fantasy.formato.elegir/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /DTM/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /GT World Challenge/ }));
    // DTM y GTWC tienen resultados oficiales: no hay nada de que avisar.
    expect(screen.queryByText("fantasy.crear.avisoSinAuto")).toBeNull();
    // Supercars también puntúa sola: no hay nada que avisar.
    fireEvent.click(screen.getByRole("checkbox", { name: /Supercars/ }));
    expect(screen.queryByText("fantasy.crear.avisoSinAuto")).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: /Supercars/ }));
    fireEvent.click(screen.getByRole("button", { name: "fantasy.leagues.create" }));
    await vi.waitFor(() => expect(onSel).toHaveBeenCalledWith("ABCDEF"));
    expect(crear).toHaveBeenCalledWith("Amigos GT", null, ["dtm", "gtws"], true, null);
  });

  it("por defecto la liga tiene mercado; la clásica y el límite se eligen, y el panel se cierra con la X", async () => {
    const crear = vi.fn(async () => ({ codigo: "ABCDEF" }));
    const lg = { disponible: true, ligas: [], crear, entrar: vi.fn(), salir: vi.fn() };
    pintar(<BarraPartida lg={lg} sel="solo:f1" onSel={() => {}} t={(k) => k} />);
    fireEvent.click(screen.getByRole("button", { name: /fantasy.partida.crear/ }));
    fireEvent.change(screen.getByPlaceholderText("fantasy.leagues.newPlaceholder"), { target: { value: "Amigos" } });
    expect(screen.getByText("fantasy.mercado.explica")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: /fantasy.mercado.clasica/ }));
    fireEvent.change(screen.getByPlaceholderText("fantasy.leagues.sinLimite"), { target: { value: "1" } });
    expect(screen.getByText("fantasy.leagues.error.limite_no_valido")).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("fantasy.leagues.sinLimite"), { target: { value: "6" } });
    fireEvent.click(screen.getByRole("button", { name: "fantasy.leagues.create" }));
    await vi.waitFor(() => expect(crear).toHaveBeenCalledWith("Amigos", "f1", null, false, 6));
    fireEvent.click(screen.getByRole("button", { name: /fantasy.partida.crear/ }));
    expect(screen.getByPlaceholderText("fantasy.leagues.newPlaceholder")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "fantasy.partida.cerrar" }));
    expect(screen.queryByPlaceholderText("fantasy.leagues.newPlaceholder")).toBeNull();
  });

  it("el creador puede eliminar su liga, con confirmación; los demás solo salir", async () => {
    const borrar = vi.fn(async () => ({}));
    const onSalir = vi.fn();
    const liga = { codigo: "ABCDEF", nombre: "L", creador: "yo", modalidad: "f1", categorias: null, mercado: true, max_miembros: 4, miembros: 1 };
    const cambiarLimite = vi.fn(async () => ({}));
    const { unmount } = pintar(<BarraLiga liga={liga} lg={{ yo: "yo", borrar, cambiarLimite, salir: vi.fn() }}
      onSalir={onSalir} t={(k) => k} />);
    expect(screen.getByText("fantasy.leagues.miembros")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "fantasy.leagues.cambiarLimite" }));
    fireEvent.change(screen.getByLabelText("fantasy.leagues.limite"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "fantasy.mercado.guardar" }));
    await vi.waitFor(() => expect(cambiarLimite).toHaveBeenCalledWith("ABCDEF", null));
    fireEvent.click(screen.getByRole("button", { name: "fantasy.leagues.borrar" }));
    expect(borrar).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "fantasy.leagues.borrarSeguro" }));
    await vi.waitFor(() => expect(onSalir).toHaveBeenCalled());
    expect(borrar).toHaveBeenCalledWith("ABCDEF");
    unmount();
    const salir = vi.fn(async () => ({}));
    pintar(<BarraLiga liga={liga} lg={{ yo: "otro", borrar, salir }} onSalir={onSalir} t={(k) => k} />);
    expect(screen.queryByRole("button", { name: "fantasy.leagues.borrar" })).toBeNull();
    expect(screen.queryByRole("button", { name: "fantasy.leagues.cambiarLimite" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "fantasy.leagues.leave" }));
    await vi.waitFor(() => expect(salir).toHaveBeenCalledWith("ABCDEF"));
    expect(screen.getByRole("button", { name: "fantasy.leagues.leave" })).toBeTruthy();
  });

  it("los equipos rivales enseñan solo jornadas cerradas, con capitán y puntos", () => {
    const jornada = (id, cierre) => ({ id, titulo: "GP " + id, cierre, total: 42, coste: 0,
      elegidos: [{ nombre: "Piloto Uno", detalle: "F1", escuderia: false, capitan: true, pts: 30 },
        { nombre: "Equipo Dos", detalle: "F1", escuderia: true, capitan: false, pts: 12 }] });
    const miembros = { cargando: false, error: null, clasificacion: [
      { user_id: "a", nombre: "Ana", soyYo: true, puntos: 10, pos: 2, jornadas: [] },
      { user_id: "b", nombre: "Bea", soyYo: false, puntos: 42, pos: 1,
        jornadas: [jornada("pasada", Date.UTC(2026, 10, 1)), jornada("futura", Date.UTC(2026, 11, 1))] },
    ] };
    pintar(<EquiposRivales miembros={miembros} elegido={null} onElegir={() => {}} t={(k) => k} />);
    expect(screen.getByText("GP pasada")).toBeTruthy();
    expect(screen.queryByText("GP futura")).toBeNull();
    expect(screen.getByText("C")).toBeTruthy();
  });

  it("la partida individual de todas las categorías tiene su mercado", () => {
    pintar(<Fantasy />);
    fireEvent.click(screen.getByRole("tab", { name: /Individual · Todas/ }));
    expect(screen.getByRole("tab", { name: "Mercado" })).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Mercado" }));
    expect(screen.getAllByText(/Plantilla libre/).length).toBeGreaterThan(0);
  });
});

describe("selector de categorías", () => {
  it("por defecto juega en global, con la columna de categoría", () => {
    pintar(<Games />);
    expect(screen.getByRole("radio", { name: /Global/ }).getAttribute("aria-checked")).toBe("true");
    const solucion = retoDelDia(categoriasPiloto().map(k => SERIES_KEY[k]), hoyISO());
    const caja = screen.getByPlaceholderText(/Escribe un piloto/);
    fireEvent.change(caja, { target: { value: solucion.nombre } });
    fireEvent.click(screen.getAllByRole("button", { name: new RegExp(solucion.nombre) })
      .find(b => b.getAttribute("aria-label").includes(solucion.equipo)));
    expect(screen.getByText(/¡Acertado en 1!/)).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Cat." })).toBeTruthy();
  });

  it("elegir categorías cambia el juego y se recuerda", () => {
    pintar(<Games />);
    fireEvent.click(screen.getByRole("radio", { name: /Categorías/ }));
    fireEvent.click(screen.getByRole("button", { name: "MotoGP", pressed: false }));
    expect(screen.getByRole("radio", { name: /Categorías · 1/ }).getAttribute("aria-checked")).toBe("true");
    expect(JSON.parse(localStorage.getItem("ms_juego_categorias_v1")).piloto).toEqual(["MotoGP"]);
    // Con una sola categoría no hay columna de categoría.
    const solucion = retoDelDia("motogp", hoyISO());
    fireEvent.change(screen.getByPlaceholderText(/Escribe un piloto/), { target: { value: solucion.nombre } });
    fireEvent.click(screen.getByRole("button", { name: new RegExp(solucion.nombre) }));
    expect(screen.getByText(/¡Acertado en 1!/)).toBeTruthy();
    expect(screen.queryByRole("columnheader", { name: "Cat." })).toBeNull();
    // Volver a global.
    fireEvent.click(screen.getByRole("radio", { name: /Global/ }));
    expect(JSON.parse(localStorage.getItem("ms_juego_categorias_v1")).piloto).toBeNull();
  });
});

describe("¿Quién ganó?", () => {
  it("juega una ronda de diez y enseña el resultado final", () => {
    pintar(<QuienGano />);
    for (let n = 1; n <= 10; n++) {
      expect(screen.getByText(new RegExp(`Pregunta ${n}/10`))).toBeTruthy();
      const opciones = screen.getAllByRole("button").filter(b => b.closest("div[style*='grid']"));
      expect(opciones).toHaveLength(4);
      fireEvent.click(opciones[0]);
      fireEvent.click(screen.getByRole("button", { name: n < 10 ? "Siguiente" : "Ver resultado" }));
    }
    expect(screen.getByText(/de 10 aciertos/)).toBeTruthy();
    expect(JSON.parse(localStorage.getItem("ms_quiengano_v1")).global.jugadas).toBe(1);
    fireEvent.click(screen.getByRole("button", { name: "Otra ronda" }));
    expect(screen.getByText(/Pregunta 1\/10/)).toBeTruthy();
  });
});

describe("Semáforo", () => {
  it("enseña la tabla personal guardada y conserva la mejor marca antigua", () => {
    localStorage.setItem("ms_semaforo_v1", JSON.stringify({ mejor: 231, ultimos: [244, 231, 260] }));
    pintar(<Semaforo />);
    expect(screen.getByText("Tus mejores tiempos")).toBeTruthy();
    expect(screen.getAllByText("231 ms").length).toBeGreaterThan(1);
    // Las tres salidas de antes, una vez cada una (la mejor estaba también entre las últimas).
    const filas = screen.getByText("Tus mejores tiempos").closest("section").querySelectorAll("tbody tr");
    expect([...filas].map(f => f.children[1].textContent)).toEqual(["231 ms", "244 ms", "260 ms"]);
    // Sin Supabase en los tests, la mundial avisa en vez de romperse.
    expect(screen.getByText("Clasificación mundial")).toBeTruthy();
  });
});

describe("menú de juegos", () => {
  // Cada juego se carga aparte (lazy). Mientras llega, el proveedor termina de
  // cargar el idioma del navegador de jsdom (inglés): sin fijar el español,
  // los textos cambian a mitad del test.
  const espera = { timeout: 8000 };
  beforeEach(() => localStorage.setItem("ms_lang", "es"));

  it("enseña los cuatro juegos y abre cada uno", async () => {
    pintar(<JuegosMenu />);
    for (const n of [/Adivina el piloto/, /Adivina el circuito/, /¿Más o menos\?/, /¿Quién ganó\?/, /Semáforo/]) {
      expect(screen.getByRole("tab", { name: n })).toBeTruthy();
    }
    fireEvent.click(screen.getByRole("tab", { name: /Adivina el circuito/ }));
    expect(await screen.findByRole("img", { name: /Trazado del circuito/ }, espera)).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: /Semáforo/ }));
    expect(await screen.findByRole("button", { name: /Pulsa para empezar/ }, espera)).toBeTruthy();
  }, 20000);

  it("recuerda el último juego abierto", async () => {
    pintar(<JuegosMenu />);
    fireEvent.click(screen.getByRole("tab", { name: /¿Más o menos\?/ }));
    expect(await screen.findByText(/¿Quién lleva más puntos en/, {}, espera)).toBeTruthy();
    cleanup();
    pintar(<JuegosMenu />);
    expect(screen.getByRole("tab", { name: /¿Más o menos\?/ }).getAttribute("aria-selected")).toBe("true");
  }, 20000);
});

describe("informe de la ley del mercado", () => {
  it("enseña a los más elegidos de la última jornada cerrada y cuánto perdieron", () => {
    const jornada = (factor) => ({ id: "2026-11-01", titulo: "GP México", cierre: Date.UTC(2026, 9, 30), total: 10,
      elegidos: [{ nombre: "Max Verstappen", detalle: "F1", factor }, { nombre: "Lando Norris", detalle: "F1", factor: null }] });
    const miembros = { clasificacion: [
      { user_id: "a", nombre: "Ana", jornadas: [jornada(1.5)] },
      { user_id: "b", nombre: "Bea", jornadas: [jornada(1.5)] },
    ] };
    pintar(<InformeMercado miembros={miembros} t={(k, v) => (v ? `${k} ${JSON.stringify(v)}` : k)} />);
    expect(screen.getByText("Max Verstappen")).toBeTruthy();
    expect(screen.getByText("−33 %")).toBeTruthy();
  });
});
