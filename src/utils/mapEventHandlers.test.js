import { describe, it, expect } from "vitest";
import { createSimpleKelpPopupHTML, calculateKelpData } from "./mapEventHandlers";

describe("createSimpleKelpPopupHTML", () => {
  it("shows the kelp area when a value exists", () => {
    const html = createSimpleKelpPopupHTML({
      title: "Planet Hexagon",
      year: 2025,
      kelpValueM2: 12345.6,
    });

    expect(html).toContain("Planet Hexagon");
    expect(html).toContain("2025");
    expect(html).toContain("Kelp (m²):");
    expect(html).toContain((12346).toLocaleString());
    expect(html).not.toContain("Insufficient data");
  });

  it("shows a surveyed-but-empty area as 0 m²", () => {
    const html = createSimpleKelpPopupHTML({
      title: "Planet Hexagon",
      year: 2025,
      kelpValueM2: 0,
    });

    expect(html).toContain("Kelp (m²):</strong> 0");
    expect(html).not.toContain("Insufficient data");
  });

  it("shows insufficient data instead of 0 when the value is null", () => {
    const html = createSimpleKelpPopupHTML({
      title: "Planet Hexagon",
      year: 2025,
      kelpValueM2: null,
    });

    expect(html).toContain("Insufficient data in 2025");
    expect(html).not.toContain("Kelp (m²)");
  });

  it("shows insufficient data when the value is missing entirely", () => {
    const html = createSimpleKelpPopupHTML({
      title: "Sentinel-2 Hexagon",
      year: 2021,
    });

    expect(html).toContain("Insufficient data in 2021");
    expect(html).not.toContain("Kelp (m²)");
  });

  it("renders extra rows alongside a missing value", () => {
    const html = createSimpleKelpPopupHTML({
      title: "DFO Region: 7",
      year: 1990,
      kelpValueM2: null,
      extraRows: ["<strong>Percent Mapped:</strong> 42.0%"],
    });

    expect(html).toContain("Insufficient data in 1990");
    expect(html).toContain("Percent Mapped:");
  });
});

describe("calculateKelpData", () => {
  it("flags satellite hexagons with no value for the year as having no data", () => {
    const result = calculateKelpData("satellite", { nKelp_Sum_2016: null }, 2016);
    expect(result.hasData).toBe(false);
  });

  it("treats a satellite value of 0 as real data", () => {
    const result = calculateKelpData("satellite", { nKelp_Sum_2016: 0 }, 2016);
    expect(result.hasData).toBe(true);
    expect(result.totalKelp).toBe(0);
  });
});
