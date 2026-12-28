import { describe, it, expect } from "vitest";
import { getTeamProfile } from "../teamProfiles.js";

describe("títulos de pilotos en las fichas de equipo", () => {
  it.each([
    ["Ferrari AF Corse", "WEC", 1],
    ["Porsche Penske Motorsport", "WEC", 1],
    ["Team Penske", "NASCAR", 5],
  ])("%s (%s) tiene %i títulos de pilotos", (nombre, serie, titulos) => {
    expect(getTeamProfile(nombre, serie)?.champ?.pilots).toBe(titulos);
  });
});
