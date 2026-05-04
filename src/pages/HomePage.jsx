import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import SiteHeader from "../components/SiteHeader";
import "./HomePage.css";

function HomePage() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const els = document.querySelectorAll("[data-reveal]");
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("lp-in");
            observer.unobserve(e.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="homepage-container scrollable-container">
      <SiteHeader />

      {/* Hero */}
      <section className="lp-hero">
        <div className="lp-hero-photo">
          <img
            src={`${import.meta.env.BASE_URL}images/20210809_Kelp-Mapping_Owen-Bay-2.jpg`}
            alt=""
            aria-hidden="true"
          />
        </div>
        <span className="lp-hero-photo-label">Fig. A · Surface canopy, Owen Bay · 2021</span>

        <div className="lp-hero-inner">
          <div className="lp-hero-eyebrow">
            <span className="lp-dot" />
            <span>An atlas of British Columbia's kelp forests</span>
            <span className="lp-sep" />
            <span>Hakai Institute · CoastConnect</span>
          </div>

          <h1 className="lp-hero-headline">
            Forty years
            <br />
            of <em>kelp</em>,
            <br />
            mapped.
          </h1>

          <p className="lp-hero-sub">
            KelpExplorer brings together satellite, aerial, and drone observations into a single,
            open atlas of where — and how — kelp forests grow along the British Columbia coast,
            from 1984 to today.
          </p>

          <div className="lp-hero-meta">
            <div>
              <div className="lp-val">
                40<sub>yrs</sub>
              </div>
              <div className="lp-lab">Landsat record</div>
            </div>
            <div>
              <div className="lp-val">
                2<sub>spp.</sub>
              </div>
              <div className="lp-lab">Giant · Bull</div>
            </div>
            <div>
              <div className="lp-val">5</div>
              <div className="lp-lab">Sensor platforms</div>
            </div>
            <div>
              <div className="lp-val">
                27k<sub>km²</sub>
              </div>
              <div className="lp-lab">Coastline covered</div>
            </div>
          </div>

          <div className="lp-hero-cta-row">
            <Link to="/map" className="lp-hero-cta">
              Open the atlas
              <svg
                className="lp-arr"
                width="18"
                height="10"
                viewBox="0 0 18 10"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M1 5h15m0 0L12 1m4 4l-4 4"
                  stroke="currentColor"
                  strokeWidth="1.25"
                  strokeLinecap="square"
                />
              </svg>
            </Link>
            <span className="lp-hero-scroll">Scroll to read · ↓</span>
          </div>
        </div>
      </section>

      {/* § 01 — Opening article */}
      <section className="lp-opener">
        <div className="lp-page">
          <div className="lp-opener-grid">
            <aside className="lp-opener-marginalia">
              <div>§ 01</div>
              <b>Why an atlas</b>
              British Columbia holds one of the world's largest concentrations of surface-canopy
              kelp — yet up-to-date maps remain patchy across much of the coast.
            </aside>
            <article className="lp-opener-body" data-reveal>
              <p className="lp-opener-lede">
                Kelp forests are <em>dynamic</em> — shaped by storms, heatwaves, grazers, and the
                slow pressure of a changing ocean. To see them clearly requires both long memory
                and close attention.
              </p>
              <p className="lp-drop-cap">
                This atlas is built from four decades of Earth-observation satellites, a decade of
                fixed-wing aerial surveys, and tens of thousands of low-altitude drone flights flown
                with partner Nations and research programs. Each sensor sees the canopy at a
                different scale; taken together, they make the invisible visible.
              </p>
              <p>
                We publish every layer, every year, every hexagon — alongside clear documentation
                of what we can and cannot observe. The goal is a shared, trustworthy reference that
                supports stewardship decisions grounded in both scientific data and local knowledge.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* § 02 — Data sources */}
      <section className="lp-data-sources">
        <div className="lp-page">
          <div className="lp-ds-head">
            <div>
              <div className="lp-eyebrow">§ 02 · Methodology</div>
              <h2 className="lp-ds-title">
                Three lenses on the <em>same forest</em>.
              </h2>
            </div>
            <p className="lp-ds-desc">
              Each mapping platform answers a different question. Satellites see the long arc of
              change; aircraft resolve individual plants across a region; drones reveal species
              mixture at a cove. KelpExplorer layers all three so trends hold up at every scale.
            </p>
          </div>

          <div className="lp-ds-grid">
            <div className="lp-ds-card" data-reveal>
              <span className="lp-ds-card-num">01 / Orbital</span>
              <div className="lp-ds-card-icon" aria-hidden="true">
                <svg width="26" height="26" viewBox="0 0 26 26" fill="none">
                  <circle cx="13" cy="13" r="4" stroke="currentColor" strokeWidth="1.25" />
                  <ellipse
                    cx="13"
                    cy="13"
                    rx="11"
                    ry="4.2"
                    stroke="currentColor"
                    strokeWidth="1.25"
                    transform="rotate(-30 13 13)"
                  />
                </svg>
              </div>
              <div className="lp-ds-card-title">Satellite</div>
              <div className="lp-ds-card-desc">
                Landsat, Sentinel-2, and PlanetScope. Coast-wide coverage, regular revisits, a
                four-decade baseline — with a 30-m pixel that can miss a fringing shoreline.
              </div>
              <div className="lp-ds-card-stats">
                <div>
                  <div className="lp-v">1984</div>
                  <div className="lp-k">First image</div>
                </div>
                <div>
                  <div className="lp-v">8–16d</div>
                  <div className="lp-k">Revisit</div>
                </div>
                <div>
                  <div className="lp-v">30m</div>
                  <div className="lp-k">Pixel</div>
                </div>
              </div>
            </div>

            <div className="lp-ds-card" data-reveal>
              <span className="lp-ds-card-num">02 / Airborne</span>
              <div className="lp-ds-card-icon" aria-hidden="true">
                <svg width="26" height="26" viewBox="0 0 26 26" fill="none">
                  <path
                    d="M2 14l11-3 4-7 3 1-2 7 6 .5-1 2-6.5.5-3 6-3-1 1-6L2 16z"
                    stroke="currentColor"
                    strokeWidth="1.1"
                    fill="none"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <div className="lp-ds-card-title">Fixed-wing aircraft</div>
              <div className="lp-ds-card-desc">
                Hakai's Airborne Coastal Observatory. Ten-centimetre resolution at regional scale,
                with enough detail to tell giant kelp from bull kelp on the water.
              </div>
              <div className="lp-ds-card-stats">
                <div>
                  <div className="lp-v">2020</div>
                  <div className="lp-k">Program start</div>
                </div>
                <div>
                  <div className="lp-v">~10cm</div>
                  <div className="lp-k">Resolution</div>
                </div>
                <div>
                  <div className="lp-v">2</div>
                  <div className="lp-k">Species</div>
                </div>
              </div>
            </div>

            <div className="lp-ds-card" data-reveal>
              <span className="lp-ds-card-num">03 / Local</span>
              <div className="lp-ds-card-icon" aria-hidden="true">
                <svg width="26" height="26" viewBox="0 0 26 26" fill="none">
                  <rect x="11" y="11" width="4" height="4" stroke="currentColor" strokeWidth="1.25" />
                  <circle cx="6" cy="6" r="3" stroke="currentColor" strokeWidth="1.1" />
                  <circle cx="20" cy="6" r="3" stroke="currentColor" strokeWidth="1.1" />
                  <circle cx="6" cy="20" r="3" stroke="currentColor" strokeWidth="1.1" />
                  <circle cx="20" cy="20" r="3" stroke="currentColor" strokeWidth="1.1" />
                  <path
                    d="M9 9l2 2m4 0l2-2m-4 6l-2 2m4 0l2-2"
                    stroke="currentColor"
                    strokeWidth="1.1"
                  />
                </svg>
              </div>
              <div className="lp-ds-card-title">Drone</div>
              <div className="lp-ds-card-desc">
                RPAS surveys flown with First Nations partners and research teams. Sub-5-centimetre
                imagery that resolves individual plants — the ground-truth for everything above.
              </div>
              <div className="lp-ds-card-stats">
                <div>
                  <div className="lp-v">2015</div>
                  <div className="lp-k">Earliest</div>
                </div>
                <div>
                  <div className="lp-v">&lt;5cm</div>
                  <div className="lp-k">Resolution</div>
                </div>
                <div>
                  <div className="lp-v">80+</div>
                  <div className="lp-k">Sites</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Map preview */}
      <section className="lp-map-preview">
        <div className="lp-page">
          <div className="lp-mp-head">
            <h2>
              The atlas, <em>live.</em>
            </h2>
            <p className="lp-mp-annot">
              Fig. B — Landsat-derived kelp canopy, central coast of Vancouver Island. Hexagons
              aggregate pixel-level observations; colour encodes total canopy area in square metres.
            </p>
          </div>

          <div className="lp-mp-frame" data-reveal>
            <img
              src={`${import.meta.env.BASE_URL}images/map-preview.png`}
              alt="Map preview showing kelp canopy data along the BC coast"
              className="lp-mp-img"
            />
            <div className="lp-mp-overlay">
              <div className="lp-mp-overlay-title">Landsat · 2023</div>
              <div className="lp-mp-overlay-val">
                Total canopy <span>·</span> 6,420 km²
              </div>
              <div className="lp-mp-overlay-bar" />
              <div className="lp-mp-overlay-scale">
                <span>0 m²</span>
                <span>Max observed</span>
              </div>
            </div>
            <Link to="/map" className="lp-mp-cta">
              Open full atlas
              <svg width="16" height="10" viewBox="0 0 16 10" fill="none" aria-hidden="true">
                <path
                  d="M1 5h13m0 0L10 1m4 4l-4 4"
                  stroke="currentColor"
                  strokeWidth="1.25"
                  strokeLinecap="square"
                />
              </svg>
            </Link>
          </div>

          <div className="lp-figure-caption">
            <span className="lp-fig-num">Fig. B</span>
            Preview of kelp canopy — Landsat, 2023. Reproduced from the full interactive atlas.
            Source: Hakai Institute / USGS Landsat.
          </div>
        </div>
      </section>

      {/* § 03 — Methodology teaser */}
      <section className="lp-methodology">
        <div className="lp-page">
          <div className="lp-mt-grid">
            <div>
              <div className="lp-eyebrow" style={{ marginBottom: "1rem" }}>
                § 03 · Reading the atlas
              </div>
              <h2 className="lp-mt-title">
                How to read a <em>hexagon</em>.
              </h2>
              <p className="lp-body" style={{ marginTop: "1.25rem", maxWidth: "42ch" }}>
                A brief guide to what you'll see in the map — why we aggregate to hexagons, what
                each colour means, and where the data stops.
              </p>
              <Link
                to="/methods"
                className="lp-btn lp-btn-ghost"
                style={{ marginTop: "1.75rem" }}
              >
                Read the full methodology
                <svg width="14" height="10" viewBox="0 0 14 10" fill="none" aria-hidden="true">
                  <path d="M1 5h11m0 0L8 1m4 4l-4 4" stroke="currentColor" strokeWidth="1.2" />
                </svg>
              </Link>
            </div>

            <div className="lp-mt-list">
              <Link to="/methods" className="lp-mt-item">
                <span className="lp-mt-item-num">— i</span>
                <div>
                  <div className="lp-mt-item-title">Why hexagons?</div>
                  <div className="lp-mt-item-desc">
                    Aggregation smooths noise from clouds, glint, and mixed-pixel edges so regional
                    trends hold up.
                  </div>
                </div>
                <span className="lp-mt-item-arrow">→</span>
              </Link>
              <Link to="/methods" className="lp-mt-item">
                <span className="lp-mt-item-num">— ii</span>
                <div>
                  <div className="lp-mt-item-title">Reading the colour scale</div>
                  <div className="lp-mt-item-desc">
                    Reversed viridis: yellow indicates the least canopy, deep purple the most;
                    white is absence.
                  </div>
                </div>
                <span className="lp-mt-item-arrow">→</span>
              </Link>
              <Link to="/methods" className="lp-mt-item">
                <span className="lp-mt-item-num">— iii</span>
                <div>
                  <div className="lp-mt-item-title">What's excluded, and why</div>
                  <div className="lp-mt-item-desc">
                    Hexagons below a minimum-observed threshold are dropped — ephemeral patches
                    don't make reliable trends.
                  </div>
                </div>
                <span className="lp-mt-item-arrow">→</span>
              </Link>
              <Link to="/methods" className="lp-mt-item">
                <span className="lp-mt-item-num">— iv</span>
                <div>
                  <div className="lp-mt-item-title">Limits of each sensor</div>
                  <div className="lp-mt-item-desc">
                    Tide, cloud, and season affect every platform differently. We document each.
                  </div>
                </div>
                <span className="lp-mt-item-arrow">→</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* § 04 — Stewardship */}
      <section className="lp-stewardship">
        <div className="lp-page">
          <div className="lp-st-grid">
            <div>
              <div className="lp-st-label">§ 04 — Land &amp; Sea</div>
              <div className="lp-kicker">
                KelpExplorer is developed on the unceded territories of Coast Salish,
                Nuu-chah-nulth, Kwakwaka'wakw, Haíɫzaqv, Nuxalk, Wuikinuxv, Kitasoo Xai'xais,
                Gitga'at, Haisla, Tsimshian, Nisga'a, and Haida Nations, among others.
              </div>
            </div>
            <div className="lp-st-body">
              <h2>Indigenous stewardship.</h2>
              <p>
                Kelp forests grow in territories where First Nations have been stewards of these
                important ecosystems for millennia. We built <em>KelpExplorer</em> to contribute
                to collaborative efforts that honour diverse ways of knowing and sustain thriving
                kelp forests for generations to come.
              </p>
              <p>
                If your work involves kelp in a specific territory, we encourage you to engage
                respectfully with local Nations — their knowledge, values, and decision-making are
                essential to meaningful and equitable stewardship.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="lp-footer">
        <div className="lp-page">
          <div className="lp-sf-grid">
            <div className="lp-sf-brand">
              <p>
                An open atlas of British Columbia's kelp forests, developed by the Hakai Institute
                in partnership with CoastConnect.
              </p>
            </div>
            <div className="lp-sf-col">
              <h5>Explore</h5>
              <Link to="/map">Map</Link>
              <Link to="/methods">Methodology</Link>
              <Link to="/data">Data downloads</Link>
            </div>
            <div className="lp-sf-col">
              <h5>Hakai Institute</h5>
              <a href="https://hakai.org" target="_blank" rel="noopener noreferrer">
                hakai.org
              </a>
            </div>
          </div>
          <div className="lp-sf-baseline">
            <span>© Hakai Institute · 2026</span>
            <span>CC-BY 4.0 where applicable · Landsat imagery © USGS</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default HomePage;
