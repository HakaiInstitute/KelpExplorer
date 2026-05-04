import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import "./DataPage.css";
import SiteHeader from "../components/SiteHeader";

const ExtIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12">
    <path d="M3 3h6v6M9 3l-6 6" stroke="currentColor" strokeWidth="1.2" fill="none" />
  </svg>
);

const DataPage = () => {
  const location = useLocation();

  useEffect(() => {
    const hash = location.hash.replace("#", "");
    if (hash) {
      const el = document.getElementById(hash);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [location.hash]);

  const base = import.meta.env.BASE_URL;

  return (
    <div className="dp-page scrollable-container">

      <SiteHeader />

      {/* ── Hero ───────────────────────────────────────────── */}
      <section className="dp-hero">
        <div className="dp-page-inner">
          <div className="dp-hero-inner">
            <div>
              <div className="dp-hero-eye">§ Data · Products &amp; downloads · v2.1</div>
              <h1 className="dp-hero-h1">Data <em>products</em>.</h1>
            </div>
            <div className="dp-hero-meta">
              <b>About this catalogue</b>
              <div>Four canopy datasets, one trend method. Each entry lists scope, scale, and how to access the raw data.</div>
              <hr />
              <b>Last revised</b>
              <div>1 May 2026 · Hakai Institute, CoastConnect</div>
            </div>
          </div>
          <p className="dp-lede">
            KelpExplorer provides access to <em>three distinct kelp canopy datasets</em>, derived
            from different remote-sensing platforms. Each offers unique trade-offs in spatial
            resolution, temporal coverage, and geographic extent.
          </p>
        </div>
      </section>

      {/* ── Index strip ────────────────────────────────────── */}
      <nav className="dp-index">
        <div className="dp-index-grid">
          <a href="#landsat" className="dp-index-item">
            <span className="dp-index-num">01 · Satellite · Moderate</span>
            <span className="dp-index-nm">Landsat</span>
            <span className="dp-index-sc">1985 — 2023 · 30 m</span>
          </a>
          <a href="#planet" className="dp-index-item">
            <span className="dp-index-num">02 · Satellite · High <span className="dp-beta-tag">[BETA]</span></span>
            <span className="dp-index-nm">Planet</span>
            <span className="dp-index-sc">2021 — 2025 · 3 m</span>
          </a>
          <a href="#aco" className="dp-index-item">
            <span className="dp-index-num">03 · Aircraft · Very high</span>
            <span className="dp-index-nm">ACO</span>
            <span className="dp-index-sc">2020 — 2024 · 0.1 m</span>
          </a>
          <a href="#drone" className="dp-index-item">
            <span className="dp-index-num">04 · Drone · Ultra</span>
            <span className="dp-index-nm">Drone (RPAS)</span>
            <span className="dp-index-sc">2015 — 2025 · {"<"} 0.05 m</span>
          </a>
          <a href="#trend" className="dp-index-item">
            <span className="dp-index-num">⌗ · Method</span>
            <span className="dp-index-nm">Trend analysis</span>
            <span className="dp-index-sc">OLS regression</span>
          </a>
        </div>
      </nav>

      {/* ── DS 01 · Landsat ────────────────────────────────── */}
      <section className="dp-ds-block" id="landsat">
        <div className="dp-page-inner">
          <div className="dp-ds-eye">
            § 01 <span className="dp-line" /> Satellite · Moderate resolution
          </div>
          <div className="dp-ds-grid">
            <div>
              <h2 className="dp-ds-title">Landsat-derived <em>kelp data</em>.</h2>
              <p className="dp-ds-desc">
                Landsat provides the longest continuous satellite record of kelp canopy extent.
                These datasets enable analysis of <em>long-term trends</em>, seasonal patterns, and
                responses to climatic events across entire coastlines.
              </p>

              <div className="dp-specs">
                <div className="dp-specs-row"><div className="dp-k">Resolution</div><div className="dp-v">Moderate · 30 m pixels</div></div>
                <div className="dp-specs-row"><div className="dp-k">Coverage</div><div className="dp-v">Central &amp; North Coast (coast-wide coming soon)</div></div>
                <div className="dp-specs-row"><div className="dp-k">Temporal range</div><div className="dp-v">Annual · 1985 — 2023</div></div>
                <div className="dp-specs-row"><div className="dp-k">Representation</div><div className="dp-v">Raster · kelp detections as % of satellite passes</div></div>
                <div className="dp-specs-row"><div className="dp-k">Format</div><div className="dp-v">GeoTIFF · available upon request</div></div>
              </div>

              <div className="dp-sub-h">Best for</div>
              <ul className="dp-list">
                <li>Long-term trend analysis</li>
                <li>Coast-wide kelp monitoring</li>
                <li>Climate impact studies</li>
                <li>Seasonal and inter-annual variability</li>
              </ul>

              <div className="dp-limits">
                <b>Limitations</b>
                Moderate resolution may miss small, sparse, and nearshore kelp forests; cloud cover can limit data availability.
              </div>

              <div className="dp-links">
                <a className="dp-link" href="https://doi.org/10.21966/xc7x-9207" target="_blank" rel="noopener noreferrer">
                  Metadata record <ExtIcon />
                </a>
              </div>

              <div className="dp-attribution">
                <div className="dp-attr-label">Data Attribution &amp; Credits</div>
                <div className="dp-attr-body">
                  <div className="dp-attr-logos">
                    <img src={`${base}images/hakai_logo.jpg`} alt="Hakai Institute" className="dp-attr-logo" />
                    <img src={`${base}images/whoi_logo.png`} alt="Woods Hole Oceanographic Institution" className="dp-attr-logo" />
                  </div>
                  <p>
                    Co-produced by the Woods Hole Oceanographic Institution and the Hakai Institute.
                    Part of KelpWatch. Funding supported by the Tula Foundation.
                  </p>
                </div>
              </div>
            </div>

            <figure className="dp-ds-fig">
              <div className="dp-figure dp-figure-photo">
                <img src={`${base}images/landsat_data_img.jpg`} alt="Landsat kelp data visualization" className="dp-photo" />
                <div className="dp-figure-label">FIG. 01.1 · LANDSAT 8/9 · % DETECTIONS</div>
              </div>
              <figcaption className="dp-fig-cap">
                <span className="dp-fig-num">Fig. 01.1</span>
                Detections aggregated across all cloud-free passes for a season. A single 30 m cell can sit on or off a fringing kelp bed. Imagery © USGS.
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* ── DS 02 · Planet ─────────────────────────────────── */}
      <section className="dp-ds-block" id="planet">
        <div className="dp-page-inner">
          <div className="dp-ds-eye">
            § 02 <span className="dp-line" /> Satellite · High resolution <span className="dp-pill">Beta</span>
          </div>
          <div className="dp-ds-grid">
            <div>
              <h2 className="dp-ds-title">Planet-derived <em>kelp data</em>.</h2>

              <div className="dp-beta-note">
                <b>Note about beta products</b>
                These data are currently being validated and are provided here to inform future decisions about data types and representation within KelpExplorer.
              </div>

              <p className="dp-ds-desc">
                Planet's constellation of small satellites delivers <em>3 m</em> imagery and
                near-daily revisits — enough to detect small, fringing nearshore beds that Landsat
                misses, and to capture more low-tide, cloud-free moments along the BC coast.
              </p>

              <div className="dp-specs">
                <div className="dp-specs-row"><div className="dp-k">Resolution</div><div className="dp-v">High · 3 m</div></div>
                <div className="dp-specs-row"><div className="dp-k">Coverage</div><div className="dp-v">Central Coast (coast-wide coming soon)</div></div>
                <div className="dp-specs-row"><div className="dp-k">Temporal range</div><div className="dp-v">2021 — 2025</div></div>
                <div className="dp-specs-row"><div className="dp-k">Representation</div><div className="dp-v">Annual maximum surface canopy extent · raster</div></div>
              </div>

              <div className="dp-sub-h">Best for</div>
              <ul className="dp-list">
                <li>Fine-scale kelp mapping</li>
                <li>Detecting small and nearshore kelp beds</li>
                <li>Monitoring short-term and seasonal change</li>
                <li>Validating and complementing other satellite-derived products (e.g. Landsat)</li>
              </ul>

              <div className="dp-limits">
                <b>Limitations</b>
                Shorter temporal record limits long-term trend analysis; cloud cover can reduce data availability, particularly along BC's coast; data access and processing costs are higher than open-access sensors such as Landsat.
              </div>
            </div>

            <figure className="dp-ds-fig">
              <div className="dp-figure dp-figure-photo">
                <img src={`${base}images/Planet.png`} alt="Planet kelp data visualization" className="dp-photo" />
                <div className="dp-figure-label">FIG. 02.1 · PLANETSCOPE · 3 m EXTENT</div>
              </div>
              <figcaption className="dp-fig-cap">
                <span className="dp-fig-num">Fig. 02.1</span>
                Annual maximum canopy extent at 3 m. Fringing edges held by small patches that Landsat would smear into a single mixed pixel. Imagery © Planet Labs PBC.
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* ── DS 03 · ACO ────────────────────────────────────── */}
      <section className="dp-ds-block" id="aco">
        <div className="dp-page-inner">
          <div className="dp-ds-eye">
            § 03 <span className="dp-line" /> Aircraft · Very high resolution
          </div>
          <div className="dp-ds-grid">
            <div>
              <h2 className="dp-ds-title">Airborne Coastal Observatory <em>(ACO)</em>.</h2>
              <p className="dp-ds-desc">
                The Airborne Coastal Observatory uses a Phase One metric camera mounted on a
                fixed-wing aircraft to deliver kelp canopy maps across broader coastal regions.
                ACO data <em>bridges the gap</em> between drone-scale detail and satellite-scale
                coverage.
              </p>

              <div className="dp-specs">
                <div className="dp-specs-row"><div className="dp-k">Resolution</div><div className="dp-v">High · 10 — 20 cm</div></div>
                <div className="dp-specs-row"><div className="dp-k">Coverage</div><div className="dp-v">Regional coastal surveys</div></div>
                <div className="dp-specs-row"><div className="dp-k">Temporal range</div><div className="dp-v">Annual · 2020 — 2024</div></div>
                <div className="dp-specs-row"><div className="dp-k">Representation</div><div className="dp-v">Polygons of kelp extents</div></div>
                <div className="dp-specs-row"><div className="dp-k">Format</div><div className="dp-v">File Geodatabase Feature Class · available upon request</div></div>
              </div>

              <div className="dp-sub-h">Best for</div>
              <ul className="dp-list">
                <li>Regional kelp assessments of species-level forest extent</li>
                <li>Detailed coastline mapping</li>
                <li>Ground-truthing and validation of satellite-derived products</li>
              </ul>

              <div className="dp-limits">
                <b>Limitations</b>
                Campaign-based availability; not continuous temporal coverage.
              </div>

              <div className="dp-links">
                <a className="dp-link" href="https://doi.org/10.21966/kqzp-f639" target="_blank" rel="noopener noreferrer">
                  Metadata · 2020 — 2022 <ExtIcon />
                </a>
                <a className="dp-link" href="https://doi.org/10.21966/qs1b-g693" target="_blank" rel="noopener noreferrer">
                  Metadata · 2023 <ExtIcon />
                </a>
                <a className="dp-link" href="https://doi.org/10.21966/w08z-zk15" target="_blank" rel="noopener noreferrer">
                  Metadata · 2024 <ExtIcon />
                </a>
              </div>
            </div>

            <figure className="dp-ds-fig">
              <div className="dp-figure dp-figure-photo">
                <img src={`${base}images/aco_data_img.jpg`} alt="ACO kelp data visualization" className="dp-photo" />
                <div className="dp-figure-label">FIG. 03.1 · ACO · 4-BAND · 0.1 m</div>
              </div>
              <figcaption className="dp-fig-cap">
                <span className="dp-fig-num">Fig. 03.1</span>
                Fixed-wing 4-band image (0.1 m resolution) shown in false colour over a complex reef with kelp forests present. Image courtesy of the Hakai Institute.
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* ── DS 04 · Drone ──────────────────────────────────── */}
      <section className="dp-ds-block" id="drone">
        <div className="dp-page-inner">
          <div className="dp-ds-eye">
            § 04 <span className="dp-line" /> Drone · Ultra-high resolution
          </div>
          <div className="dp-ds-grid">
            <div>
              <h2 className="dp-ds-title">Drone <em>kelp data</em>.</h2>
              <p className="dp-ds-desc">
                Drone surveys capture the highest-resolution imagery of kelp canopy available.
                These datasets provide <em>centimetre-scale detail</em> — enabling precise mapping
                of individual plants and canopy structure.
              </p>
              <p className="dp-ds-desc dp-ds-desc-sm">
                The data package includes:<br />
                · Polygon vector features of canopy kelp<br />
                · Polygon vector features of the area of interest (AOI) of each monitoring site<br />
                · A metadata report describing imagery collection, orthomosaic generation, and kelp delineation methods<br />
                · A data dictionary describing the polygon attribute schema
              </p>

              <div className="dp-specs">
                <div className="dp-specs-row"><div className="dp-k">Resolution</div><div className="dp-v">Ultra-high · centimetre-scale</div></div>
                <div className="dp-specs-row"><div className="dp-k">Coverage</div><div className="dp-v">11 small sites · Central Coast of BC</div></div>
                <div className="dp-specs-row"><div className="dp-k">Temporal range</div><div className="dp-v">Annual · 2015 — 2025</div></div>
                <div className="dp-specs-row"><div className="dp-k">Representation</div><div className="dp-v">Polygons of kelp extents</div></div>
                <div className="dp-specs-row"><div className="dp-k">Format</div><div className="dp-v">File Geodatabase Feature Class</div></div>
              </div>

              <div className="dp-sub-h">Best for</div>
              <ul className="dp-list">
                <li>Detailed site assessments of species-level canopy extent</li>
                <li>Monitoring small-scale restoration projects</li>
                <li>Research requiring fine-scale canopy metrics</li>
              </ul>

              <div className="dp-limits">
                <b>Limitations</b>
                Limited geographic extent; data availability depends on survey campaigns.
              </div>

              <div className="dp-links">
                <a className="dp-link" href="https://doi.org/10.21966/9cbv-ra30" target="_blank" rel="noopener noreferrer">
                  Metadata record <ExtIcon />
                </a>
                <a
                  className="dp-link dp-link-primary"
                  href="https://github.com/HakaiInstitute/kelp-drone-mapping-data/archive/refs/tags/v1.0.zip"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  ↓ Download .zip · 42.6 MB
                </a>
              </div>
            </div>

            <figure className="dp-ds-fig">
              <div className="dp-figure dp-figure-photo">
                <img src={`${base}images/drone_data_img.jpg`} alt="Drone kelp data visualization" className="dp-photo" />
                <div className="dp-figure-label">FIG. 04.1 · DRONE · ORTHOMOSAIC</div>
              </div>
              <figcaption className="dp-fig-cap">
                <span className="dp-fig-num">Fig. 04.1</span>
                Example of kelp species data derived from drone imagery at a long-term monitoring site. AOI in ochre. Image courtesy of the Hakai Institute.
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* ── Trend analysis ─────────────────────────────────── */}
      <section className="dp-trend-section" id="trend">
        <div className="dp-page-inner">
          <div className="dp-ds-eye">
            ⌗ <span className="dp-line" /> Method · Statistical analysis
          </div>
          <div className="dp-trend-grid">
            <div>
              <h2 className="dp-trend-h2">Trend analysis <em>methodology</em>.</h2>
              <p className="dp-ds-desc" style={{ marginBottom: 0 }}>
                Temporal trends in kelp canopy area are calculated using{" "}
                <em>ordinary least-squares</em> (OLS) linear regression. For each selected area —
                hexagon, region, or survey site — the regression fits a line through annual
                kelp-area measurements to estimate the rate of change over time.
              </p>

              <div className="dp-sub-h">Statistical measures displayed</div>
              <div className="dp-trend-stats">
                <div className="dp-trend-stat">
                  <div className="dp-sym">β</div>
                  <div>
                    <div className="dp-stat-lab">Slope · m² / yr</div>
                    <div className="dp-stat-desc">
                      The estimated annual change in kelp canopy area. Positive values indicate
                      increasing kelp coverage; negative values indicate decline.
                    </div>
                  </div>
                </div>
                <div className="dp-trend-stat">
                  <div className="dp-sym">R²</div>
                  <div>
                    <div className="dp-stat-lab">Coefficient of determination</div>
                    <div className="dp-stat-desc">
                      The proportion of variance in kelp area explained by the linear trend. Values
                      closer to 1 indicate a stronger linear relationship.
                    </div>
                  </div>
                </div>
                <div className="dp-trend-stat">
                  <div className="dp-sym">p</div>
                  <div>
                    <div className="dp-stat-lab">p-value · significance</div>
                    <div className="dp-stat-desc">
                      Statistical significance of the trend. Trends are only displayed when p &lt; 0.05
                      — less than 5% probability the trend occurred by chance.
                    </div>
                  </div>
                </div>
              </div>

              <div className="dp-trend-considerations">
                <div className="dp-sub-h">Important considerations</div>
                <ul className="dp-list">
                  <li>Trends are calculated using only years with valid data; years with insufficient satellite coverage are excluded from the regression.</li>
                  <li>A minimum of five years of data is required to display a trend line.</li>
                  <li>Trends reflect long-term patterns and may not capture short-term variability or non-linear changes in kelp populations.</li>
                  <li>For drone and ACO data, separate trend lines are calculated for each kelp species where sufficient data exists.</li>
                </ul>
              </div>
            </div>

            <div className="dp-trend-chart-wrap">
              <div className="dp-trend-chart">
                <div className="dp-trend-chart-eye">
                  <span>Fig. ⌗ · Hex M-7C · 1985 — 2023</span>
                  <span>β = −12.3 m²/yr</span>
                </div>
                <svg
                  className="dp-trend-svg"
                  viewBox="0 0 400 300"
                  preserveAspectRatio="none"
                >
                  {/* Axes */}
                  <g stroke="oklch(0.78 0.015 85)" strokeWidth="0.7" fill="none">
                    <line x1="40" y1="50" x2="40" y2="250" />
                    <line x1="40" y1="250" x2="380" y2="250" />
                    <line x1="40" y1="100" x2="380" y2="100" strokeDasharray="2 4" opacity="0.6" />
                    <line x1="40" y1="150" x2="380" y2="150" strokeDasharray="2 4" opacity="0.6" />
                    <line x1="40" y1="200" x2="380" y2="200" strokeDasharray="2 4" opacity="0.6" />
                  </g>
                  {/* Axis labels */}
                  <g fontFamily="JetBrains Mono, monospace" fontSize="8" fill="oklch(0.45 0.01 240)" letterSpacing="0.8">
                    <text x="34" y="103" textAnchor="end">9k</text>
                    <text x="34" y="153" textAnchor="end">6k</text>
                    <text x="34" y="203" textAnchor="end">3k</text>
                    <text x="34" y="253" textAnchor="end">0</text>
                    <text x="40" y="265">{"'85"}</text>
                    <text x="120" y="265">{"'95"}</text>
                    <text x="200" y="265">{"'05"}</text>
                    <text x="280" y="265">{"'15"}</text>
                    <text x="360" y="265">{"'23"}</text>
                  </g>
                  {/* 95% CI band */}
                  <path d="M40,90 L380,200 L380,222 L40,112 Z" fill="oklch(0.42 0.07 60 / 0.12)" />
                  {/* Regression line */}
                  <line x1="40" y1="100" x2="380" y2="212" stroke="oklch(0.42 0.07 60)" strokeWidth="1.4" strokeDasharray="4 3" />
                  {/* Annual data points */}
                  <g fill="oklch(0.3 0.05 200)">
                    <circle cx="48"  cy="115" r="2.5" /><circle cx="56"  cy="98"  r="2.5" /><circle cx="64"  cy="105" r="2.5" />
                    <circle cx="80"  cy="120" r="2.5" /><circle cx="96"  cy="135" r="2.5" /><circle cx="112" cy="118" r="2.5" />
                    <circle cx="128" cy="125" r="2.5" /><circle cx="144" cy="142" r="2.5" /><circle cx="160" cy="155" r="2.5" />
                    <circle cx="176" cy="138" r="2.5" /><circle cx="192" cy="148" r="2.5" /><circle cx="208" cy="160" r="2.5" />
                    <circle cx="224" cy="172" r="2.5" /><circle cx="240" cy="158" r="2.5" /><circle cx="256" cy="180" r="2.5" />
                    <circle cx="272" cy="195" r="2.5" /><circle cx="288" cy="186" r="2.5" /><circle cx="304" cy="200" r="2.5" />
                    <circle cx="320" cy="215" r="2.5" /><circle cx="336" cy="208" r="2.5" /><circle cx="352" cy="222" r="2.5" />
                    <circle cx="368" cy="218" r="2.5" />
                  </g>
                  {/* Annotation */}
                  <g fontFamily="JetBrains Mono, monospace" fontSize="8" fill="oklch(0.42 0.07 60)" letterSpacing="0.8">
                    <line x1="200" y1="156" x2="240" y2="130" stroke="oklch(0.42 0.07 60)" strokeWidth="0.5" />
                    <text x="244" y="128">Regression β · R² = 0.71 · p &lt; 0.001</text>
                  </g>
                </svg>
              </div>
              <div className="dp-fig-cap">
                <span className="dp-fig-num">Fig. ⌗.1</span>
                OLS regression on a single hexagon's annual canopy area. Significant decline (β ≈ −12 m²/yr); 95% CI shaded.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Footer ─────────────────────────────────────────── */}
      <footer className="dp-footer">
        <div className="dp-page-inner">
          <div className="dp-footer-baseline">
            <span>© Hakai Institute · 2026</span>
            <span>CC-BY 4.0 where applicable · Landsat imagery © USGS · Planet imagery © Planet Labs PBC</span>
          </div>
        </div>
      </footer>

    </div>
  );
};

export default DataPage;
