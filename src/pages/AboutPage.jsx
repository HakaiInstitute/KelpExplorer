import './AboutPage.css';

import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';

import ContactForm from '../components/ContactForm';
import {
  ANNUAL_AREA_HASH,
  AREA_METHOD_ROWS,
  AREA_METHODS,
  areaMethodSources,
  KELP_FLOOR,
} from '../utils/annualArea';
import { CONTACT_EMAIL, CONTACT_HASH, CONTACT_MAILTO } from '../utils/contact';
import { DATASETS } from '../utils/dataSources';
import { STATUS_SCALE } from '../utils/modeScales';
import { REFERENCE_LAST_YEAR, STATUS_CATEGORIES } from '../utils/statusMap';

const ExternalLinkIcon = () => (
  <svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
    <path d="M11 3a1 1 0 100 2h2.586l-6.293 6.293a1 1 0 101.414 1.414L15 7.414V10a1 1 0 102 0V4a1 1 0 00-1-1h-5z" />
    <path d="M5 5a2 2 0 00-2 2v8a2 2 0 002 2h8a2 2 0 002-2v-3a1 1 0 10-2 0v3H5V7h3a1 1 0 000-2H5z" />
  </svg>
);

// % change, typeset the way it is computed
const ChangeFormula = () => (
  <div className="about-formula" role="math" aria-label="change = slope × years ÷ mean area × 100%">
    <span>change</span>
    <span>=</span>
    <span className="about-formula-fraction">
      <span>slope × years</span>
      <span>mean area</span>
    </span>
    <span>× 100%</span>
  </div>
);

// The five status categories in the map's colours, each band as wide as its percentile span
const StatusCategories = () => (
  <figure className="about-status-rubric">
    <ol
      className="about-status-bands"
      style={{
        gridTemplateColumns: STATUS_CATEGORIES.map(
          ({ percentiles: [from, to] }) => `${to - from}fr`
        ).join(' '),
      }}
    >
      {STATUS_CATEGORIES.map(({ score, label, range, percentiles: [from, to] }, index) => (
        <li key={score} className="about-status-band">
          <span className="about-status-tick">{from}</span>
          {index === STATUS_CATEGORIES.length - 1 && (
            <span className="about-status-tick about-status-tick--end">{to}</span>
          )}
          <span
            className="about-status-swatch"
            style={{ backgroundColor: STATUS_SCALE.color(score) }}
          />
          <span className="about-status-label">{label}</span>
          <span className="about-status-range">{range}</span>
        </li>
      ))}
    </ol>
    <figcaption className="about-status-caption">
      Percentile among the reference years, from 0 (lowest) to 100 (highest)
    </figcaption>
  </figure>
);

const CheckIcon = () => (
  <svg
    className="about-card-check"
    width="18"
    height="18"
    viewBox="0 0 20 20"
    fill="currentColor"
    aria-hidden="true"
  >
    <path
      fillRule="evenodd"
      d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
      clipRule="evenodd"
    />
  </svg>
);

const CrossIcon = () => (
  <svg
    className="about-card-cross"
    width="18"
    height="18"
    viewBox="0 0 20 20"
    fill="currentColor"
    aria-hidden="true"
  >
    <path
      fillRule="evenodd"
      d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
      clipRule="evenodd"
    />
  </svg>
);

const AREA_STEPS = [
  {
    name: 'Grid',
    text: 'The coast is split into hexagons. Every hexagon that touches potential kelp habitat is searched.',
  },
  {
    name: 'Included hexagons',
    text: 'A hexagon gets statistics once kelp has covered at least 0.675% of it in some year. The rest show as',
    swatch: 'wash',
    swatchLabel: 'searched areas',
  },
  {
    name: 'Counted years',
    text: 'A year gets a value only if enough of the hexagon was seen clearly that year. Other years are',
    swatch: 'hatch',
    swatchLabel: 'hatched',
  },
  {
    name: 'Annual area',
    text: 'The kelp pixels found that year, multiplied by the area of one pixel.',
  },
];

