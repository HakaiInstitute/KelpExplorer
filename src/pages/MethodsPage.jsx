import { useEffect, useRef, useState } from "react";
import { useLocation, Link } from "react-router-dom";
import SiteHeader from "../components/SiteHeader";
import "./MethodsPage.css";

const COMPARE_CAPTIONS = {
  satellite: {
    fn: "Fig. 3.1",
    txt: "The same cove observed at Landsat resolution. Notice how narrow fringing kelp is lost to mixed pixels at the shoreline.",
  },
  aircraft: {
    fn: "Fig. 3.2",
    txt: "The same cove observed by fixed-wing aircraft. Individual plants are visible, and species can be told apart.",
  },
  drone: {
    fn: "Fig. 3.3",
    txt: "The same cove observed by drone. The image resolves each plant; species and patch boundaries become exact.",
  },
};

function SatelliteViz() {
  return (
    <svg viewBox="0 0 500 420" preserveAspectRatio="xMidYMid slice">
      <rect width="500" height="420" fill="oklch(0.82 0.025 215)" />
      <path d="M-5,260 Q80,240 160,250 Q240,260 300,300 Q350,330 400,340 L500,350 L500,420 L-5,420 Z" fill="oklch(0.93 0.015 85)" />
      <g opacity="0.95">
        <path fill="oklch(0.48 0.06 165)" d="M40,230 Q70,220 90,228 Q110,236 105,248 Q85,258 60,252 Q35,246 40,230 Z" />
        <path fill="oklch(0.48 0.06 165)" d="M120,240 Q155,232 180,240 Q200,250 190,260 Q160,266 130,260 Z" />
        <path fill="oklch(0.48 0.06 165)" d="M200,260 Q235,254 260,265 Q275,275 260,285 Q225,290 200,278 Z" />
        <path fill="oklch(0.48 0.06 165)" d="M290,290 Q325,286 350,298 Q362,308 340,316 Q310,320 285,310 Z" />
        <path fill="oklch(0.48 0.06 165)" d="M380,310 Q410,306 430,318 L440,328 Q415,336 385,328 Z" />
      </g>
      <g>
        {[
          ["60","220","0.8 0.14 100"],[" 90","220","0.75 0.14 120"],["150","220","0.7 0.14 140"],["180","220","0.65 0.14 160"],
          ["60","250","0.7 0.14 140"],["90","250","0.6 0.13 175"],["120","250","0.55 0.13 200"],["150","250","0.5 0.12 230"],["180","250","0.6 0.13 175"],["210","250","0.7 0.14 140"],["240","250","0.65 0.14 160"],
          ["210","280","0.55 0.13 200"],["240","280","0.5 0.12 230"],["270","280","0.45 0.12 260"],
          ["270","310","0.55 0.13 200"],["300","310","0.5 0.12 230"],["330","310","0.6 0.13 175"],["360","310","0.7 0.14 140"],["390","310","0.65 0.14 160"],["420","310","0.75 0.14 120"],
        ].map(([x, y, c], i) => (
          <rect key={i} x={x} y={y} width="30" height="30" fill={`oklch(${c} / 0.6)`} stroke="oklch(0.3 0.02 220 / 0.35)" strokeWidth="0.5" />
        ))}
        {[["30","220"],["120","220"],["30","250"],["30","280"],["60","280"],["90","280"],["120","280"],["150","280"],["180","280"]].map(([x,y],i) => (
          <rect key={i} x={x} y={y} width="30" height="30" fill="none" stroke="oklch(0.3 0.02 220 / 0.35)" strokeWidth="0.5" />
        ))}
      </g>
      <g fill="none" stroke="oklch(0.2 0.01 240 / 0.3)" strokeWidth="0.8" strokeDasharray="2 3">
        <ellipse cx="250" cy="40" rx="280" ry="20" />
      </g>
      <g transform="translate(340,30)">
        <rect x="-8" y="-3" width="16" height="6" fill="oklch(0.2 0.01 240)" />
        <rect x="-18" y="-2" width="8" height="4" fill="oklch(0.45 0.06 240)" />
        <rect x="10" y="-2" width="8" height="4" fill="oklch(0.45 0.06 240)" />
      </g>
      <text x="20" y="30" fontFamily="JetBrains Mono, monospace" fontSize="10" fill="oklch(0.25 0.01 240)" letterSpacing="1.5">FIG. 3.1 · LANDSAT 8 · 30m PIXELS</text>
    </svg>
  );
}

