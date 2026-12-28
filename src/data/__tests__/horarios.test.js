// Las horas del calendario se guardan en UTC, así que un error de huso no se
// ve leyendo el fichero. Este test convierte cada carrera a hora solar del
// circuito (por su longitud: 15° = 1 h) y avisa si cae fuera de la franja en
// la que se corre. Es una aproximación —no usa el huso oficial ni el horario
// de verano— así que la ventana es ancha a propósito: busca el error de husos
// enteros, del tipo que dejó al GP de Baréin con la hora de Sakhir después de
// mudarse a Sepang, ocho husos al este.
import { describe, it, expect } from "vitest";
import { UPCOMING_RACES } from "../calendar.js";
import { CIRCUIT_COORDS } from "../circuitMap.js";

const sinTildes = (s) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// Longitud del circuito buscando por nombre; devuelve null si no se localiza.
function longitudDe(nombreCircuito) {
  const c = sinTildes(nombreCircuito);
  let mejor = null, mejorLargo = 0;
  for (const p of CIRCUIT_COORDS) {
    const n = sinTildes(p.n);
    if (n.length > 3 && (c.includes(n) || n.includes(c.split(",")[0].trim())) && n.length > mejorLargo) {
      mejor = p; mejorLargo = n.length;
    }
  }
  return mejor ? mejor.lon : null;
}

const horaLocal = (ts, lon) => {
  const h = new Date(ts).getUTCHours() + new Date(ts).getUTCMinutes() / 60 + lon / 15;
  return ((h % 24) + 24) % 24;
};

// Carreras que se corren de noche a propósito. Van por clave y no por nombre:
// buscar "bahrain" en el texto habría hecho que el propio fallo del GP de
// Baréin quedara excluido del test.
const NOCTURNAS = new Set([
  "f1_sgp", "f1_lv", "f1_qat", "f1_adu", "f2_qat", "f2_adu",
  "motogp_qat", "moto2_qat", "moto3_qat", "fa_vegas",
  "nascar_rich", "nascar_day", "nascar_bristol", "nascar_lv",
  "xfinity_day", "xfinity_bri", "xfinity_lv", "trucks_bri",
]);

describe("horarios del calendario", () => {
  it("ninguna carrera empieza de madrugada en hora local del circuito", () => {
    const raros = [];
    for (const r of UPCOMING_RACES) {
      const lon = longitudDe(r.circuit);
      if (lon == null) continue;
      if (NOCTURNAS.has(r.key)) continue;
      const h = horaLocal(r.ts, lon);
      // Las diurnas reales van de 8:30 a 20:30 solares: la ventana deja
      // margen a ambos lados sin dejar pasar un salto de varias horas.
      if (h < 7 || h > 21.5) {
        raros.push(`${r.series} · ${r.name} · ${h.toFixed(1)}h local (${r.circuit})`);
      }
    }
    expect(raros).toEqual([]);
  });

  it("el orden del domingo de MotoGP es Moto3, Moto2 y MotoGP", () => {
    const dia = (ts) => new Date(ts).toISOString().slice(0, 10);
    const porDia = {};
    for (const r of UPCOMING_RACES) {
      if (!["MotoGP", "Moto2", "Moto3"].includes(r.series)) continue;
      (porDia[dia(r.ts)] = porDia[dia(r.ts)] || {})[r.series] = r.ts;
    }
    for (const [d, s] of Object.entries(porDia)) {
      if (!s.MotoGP) continue;
      if (s.Moto3) expect(s.Moto3, `${d} Moto3`).toBeLessThan(s.MotoGP);
      if (s.Moto2) expect(s.Moto2, `${d} Moto2`).toBeLessThan(s.MotoGP);
      if (s.Moto3 && s.Moto2) expect(s.Moto3, `${d} orden`).toBeLessThan(s.Moto2);
    }
  });

  it("no hay dos carreras de la misma serie a la misma hora", () => {
    const vistos = new Map();
    for (const r of UPCOMING_RACES) {
      const k = `${r.series}@${r.ts}`;
      expect(vistos.has(k), `${r.series}: ${vistos.get(k)} y ${r.name}`).toBe(false);
      vistos.set(k, r.name);
    }
  });

  it("toda carrera tiene clave única, serie, nombre y circuito", () => {
    const claves = new Set();
    for (const r of UPCOMING_RACES) {
      expect(r.key?.trim(), JSON.stringify(r)).toBeTruthy();
      expect(claves.has(r.key), `clave repetida: ${r.key}`).toBe(false);
      claves.add(r.key);
      expect(r.series?.trim()).toBeTruthy();
      expect(r.name?.trim()).toBeTruthy();
      expect(r.circuit?.trim()).toBeTruthy();
      expect(Number.isFinite(r.ts)).toBe(true);
    }
  });
});