// Inclusion floor, drawn to scale: a circle holding KELP_FLOOR of a pointy-top hexagon
const HEX_RADIUS = 100;
const HEX_POINTS = [0, 1, 2, 3, 4, 5]
  .map((i) => {
    const angle = ((60 * i - 90) * Math.PI) / 180;
    return `${HEX_RADIUS * Math.cos(angle)},${HEX_RADIUS * Math.sin(angle)}`;
  })
  .join(' ');
const HEX_AREA = ((3 * Math.sqrt(3)) / 2) * HEX_RADIUS ** 2;
const FLOOR_RADIUS = Math.sqrt((KELP_FLOOR * HEX_AREA) / Math.PI);

const FloorDiagram = () => (
  <figure className="about-floor">
    <svg viewBox="-104 -104 208 208" role="img" aria-labelledby="about-floor-caption">
      <polygon points={HEX_POINTS} className="about-floor-hex" />
      {/* Viridis' low end, the colour of a little kelp on the map */}
      <circle cx="52" cy="22" r={FLOOR_RADIUS} fill="#fde725" />
    </svg>
    <figcaption id="about-floor-caption">
      The yellow patch is 0.675% of the hexagon, to scale. That is all a hexagon needs to get
      statistics.
    </figcaption>
  </figure>
);

const formatList = (items) =>
  new Intl.ListFormat('en', { style: 'long', type: 'conjunction' }).format(items);