function AircraftViz() {
  return (
    <svg viewBox="0 0 500 420" preserveAspectRatio="xMidYMid slice">
      <rect width="500" height="420" fill="oklch(0.82 0.025 215)" />
      <path d="M-5,260 Q80,240 160,250 Q240,260 300,300 Q350,330 400,340 L500,350 L500,420 L-5,420 Z" fill="oklch(0.93 0.015 85)" />
      <g>
        <path fill="oklch(0.52 0.08 145)" d="M40,230 Q70,220 90,228 Q110,236 105,248 Q85,258 60,252 Q35,246 40,230 Z" />
        <path fill="oklch(0.42 0.07 175)" d="M120,240 Q155,232 180,240 Q200,250 190,260 Q160,266 130,260 Z" />
        <path fill="oklch(0.52 0.08 145)" d="M200,260 Q235,254 260,265 Q275,275 260,285 Q225,290 200,278 Z" />
        <path fill="oklch(0.42 0.07 175)" d="M290,290 Q325,286 350,298 Q362,308 340,316 Q310,320 285,310 Z" />
        <path fill="oklch(0.52 0.08 145)" d="M380,310 Q410,306 430,318 L440,328 Q415,336 385,328 Z" />
        <g fill="oklch(0.45 0.07 165)">
          <circle cx="52" cy="234" r="2"/><circle cx="60" cy="240" r="2"/><circle cx="70" cy="232" r="1.8"/><circle cx="80" cy="240" r="2"/><circle cx="88" cy="234" r="1.6"/>
          <circle cx="135" cy="245" r="2"/><circle cx="145" cy="248" r="1.8"/><circle cx="155" cy="242" r="2"/><circle cx="165" cy="252" r="1.8"/>
          <circle cx="215" cy="268" r="2"/><circle cx="225" cy="275" r="1.8"/><circle cx="240" cy="270" r="2"/>
          <circle cx="300" cy="298" r="2"/><circle cx="315" cy="304" r="1.8"/><circle cx="335" cy="302" r="2"/>
          <circle cx="395" cy="316" r="2"/><circle cx="410" cy="320" r="1.8"/>
        </g>
      </g>
      <g fill="none" stroke="oklch(0.3 0.02 75 / 0.5)" strokeWidth="0.8" strokeDasharray="4 3">
        <path d="M-10,80 L510,80" />
      </g>
      <g transform="translate(250,80)">
        <path d="M-14,0 L14,0 M-4,-8 L-4,8 M-10,-1 L-10,1 M10,-1 L10,1" stroke="oklch(0.2 0.01 240)" strokeWidth="1.5" fill="none" />
        <polygon points="14,0 19,-2 19,2" fill="oklch(0.2 0.01 240)" />
        <path d="M0,4 L-70,180 L70,180 Z" fill="oklch(0.95 0.02 85 / 0.08)" stroke="oklch(0.3 0.02 220 / 0.2)" strokeWidth="0.5" strokeDasharray="2 2" />
      </g>
      <g transform="translate(20,360)" fontFamily="JetBrains Mono, monospace" fontSize="9" fill="oklch(0.25 0.01 240)">
        <rect x="0" y="0" width="10" height="6" fill="oklch(0.52 0.08 145)" />
        <text x="14" y="6" letterSpacing="0.5">Macrocystis</text>
        <rect x="100" y="0" width="10" height="6" fill="oklch(0.42 0.07 175)" />
        <text x="114" y="6" letterSpacing="0.5">Nereocystis</text>
      </g>
      <text x="20" y="30" fontFamily="JetBrains Mono, monospace" fontSize="10" fill="oklch(0.25 0.01 240)" letterSpacing="1.5">FIG. 3.2 · ACO · ~10cm PIXELS</text>
    </svg>
  );
}