/** How each satellite's yearly kelp area is worked out: the steps, then each source's numbers */
const AnnualAreaMethod = () => {
  const sources = areaMethodSources();
  return (
    <div id={ANNUAL_AREA_HASH} className="about-area">
      <div className="about-area-intro">
        <div className="about-area-head">
          <h3 className="about-area-title">How annual kelp area is calculated</h3>
          <p className="about-section-body">
            Satellite pixels become a yearly kelp area for each hexagon in four steps.{' '}
            {formatList(sources.map((key) => DATASETS[key].name))} follow the same steps, each with
            its own numbers in the table below.
          </p>
        </div>
        <FloorDiagram />
      </div>

      <ol className="about-area-steps">
        {AREA_STEPS.map((step) => (
          <li key={step.name}>
            <h3 className="about-area-step-name">{step.name}</h3>
            <p>
              {step.text}
              {step.swatch && (
                <>
                  {' '}
                  <span
                    className={`about-swatch about-swatch--${step.swatch}`}
                    aria-hidden="true"
                  />
                  {step.swatchLabel} on the map.
                </>
              )}
            </p>
          </li>
        ))}
      </ol>

      <div className="about-area-table-wrap">
        <table className="about-area-table">
          <thead>
            <tr>
              <td />
              {sources.map((key) => (
                <th scope="col" key={key}>
                  {DATASETS[key].name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {AREA_METHOD_ROWS.map((row) => (
              <tr key={row.key}>
                <th scope="row">{row.label}</th>
                {sources.map((key) => (
                  <td key={key}>{AREA_METHODS[key][row.key]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="about-area-note">
        Landsat follows Bell et al. (2023): it counts clear habitat rather than kelp, so a hexagon
        with enough clear habitat but no kelp reads 0 m². Its quarters pass when 75% of the habitat
        was seen clearly; a year with only one quarter of data needs that quarter to pass.
      </p>
    </div>
  );
};

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const AboutPage = () => {
  const location = useLocation();

  // Scroll to section when URL changes. Keyed on location.key as well as the
  // hash so that following the same anchor twice (e.g. the header Contact link
  // while already on this page) scrolls again instead of doing nothing.
  useEffect(() => {
    const hash = location.hash.replace('#', '');
    if (hash) {
      const element = document.getElementById(hash);
      if (element) {
        element.scrollIntoView({
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
          block: 'start',
        });
      }
    }
  }, [location.hash, location.key]);

  // Scroll-triggered reveal for sections. Everything is revealed up front when
  // the page is opened with a hash (the jump to the anchor can outrun the
  // observer, leaving the target section invisible), when reduced motion is
  // requested, or when IntersectionObserver is unavailable.
  useEffect(() => {
    const elements = document.querySelectorAll('.about-reveal');

    if (
      window.location.hash ||
      prefersReducedMotion() ||
      typeof IntersectionObserver === 'undefined'
    ) {
      elements.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -60px 0px' }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const imageSections = [
    {
      id: 'what-are-kelp-forests',
      eyebrow: 'Ecology',
      title: 'What are kelp forests?',
      content:
        'Surface canopy-forming kelps (Order Laminariales) are large brown algae found across Earth\'s cool, shallow, coastal waters. In British Columbia, the two main species of kelp - giant kelp (Macrocystis pyrifera) and bull kelp (Nereocystis luetkeana) - grow in dense groups, creating underwater "forests". Kelp forests are important for a variety of reasons: they create habitat for fish, invertebrates and other organisms, play an important role in coastal carbon cycling and are indicators of healthy coastal ecosystems. They are also culturally and economically important to coastal First Nations and communities.',
      imageAlt: 'Kelp forest underwater scene',
      imageSrc: 'images/kelpBoat.JPG',
      imageScale: 2.4,
      imagePosition: '50% 100%',
    },
  ];

  const mappingSection = {
    id: 'how-we-map-kelp-forests',
    eyebrow: 'Platforms',
    title: 'How do we map kelp forests?',
    content:
      'On KelpExplorer you will find kelp data for British Columbia from various remote sensing data sources, including: Drone surveys, Fixed-wing aircraft surveys, and Earth observation satellite imagery. Each of these mapping technologies has tradeoffs when it comes to kelp mapping.',
    learnMoreLink: {
      text: 'Learn more in the Kelp Mappers Guidebook',
      url: 'https://catalogue.hakai.org/dataset/ca-cioos_c074bff6-408b-443a-bdaf-4713f0eadb95',
    },
    platforms: [
      {
        dataSource: 'Satellite',
        mappingScale: 'Regional + Coast-wide',
        speciesData: false,
        spatialResolution: 'Coarse',
        resolutionDetail: '30 m',
        resolutionNote: 'Not ideal for mapping fringing kelp forests close to shore',
        temporalResolution: 'Regular',
        temporalNote:
          'Landsat collecting imagery since 1984 (40+ years). Imagery every 8-16 days. Clouds and tides impact detection.',
      },
      {
        dataSource: 'Fixed-wing Aircraft',
        mappingScale: 'Regional',
        speciesData: true,
        spatialResolution: 'Very High',
        resolutionDetail: '~ 0.1 m',
        resolutionNote: 'Can map individual kelp plants close to shore',
        temporalResolution: 'On-demand',
        temporalNote:
          'Data collection at specific times (low tide, peak biomass). Limited time series data available.',
      },
      {
        dataSource: 'Drone',
        mappingScale: 'Local',
        speciesData: true,
        spatialResolution: 'Very High',
        resolutionDetail: '< 0.05 m',
        resolutionNote: 'Can map individual kelp plants close to shore',
        temporalResolution: 'On-demand',
        temporalNote:
          'Data collection at specific times (low tide, peak biomass). Limited time series data available.',
      },
    ],
  };

  const referenceYears = `${DATASETS.landsat.fallbackYears.firstYear}–${REFERENCE_LAST_YEAR}`;

  const methodsSection = {
    id: 'methods',
    eyebrow: 'Analysis',
    title: 'How trends and status are calculated',
    content:
      'Every number in a hexagon’s detail panel and every colour in the Trend and Status map views comes from one of the two methods below.',
    methods: [
      {
        name: 'Trend',
        id: 'kelp-trend',
        navLabel: 'How Trends Work',
        summary:
          'A straight line fitted through a hexagon’s or site’s annual kelp area, over the years chosen on the time slider.',
        shownIn: 'Trend map view, detail panel and area-of-interest charts',
        terms: [
          {
            term: 'Slope (m²/yr)',
            description:
              'How much kelp area the fitted line gains or loses each year. The line is a generalized least squares (GLS) fit whose errors follow a continuous-time AR(1) process, estimated by REML, as in R’s nlme::gls with corCAR1.',
          },
          {
            term: 'Change',
            formula: true,
            description:
              'The fitted change across the selected years, as a percentage of the mean kelp area over those same years. This is what colours the Trend map view.',
          },
          {
            term: 'p-value',
            description:
              'A trend counts as significant when p < 0.05. Hexagons without a significant trend are grey on the map.',
          },
          {
            term: 'AR(1) φ',
            description:
              'How strongly each year’s kelp area follows the year before, from 0 (independent) to 1. Accounting for it keeps a run of similar years from making a trend look more certain than it is. The continuous-time form spaces unsurveyed years correctly.',
          },
        ],
        notes: [
          'At least five years of data are needed for a trend.',
          'Years with too little clear imagery are left out; years observed with no kelp count as zero.',
          'For drone and aircraft data, each kelp species gets its own trend where there is enough data.',
          'A straight line can miss short-term swings and non-linear change.',
        ],
      },
      {
        name: 'Status',
        id: 'kelp-status',
        navLabel: 'How Status Works',
        summary:
          'A visual indicator of kelp recovery since the 2014–2016 marine heatwave, which led to substantial kelp losses. It follows the indicator reporting developed by Frieder et al. (2025).',
        citation: {
          text: 'Read the indicator paper',
          url: 'https://doi.org/10.1021/acs.est.5c07501',
        },
        shownIn: 'Status map view and detail panel (Landsat, 2014 onward)',
        terms: [
          {
            term: 'Reference years',
            description: `Each hexagon’s own kelp area in every surveyed year from ${referenceYears}. Hexagons with kelp in fewer than half of those years have no reference and are hatched.`,
          },
          {
            term: 'Percentile',
            description:
              'Where the selected year’s kelp area ranks among the reference years: 50 means a typical pre-heatwave year.',
          },
          {
            term: 'Category',
            categories: true,
            description: 'The percentile sorted into one of five categories:',
          },
          {
            term: '% of reference median',
            description:
              'The selected year’s kelp area against the middle of its reference years, drawn as a dashed line on the detail chart.',
          },
        ],
      },
    ],
  };

  const whyMapSection = {
    id: 'why-map-kelp-forests',
    eyebrow: 'Why it matters',
    title: 'Why do we map kelp forests?',
    content:
      "Globally, research has shown that kelp forests are facing threats from many stressors including climate change and human impacts (Smale et al., 2013; Krumhansl et al., 2016; Filbee-Dexter & Wernberg, 2018). Mapping and monitoring changes in kelp forest canopy through space and time is essential for informing kelp monitoring, conservation, management and restoration. Because kelp forests are inherently dynamic ecosystems that fluctuate naturally with seasons, storms, and oceanographic conditions, long-term data are essential for distinguishing short-term variability from more persistent, human-driven change. Spatial data on kelp distribution and extent provides a critical baseline against which future change can be measured. These data help identify where to focus conservation efforts and feed into broader marine spatial planning processes. For Indigenous and coastal communities with deep ties to these ecosystems, this information contributes to stewardship decisions grounded in both local knowledge and long-term data.\n\nOver the last several years, research interest in British Columbia's kelp forests has grown considerably, with studies documenting highly variable patterns of change across the province — from declines linked to the 2014–2016 marine heatwave and urchin overgrazing, to areas of long-term persistence identified through century-scale baselines derived from historical British Admiralty charts (Costa et al., 2020; Starko et al., 2024; Mora-Soto et al., 2024). Yet despite this growing body of work, up-to-date kelp maps remain patchy across much of the Province, meaning we still have an incomplete picture of where kelp is thriving, where it is declining, and why. KelpExplorer aims to fill this gap by providing continuous coverage maps and time series of kelp forests for British Columbia — supporting conservation prioritization, evaluation of management effectiveness, marine spatial planning, and stewardship decisions grounded in both scientific data and local knowledge.",
  };

  const hexagonSection = {
    id: 'why-hexagons',
    eyebrow: 'Data aggregation',
    title: 'Why Hexagons?',
    content:
      'The kelp canopy data displayed in KelpExplorer is derived from remote sensing imagery, including satellite, drone, and airborne platforms. Rather than displaying raw pixel-level data, we aggregate kelp observations into hexagonal units following the methods of Bell et al., 2023. This aggregation reduces noise inherent in remotely sensed data—such as variability from atmospheric conditions, sun glint, and mixed pixels at kelp bed edges—and allows us to focus on meaningful regional trends rather than pixel-by-pixel fluctuations. By summarizing data at this scale, KelpExplorer provides a clearer picture of how kelp forests are changing across the coast over time.',
    imageAlt: 'Hexagon-aggregated kelp data on the KelpExplorer map',
    imageSrc: 'images/map-preview.png',
  };

  const contactSection = {
    id: CONTACT_HASH,
    eyebrow: 'Contact',
    title: 'Questions or Feedback?',
    content: 'Get in touch if you want to provide feedback or learn more.',
  };

  const quickNav = [
    { label: 'Kelp Forests', hash: imageSections[0].id },
    { label: 'Why Map Kelp', hash: whyMapSection.id },
    { label: 'How We Map', hash: mappingSection.id },
    { label: 'Why Hexagons', hash: hexagonSection.id },
    ...methodsSection.methods.map((method) => ({
      label: method.navLabel,
      hash: method.id,
    })),
    { label: 'Contact', hash: contactSection.id },
  ];

  return (
    <div className="about-page scrollable-container">
      {/* Intro */}
      <section className="about-intro">
        <h1 className="about-intro-title">About</h1>
        <p className="about-intro-description">
          KelpExplorer was created by the{' '}
          <a
            href="https://hakai.org/"
            target="_blank"
            rel="noopener noreferrer"
            className="about-inline-link"
          >
            Hakai Institute
          </a>{' '}
          and is part of{' '}
          <a
            href="https://coastconnect.ca"
            target="_blank"
            rel="noopener noreferrer"
            className="about-inline-link"
          >
            CoastConnect
          </a>
        </p>
        <nav className="about-intro-nav" aria-label="Sections on this page">
          {quickNav.map((item) => (
            <Link key={item.hash} to={`#${item.hash}`} className="about-intro-chip">
              {item.label}
            </Link>
          ))}
        </nav>
      </section>

      <div className="home-divider" role="presentation" />

      {/* Two-column sections with images */}
      {imageSections.map((section, index) => (
        <section
          id={section.id}
          key={section.id}
          className={`about-section about-reveal${
            index % 2 === 1 ? ' about-section--reverse' : ''
          }`}
        >
          <div className="about-section-text">
            <p className="about-section-eyebrow">{section.eyebrow}</p>
            <h2 className="about-section-title">{section.title}</h2>
            <p className="about-section-body">{section.content}</p>
          </div>
          <div className="about-section-media">
            <div className="about-figure-frame">
              <img
                src={`${import.meta.env.BASE_URL}${section.imageSrc}`}
                alt={section.imageAlt}
                loading="lazy"
                style={{
                  transform: section.imageScale ? `scale(${section.imageScale})` : undefined,
                  objectPosition: section.imagePosition ?? 'center center',
                }}
              />
            </div>
          </div>
        </section>
      ))}

      {/* Why it matters — full-width, no image */}
      <section id={whyMapSection.id} className="about-mapping about-mapping--text about-reveal">
        <p className="about-section-eyebrow">{whyMapSection.eyebrow}</p>
        <h2 className="about-section-title">{whyMapSection.title}</h2>
        <p className="about-section-body">{whyMapSection.content}</p>
      </section>

      {/* How we map — full-width with platform comparison cards */}
      <section id={mappingSection.id} className="about-mapping about-reveal">
        <p className="about-section-eyebrow">{mappingSection.eyebrow}</p>
        <h2 className="about-section-title">{mappingSection.title}</h2>
        <p className="about-section-body">{mappingSection.content}</p>
        <p className="about-section-body">
          <a
            href={mappingSection.learnMoreLink.url}
            target="_blank"
            rel="noopener noreferrer"
            className="about-section-link"
          >
            {mappingSection.learnMoreLink.text}
            <ExternalLinkIcon />
          </a>
        </p>

        <div className="about-platform-cards">
          {mappingSection.platforms.map((platform) => (
            <div className="about-platform-card" key={platform.dataSource}>
              <p className="about-platform-card-name">{platform.dataSource}</p>

              <div className="about-platform-card-row">
                <p className="about-platform-card-label">Mapping Scale</p>
                <p className="about-platform-card-value">{platform.mappingScale}</p>
              </div>

              <div className="about-platform-card-row">
                <p className="about-platform-card-label">Species Data</p>
                <p className="about-platform-card-value about-platform-card-value--icon">
                  {platform.speciesData ? <CheckIcon /> : <CrossIcon />}
                  {platform.speciesData ? 'Yes' : 'No'}
                </p>
              </div>

              <div className="about-platform-card-row">
                <p className="about-platform-card-label">Spatial Resolution</p>
                <p className="about-platform-card-value">
                  {platform.spatialResolution} · {platform.resolutionDetail}
                </p>
                <p className="about-platform-card-note">{platform.resolutionNote}</p>
              </div>

              <div className="about-platform-card-row">
                <p className="about-platform-card-label">Temporal Resolution</p>
                <p className="about-platform-card-value">{platform.temporalResolution}</p>
                <p className="about-platform-card-note">{platform.temporalNote}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Hexagons — the why beside the map preview, then the annual-area method full width */}
      <section id={hexagonSection.id} className="about-section about-reveal">
        <div className="about-section-text">
          <p className="about-section-eyebrow">{hexagonSection.eyebrow}</p>
          <h2 className="about-section-title">{hexagonSection.title}</h2>
          <p className="about-section-body">{hexagonSection.content}</p>
        </div>
        <div className="about-section-media">
          <div className="about-figure-frame">
            <img
              src={`${import.meta.env.BASE_URL}${hexagonSection.imageSrc}`}
              alt={hexagonSection.imageAlt}
              loading="lazy"
            />
          </div>
        </div>
        <AnnualAreaMethod />
      </section>

      {/* Methods — target of the info link in the detail panel */}
      <section id={methodsSection.id} className="about-mapping about-reveal">
        <p className="about-section-eyebrow">{methodsSection.eyebrow}</p>
        <h2 className="about-section-title">{methodsSection.title}</h2>
        <p className="about-section-body">{methodsSection.content}</p>

        {methodsSection.methods.map((method) => (
          <article className="about-method" id={method.id} key={method.name}>
            <header className="about-method-intro">
              <h3 className="about-method-name">{method.name}</h3>
              <p className="about-method-summary">{method.summary}</p>
              {method.citation && (
                <p className="about-method-citation">
                  <a
                    href={method.citation.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="about-section-link"
                  >
                    {method.citation.text}
                    <ExternalLinkIcon />
                  </a>
                </p>
              )}
              <p className="about-method-shown">Shown in: {method.shownIn}</p>
            </header>

            <div>
              <dl className="about-method-terms">
                {method.terms.map((item) => (
                  <div className="about-method-term" key={item.term}>
                    <dt>{item.term}</dt>
                    <dd>
                      <p>{item.description}</p>
                      {item.formula && <ChangeFormula />}
                      {item.categories && <StatusCategories />}
                    </dd>
                  </div>
                ))}
              </dl>

              {method.notes && (
                <div className="about-method-notes">
                  <h4 className="about-section-subheading">Keep in mind</h4>
                  <ul className="about-section-list">
                    {method.notes.map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </article>
        ))}
      </section>

      {/* Get in touch — closing contact band with the feedback form */}
      <section id={contactSection.id} className="about-contact about-reveal">
        <p className="about-section-eyebrow">{contactSection.eyebrow}</p>
        <h2 className="about-section-title">{contactSection.title}</h2>
        <p className="about-section-body">
          {contactSection.content} Send us a note below, or email us directly at{' '}
          <a href={CONTACT_MAILTO} className="about-inline-link">
            {CONTACT_EMAIL}
          </a>
          .
        </p>
        <ContactForm />
      </section>
    </div>
  );
};

export default AboutPage;