function DroneViz() {
  return (
    <svg viewBox="0 0 500 420" preserveAspectRatio="xMidYMid slice">
      <rect width="500" height="420" fill="oklch(0.82 0.025 215)" />
      <path d="M-5,260 Q80,240 160,250 Q240,260 300,300 Q350,330 400,340 L500,350 L500,420 L-5,420 Z" fill="oklch(0.93 0.015 85)" />
      <g transform="translate(0,0) scale(1.6) translate(-30,-60)">
        <path fill="oklch(0.52 0.08 145)" d="M40,230 Q70,220 90,228 Q110,236 105,248 Q85,258 60,252 Q35,246 40,230 Z" />
        <path fill="oklch(0.42 0.07 175)" d="M120,240 Q155,232 180,240 Q200,250 190,260 Q160,266 130,260 Z" />
        <g fill="oklch(0.45 0.07 165)">
          <circle cx="48" cy="232" r="1"/><circle cx="52" cy="234" r="0.8"/><circle cx="56" cy="236" r="1"/>
          <circle cx="60" cy="234" r="1"/><circle cx="64" cy="238" r="0.9"/><circle cx="68" cy="236" r="1"/>
          <circle cx="72" cy="232" r="1"/><circle cx="76" cy="236" r="0.9"/><circle cx="80" cy="238" r="1"/>
          <circle cx="84" cy="234" r="1"/><circle cx="88" cy="238" r="0.8"/><circle cx="92" cy="236" r="1"/>
          <circle cx="130" cy="244" r="1"/><circle cx="135" cy="248" r="1"/><circle cx="140" cy="246" r="1"/>
          <circle cx="145" cy="250" r="0.9"/><circle cx="150" cy="244" r="1"/><circle cx="155" cy="248" r="1"/>
          <circle cx="160" cy="250" r="0.9"/><circle cx="165" cy="252" r="1"/>
        </g>
        <g stroke="oklch(0.35 0.06 165)" strokeWidth="0.4" fill="none" opacity="0.6">
          <path d="M52,234 Q53,238 52,244"/><path d="M60,234 Q61,239 60,244"/>
          <path d="M70,236 Q71,241 71,246"/><path d="M80,238 Q80,243 80,248"/>
        </g>
      </g>
      <g transform="translate(250,60)">
        <g stroke="oklch(0.2 0.01 240)" strokeWidth="1" fill="none">
          <circle cx="-8" cy="-6" r="4"/><circle cx="8" cy="-6" r="4"/>
          <circle cx="-8" cy="6" r="4"/><circle cx="8" cy="6" r="4"/>
          <rect x="-3" y="-3" width="6" height="6" fill="oklch(0.2 0.01 240)" />
          <line x1="-8" y1="-6" x2="8" y2="6"/><line x1="-8" y1="6" x2="8" y2="-6"/>
        </g>
        <path d="M0,6 L-60,140 L60,140 Z" fill="oklch(0.95 0.02 85 / 0.1)" stroke="oklch(0.3 0.02 220 / 0.25)" strokeWidth="0.5" strokeDasharray="2 2" />
      </g>
      <g transform="translate(20,360)" fontFamily="JetBrains Mono, monospace" fontSize="9" fill="oklch(0.25 0.01 240)">
        <rect x="0" y="0" width="10" height="6" fill="oklch(0.52 0.08 145)" />
        <text x="14" y="6" letterSpacing="0.5">Macrocystis</text>
        <rect x="100" y="0" width="10" height="6" fill="oklch(0.42 0.07 175)" />
        <text x="114" y="6" letterSpacing="0.5">Nereocystis</text>
      </g>
      <text x="20" y="30" fontFamily="JetBrains Mono, monospace" fontSize="10" fill="oklch(0.25 0.01 240)" letterSpacing="1.5">{"FIG. 3.3 · DRONE · <5cm PIXELS"}</text>
    </svg>
  );
}

const MethodsPage = () => {
  const location = useLocation();
  const containerRef = useRef(null);
  const [activeTab, setActiveTab] = useState("satellite");
  const [activeToc, setActiveToc] = useState("what-is-kelp");

  useEffect(() => {
    const hash = location.hash.replace("#", "");
    if (hash) {
      const el = document.getElementById(hash);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [location.hash]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const sections = container.querySelectorAll(".ab-article section[id]");
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActiveToc(e.target.id);
        });
      },
      { root: container, rootMargin: "-35% 0px -55% 0px" }
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, []);

  return (
    <div ref={containerRef} className="about-page scrollable-container">
      <SiteHeader />

      {/* Hero */}
      <div style={{ maxWidth: "var(--page-max)", margin: "0 auto", padding: "0 var(--page-gutter)" }}>
        <section className="ab-hero">
          <div className="ab-hero-inner">
            <div>
              <div className="ab-hero-eye">§ Methods · Documentation · v2.1</div>
              <h1>How the <em>atlas</em> is made.</h1>
            </div>
            <div className="ab-hero-meta">
              <b>About this document</b>
              <div>
                A plain-language companion to the data you see in KelpExplorer — what it shows,
                how it is produced, and where its limits lie.
              </div>
              <hr />
              <b>Last revised</b>
              <div>14 April 2026 · Hakai Institute, CoastConnect</div>
            </div>
          </div>
        </section>
      </div>

      {/* Content */}
      <div className="ab-content-wrap">
        {/* Sticky TOC */}
        <aside className="ab-toc">
          <div className="ab-toc-title">Contents</div>
          {[
            ["what-is-kelp", "— i · What are kelp forests"],
            ["why-map", "— ii · Why we map them"],
            ["how", "— iii · How we map them"],
            ["hexagons", "— iv · Why hexagons"],
            ["exclusions", "— v · Exclusions"],
            ["colour", "— vi · Colour & scale"],
            ["credits", "— vii · Credits"],
          ].map(([id, label]) => (
            <a key={id} href={`#${id}`} className={activeToc === id ? "on" : ""}>
              {label}
            </a>
          ))}
        </aside>

        <article className="ab-article">

          {/* §i — What are kelp forests */}
          <section id="what-is-kelp">
            <div className="ab-sec-eye">§ i <span className="ab-line" /> Primer</div>
            <h2>What are <em>kelp forests?</em></h2>
            <p className="ab-lede">
              Surface-canopy kelps are large brown algae that form dense, underwater stands in cool,
              shallow, coastal waters — the ocean's closest analogue to a forest.
            </p>
            <p>
              In British Columbia, two species dominate the canopy: <em>giant kelp</em> (
              <em>Macrocystis pyrifera</em>) and <em>bull kelp</em> (<em>Nereocystis luetkeana</em>).
              Together they create habitat for fish and invertebrates, shape coastal food webs, and
              play a measurable role in nearshore carbon cycling. They are also culturally and
              economically important to coastal First Nations and communities.
            </p>
            <figure>
              <div className="ab-figure">
                <img
                  src={`${import.meta.env.BASE_URL}images/kelpBoat.JPG`}
                  alt="Kelp canopy survey from a research vessel"
                />
              </div>
              <figcaption className="ab-figure-caption">
                <span className="ab-fig-num">Fig. 1.1</span>
                Surface canopy survey, British Columbia coast. Source: Hakai Institute.
              </figcaption>
            </figure>
          </section>

          {/* §ii — Why we map them */}
          <section id="why-map">
            <div className="ab-sec-eye">§ ii <span className="ab-line" /> Rationale</div>
            <h2>Why we <em>map</em> them.</h2>
            <p>
              Kelp forests are inherently dynamic ecosystems that fluctuate naturally with seasons,
              storms, and oceanographic conditions. Globally, research has documented widespread
              threats from climate change and human impacts — yet in British Columbia, patterns of
              change vary dramatically from region to region.
            </p>
            <p>
              Long-term data are essential for distinguishing short-term variability from more
              persistent, human-driven change. Spatial data on kelp distribution and extent
              provides a baseline against which future change can be measured.
            </p>
            <blockquote className="ab-pullquote">
              Up-to-date kelp maps remain patchy across much of the Province — meaning we still
              have an incomplete picture of where kelp is thriving, where it is declining, and why.
              <cite>— Project brief, 2024</cite>
            </blockquote>
            <p>
              KelpExplorer aims to fill this gap. It provides continuous-coverage maps and time
              series of kelp forests for British Columbia, supporting conservation prioritisation,
              evaluation of management effectiveness, marine spatial planning, and stewardship
              decisions grounded in both scientific data and local knowledge.
            </p>
          </section>

          {/* §iii — How we map them */}
          <section id="how">
            <div className="ab-sec-eye">§ iii <span className="ab-line" /> Methods</div>
            <h2>How we <em>map</em> them.</h2>
            <p>
              On KelpExplorer you'll find kelp data for British Columbia from three mapping
              platforms. Each has tradeoffs — in spatial resolution, in temporal coverage, in
              what it can resolve on the water. Select one below to see how it sees the same cove.
            </p>

            {/* Interactive comparison */}
            <div className="ab-compare">
              <div className="ab-compare-head">
                {[
                  { key: "satellite", num: "01 · Orbital", nm: "Satellite", sc: "Regional · Coast-wide" },
                  { key: "aircraft",  num: "02 · Airborne", nm: "Fixed-wing aircraft", sc: "Regional" },
                  { key: "drone",     num: "03 · Local", nm: "Drone (RPAS)", sc: "Local · site-scale" },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    className={`ab-compare-tab${activeTab === tab.key ? " active" : ""}`}
                    onClick={() => setActiveTab(tab.key)}
                  >
                    <div className="ab-tab-num">{tab.num}</div>
                    <div className="ab-tab-nm">{tab.nm}</div>
                    <div className="ab-tab-sc">{tab.sc}</div>
                  </button>
                ))}
              </div>

              <div className="ab-compare-stage">
                {/* Viz panel */}
                <div className="ab-compare-viz">
                  <div className={`ab-viz-panel${activeTab === "satellite" ? " on" : ""}`}>
                    <SatelliteViz />
                  </div>
                  <div className={`ab-viz-panel${activeTab === "aircraft" ? " on" : ""}`}>
                    <AircraftViz />
                  </div>
                  <div className={`ab-viz-panel${activeTab === "drone" ? " on" : ""}`}>
                    <DroneViz />
                  </div>
                </div>

                {/* Info panel */}
                <div className="ab-compare-info">
                  {activeTab === "satellite" && (
                    <div className="ab-info-panel">
                      <h3>Satellite</h3>
                      <p>
                        Optical satellites — Landsat, Sentinel-2, PlanetScope — observe the canopy
                        as reflected light. Their strength is <em>consistency</em>: decades of
                        regular revisits over the entire coast. Their weakness is the pixel. At 30 m,
                        a Landsat cell cannot resolve narrow fringing beds, and mixed pixels at kelp
                        edges blur the signal.
                      </p>
                      <p className="ab-info-note">
                        We use Landsat for the <em>long arc</em>, Sentinel-2 for recent trends, and
                        Planet for higher temporal density on priority regions.
                      </p>
                      <div className="ab-compare-stats">
                        <div><div className="ab-stat-k">First year</div><div className="ab-stat-v">1984</div><div className="ab-stat-vx">Landsat 5</div></div>
                        <div><div className="ab-stat-k">Pixel size</div><div className="ab-stat-v">30m</div><div className="ab-stat-vx">coarse</div></div>
                        <div><div className="ab-stat-k">Revisit</div><div className="ab-stat-v">8–16 days</div><div className="ab-stat-vx">cloud-dependent</div></div>
                        <div><div className="ab-stat-k">Species</div><div className="ab-stat-v">—</div><div className="ab-stat-vx">not resolved</div></div>
                      </div>
                    </div>
                  )}
                  {activeTab === "aircraft" && (
                    <div className="ab-info-panel">
                      <h3>Fixed-wing aircraft</h3>
                      <p>
                        The Hakai Airborne Coastal Observatory (ACO) flies a Phase One metric camera
                        on a fixed-wing aircraft, producing ~10-centimetre orthophotos of priority
                        coastlines. This resolution is enough to tell giant kelp from bull kelp by
                        shape alone and to map every plant.
                      </p>
                      <p className="ab-info-note">
                        Flights are scheduled for <em>low tide, peak biomass</em> — a short window
                        each summer. Not everywhere is flown every year.
                      </p>
                      <div className="ab-compare-stats">
                        <div><div className="ab-stat-k">Program start</div><div className="ab-stat-v">2020</div><div className="ab-stat-vx">ongoing</div></div>
                        <div><div className="ab-stat-k">Resolution</div><div className="ab-stat-v">~10cm</div><div className="ab-stat-vx">very high</div></div>
                        <div><div className="ab-stat-k">Scheduling</div><div className="ab-stat-v">On-demand</div><div className="ab-stat-vx">tide + weather</div></div>
                        <div><div className="ab-stat-k">Species</div><div className="ab-stat-v">Macro · Nereo</div><div className="ab-stat-vx">resolved</div></div>
                      </div>
                    </div>
                  )}
                  {activeTab === "drone" && (
                    <div className="ab-info-panel">
                      <h3>Drone (RPAS)</h3>
                      <p>
                        Remotely-piloted aircraft — drones — fly at 100 m or below and produce
                        sub-5-centimetre imagery. At this scale, <em>individual plants</em> are
                        visible. Drone surveys are co-designed with First Nations partners and
                        research teams at specific sites of interest.
                      </p>
                      <p className="ab-info-note">
                        Drone data provides the ground truth against which the satellite and aircraft
                        products are validated.
                      </p>
                      <div className="ab-compare-stats">
                        <div><div className="ab-stat-k">Earliest</div><div className="ab-stat-v">2015</div><div className="ab-stat-vx">first surveys</div></div>
                        <div><div className="ab-stat-k">Resolution</div><div className="ab-stat-v">&lt; 5cm</div><div className="ab-stat-vx">very high</div></div>
                        <div><div className="ab-stat-k">Scheduling</div><div className="ab-stat-v">On-demand</div><div className="ab-stat-vx">site-specific</div></div>
                        <div><div className="ab-stat-k">Species</div><div className="ab-stat-v">Macro · Nereo · Mixed</div><div className="ab-stat-vx">individual plants</div></div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="ab-compare-caption">
                <span className="ab-fn">{COMPARE_CAPTIONS[activeTab].fn}</span>
                <span>{COMPARE_CAPTIONS[activeTab].txt}</span>
              </div>
            </div>

            <p style={{ marginTop: "1.5rem" }}>
              <a
                className="ab-cite-link"
                href="https://catalogue.hakai.org/dataset/ca-cioos_c074bff6-408b-443a-bdaf-4713f0eadb95"
                target="_blank"
                rel="noopener noreferrer"
              >
                Read the Kelp Mappers Guidebook →
              </a>
            </p>
          </section>

          {/* §iv — Why hexagons */}
          <section id="hexagons">
            <div className="ab-sec-eye">§ iv <span className="ab-line" /> Aggregation</div>
            <h2>Why <em>hexagons?</em></h2>
            <p>
              The kelp canopy data displayed in KelpExplorer is derived from remote sensing imagery,
              including satellite, drone, and airborne platforms. Rather than displaying raw
              pixel-level data, we aggregate kelp observations into hexagonal units following the
              methods of Bell et al., 2023.
            </p>
            <p>
              This aggregation reduces noise inherent in remotely sensed data — such as variability
              from atmospheric conditions, sun glint, and mixed pixels at kelp bed edges — and
              allows us to focus on <em>meaningful regional trends</em> rather than pixel-by-pixel
              fluctuations. By summarising data at this scale, KelpExplorer provides a clearer
              picture of how kelp forests are changing across the coast over time.
            </p>

            <div className="ab-hex-diagram">
              <h4>The aggregation pipeline · four steps</h4>
              <div className="ab-hex-steps">
                <div className="ab-hex-step">
                  <div className="ab-hex-step-viz">
                    <svg viewBox="0 0 60 40">
                      <g fill="none" stroke="oklch(0.6 0.01 240)" strokeWidth="0.4">
                        {[4,8,12,16,20,24,28,32,36,40,44,48,52].map(x => <rect key={x+"a"} x={x} y="4" width="4" height="4"/>)}
                        {[4,8,12,16,20,24,28,32,36,40,44,48].map(x => <rect key={x+"b"} x={x} y="8" width="4" height="4"/>)}
                        {[4,8,12,16,20,24,28,32,36,40].map(x => <rect key={x+"c"} x={x} y="12" width="4" height="4"/>)}
                      </g>
                      <g fill="oklch(0.62 0.14 165 / 0.8)">
                        <rect x="12" y="8" width="4" height="4"/><rect x="16" y="8" width="4" height="4"/>
                        <rect x="20" y="12" width="4" height="4"/><rect x="24" y="12" width="4" height="4"/>
                        <rect x="28" y="8" width="4" height="4"/><rect x="36" y="12" width="4" height="4"/>
                      </g>
                    </svg>
                  </div>
                  <div className="ab-hex-step-num">STEP 01</div>
                  <div className="ab-hex-step-title">Classify pixels</div>
                  <div className="ab-hex-step-desc">ML model flags canopy on each image.</div>
                </div>
                <div className="ab-hex-step">
                  <div className="ab-hex-step-viz">
                    <svg viewBox="0 0 60 40">
                      <g fill="oklch(0.62 0.14 165 / 0.8)">
                        <rect x="12" y="8" width="4" height="4"/><rect x="16" y="8" width="4" height="4"/>
                        <rect x="20" y="12" width="4" height="4"/><rect x="24" y="12" width="4" height="4"/>
                        <rect x="28" y="8" width="4" height="4"/><rect x="36" y="12" width="4" height="4"/>
                        <rect x="14" y="22" width="4" height="4"/><rect x="32" y="26" width="4" height="4"/>
                      </g>
                      <g fill="none" stroke="oklch(0.2 0.01 240)" strokeWidth="0.6">
                        <polygon points="14,6 22,6 26,13 22,20 14,20 10,13"/>
                        <polygon points="26,6 34,6 38,13 34,20 26,20 22,13"/>
                        <polygon points="14,20 22,20 26,27 22,34 14,34 10,27"/>
                        <polygon points="26,20 34,20 38,27 34,34 26,34 22,27"/>
                      </g>
                    </svg>
                  </div>
                  <div className="ab-hex-step-num">STEP 02</div>
                  <div className="ab-hex-step-title">Overlay hex grid</div>
                  <div className="ab-hex-step-desc">500m hexagons tile the coast.</div>
                </div>
                <div className="ab-hex-step">
                  <div className="ab-hex-step-viz">
                    <svg viewBox="0 0 60 40">
                      <g stroke="oklch(0.2 0.01 240)" strokeWidth="0.6" fill="none">
                        <polygon points="14,6 22,6 26,13 22,20 14,20 10,13" fill="oklch(0.65 0.14 160 / 0.75)"/>
                        <polygon points="26,6 34,6 38,13 34,20 26,20 22,13" fill="oklch(0.55 0.13 195 / 0.75)"/>
                        <polygon points="14,20 22,20 26,27 22,34 14,34 10,27" fill="oklch(0.78 0.15 120 / 0.75)"/>
                        <polygon points="26,20 34,20 38,27 34,34 26,34 22,27" fill="oklch(0.5 0.12 225 / 0.75)"/>
                      </g>
                    </svg>
                  </div>
                  <div className="ab-hex-step-num">STEP 03</div>
                  <div className="ab-hex-step-title">Sum per hex</div>
                  <div className="ab-hex-step-desc">Total canopy (m²) per hexagon, per year.</div>
                </div>
                <div className="ab-hex-step">
                  <div className="ab-hex-step-viz">
                    <svg viewBox="0 0 60 40">
                      <polyline points="4,30 12,28 18,22 24,20 30,16 36,18 42,10 50,8 56,12" stroke="oklch(0.3 0.01 240)" strokeWidth="1" fill="none"/>
                      <g fill="oklch(0.68 0.11 75)">
                        {[[4,30],[12,28],[18,22],[24,20],[30,16],[36,18],[42,10],[50,8],[56,12]].map(([cx,cy],i) => (
                          <circle key={i} cx={cx} cy={cy} r="1"/>
                        ))}
                      </g>
                    </svg>
                  </div>
                  <div className="ab-hex-step-num">STEP 04</div>
                  <div className="ab-hex-step-title">Trend analysis</div>
                  <div className="ab-hex-step-desc">Linear regression reveals change.</div>
                </div>
              </div>
            </div>
          </section>

          {/* §v — Exclusions */}
          <section id="exclusions">
            <div className="ab-sec-eye">§ v <span className="ab-line" /> Limits</div>
            <h2>What's <em>excluded</em> — and why.</h2>
            <p>
              Certain coastal areas are excluded from KelpExplorer because they don't meet a
              minimum threshold of kelp canopy across the full time series. Specifically, hexagons
              are only included if they exceed a minimum amount of maximum kelp ever observed in
              that area.
            </p>
            <p>
              This means regions where kelp is super ephemeral or consistently sparse are
              excluded — these areas don't provide reliable data for tracking meaningful trends
              over time. By focusing on areas with sufficient and consistent kelp presence, we
              ensure that the patterns and trends shown in KelpExplorer are{" "}
              <em>ecologically meaningful and statistically reliable.</em>
            </p>
          </section>

          {/* §vi — Colour & scale */}
          <section id="colour">
            <div className="ab-sec-eye">§ vi <span className="ab-line" /> Reading the map</div>
            <h2>Colour &amp; <em>scale</em>.</h2>
            <p>
              KelpExplorer uses a <em>reversed viridis</em> scale. Yellow marks the lowest values,
              deep purple the highest; pure white means absence. Viridis is a perceptually uniform
              scale — equal steps in data feel like equal steps in colour — and it remains legible
              to most forms of colour-vision deficiency.
            </p>
            <figure>
              <div className="ab-colour-swatch">
                <div className="ab-swatch-labels">
                  <span>0 m²</span>
                  <span>max observed</span>
                </div>
                <div className="ab-swatch-bar" />
                <div className="ab-swatch-ticks">
                  <span>absence</span>
                  <span>least canopy</span>
                  <span>most canopy</span>
                </div>
              </div>
              <figcaption className="ab-figure-caption">
                <span className="ab-fig-num">Fig. 6.1</span>
                The reversed viridis scale used throughout KelpExplorer.
              </figcaption>
            </figure>
          </section>

          {/* §vii — Credits */}
          <section id="credits">
            <div className="ab-sec-eye">§ vii <span className="ab-line" /> Colophon</div>
            <h2>Credits &amp; <em>citations</em>.</h2>
            <p>
              KelpExplorer was created by the{" "}
              <a className="ab-cite-link" href="https://hakai.org" target="_blank" rel="noopener noreferrer">
                Hakai Institute
              </a>{" "}
              and is part of{" "}
              <a className="ab-cite-link" href="https://coastconnect.ca" target="_blank" rel="noopener noreferrer">
                CoastConnect
              </a>
              . The atlas is maintained in partnership with First Nations communities, academic
              collaborators, and federal research programs.
            </p>
            <p>
              <strong>Recommended citation.</strong> Hakai Institute (2026).{" "}
              <em>KelpExplorer: an atlas of British Columbia kelp forests.</em> Version 2.1.{" "}
              <a className="ab-cite-link" href="https://kelpexplorer.hakai.org">
                kelpexplorer.hakai.org
              </a>
            </p>
          </section>

        </article>
      </div>

      {/* Footer */}
      <footer className="ab-footer">
        <div className="ab-footer-inner">
          <span>© Hakai Institute · 2026</span>
          <span>CC-BY 4.0 where applicable · Landsat imagery © USGS</span>
        </div>
      </footer>
    </div>
  );
};

export default MethodsPage;
