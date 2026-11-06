import './DataPage.css';

import PropTypes from 'prop-types';
import { Fragment, useEffect } from 'react';
import { Link as RouterLink, useLocation } from 'react-router-dom';

import { formatYearRange } from '../utils/datasetYears';
import { DATASETS } from '../utils/dataSources';

// This page loads no kelp data, so the static fallbacks are the year source
const datasetRange = (key) => formatYearRange(DATASETS[key].fallbackYears);

const ExternalLinkIcon = () => (
  <svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
    <path d="M11 3a1 1 0 100 2h2.586l-6.293 6.293a1 1 0 101.414 1.414L15 7.414V10a1 1 0 102 0V4a1 1 0 00-1-1h-5z" />
    <path d="M5 5a2 2 0 00-2 2v8a2 2 0 002 2h8a2 2 0 002-2v-3a1 1 0 10-2 0v3H5V7h3a1 1 0 000-2H5z" />
  </svg>
);

// Rows of the annual-area table; each satellite section's `areaMethod` fills a column
const AREA_METHOD_ROWS = [
  { key: 'hexagon', label: 'Hexagon size' },
  { key: 'pixel', label: 'Pixel size' },
  { key: 'pixels', label: 'Pixels per hexagon' },
  { key: 'included', label: 'Hexagon gets statistics when' },
  { key: 'kelpPixel', label: 'A pixel counts as kelp when' },
  { key: 'year', label: 'A year gets a value when' },
  { key: 'area', label: 'Annual area' },
];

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

const ANNUAL_AREA_ID = 'annual-kelp-area';

// Inclusion floor, drawn to scale: a circle holding 0.675% of a pointy-top hexagon
const KELP_FLOOR = 0.00675;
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
  <figure className="data-floor">
    <svg viewBox="-104 -104 208 208" role="img" aria-labelledby="data-floor-caption">
      <polygon points={HEX_POINTS} className="data-floor-hex" />
      {/* Viridis' low end, the colour of a little kelp on the map */}
      <circle cx="52" cy="22" r={FLOOR_RADIUS} fill="#fde725" />
    </svg>
    <figcaption id="data-floor-caption">
      The yellow patch is 0.675% of the hexagon, to scale. That is all a hexagon needs to get
      statistics.
    </figcaption>
  </figure>
);

const formatList = (items) =>
  new Intl.ListFormat('en', { style: 'long', type: 'conjunction' }).format(items);

/** The shared annual-area method: the steps, then each satellite's numbers side by side */
const AnnualAreaSection = ({ sources }) => (
  <section id={ANNUAL_AREA_ID} className="data-method data-reveal">
    <div className="data-method-intro">
      <div className="data-method-head">
        <p className="data-section-eyebrow">Satellite datasets</p>
        <h2 className="data-section-title">From pixels to hexagons</h2>
        <p className="data-section-body">
          {formatList(sources.map((source) => source.navLabel))} are summarised into hexagons in the
          same four steps. The table gives each satellite&apos;s own numbers.
        </p>
      </div>
      <FloorDiagram />
    </div>

    <ol className="data-method-steps">
      {AREA_STEPS.map((step) => (
        <li key={step.name}>
          <h3 className="data-method-step-name">{step.name}</h3>
          <p>
            {step.text}
            {step.swatch && (
              <>
                {' '}
                <span className={`data-swatch data-swatch--${step.swatch}`} aria-hidden="true" />
                {step.swatchLabel}
              </>
            )}
            {step.swatch && ' on the map.'}
          </p>
        </li>
      ))}
    </ol>

    <div className="data-method-table-wrap">
      <table className="data-method-table">
        <thead>
          <tr>
            <td />
            {sources.map((source) => (
              <th scope="col" key={source.id}>
                {source.navLabel}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {AREA_METHOD_ROWS.map((row) => (
            <tr key={row.key}>
              <th scope="row">{row.label}</th>
              {sources.map((source) => (
                <td key={source.id}>{source.areaMethod[row.key]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>

    <p className="data-method-note">
      Landsat follows Bell et al. (2023): it counts clear habitat rather than kelp, so a hexagon
      with enough clear habitat but no kelp reads 0 m². Its quarters pass when 75% of the habitat
      was seen clearly; a year with only one quarter of data needs that quarter to pass.
    </p>
  </section>
);

AnnualAreaSection.propTypes = {
  sources: PropTypes.arrayOf(PropTypes.object).isRequired,
};

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const DataPage = () => {
  const location = useLocation();

  // Scroll to section when URL changes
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
  }, [location.hash]);

  // Scroll-triggered reveal for sections. Skipped entirely when the page is
  // opened with a hash: the jump to the anchor can outrun the observer,
  // leaving the target section invisible. Also skipped where
  // IntersectionObserver is unavailable, so the content still renders.
  useEffect(() => {
    const elements = document.querySelectorAll('.data-reveal');

    if (
      typeof IntersectionObserver === 'undefined' ||
      window.location.hash ||
      prefersReducedMotion()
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

  const headerSection = {
    title: 'Data Products',
    content:
      'KelpExplorer provides access to multiple distinct kelp canopy datasets derived from different remote sensing platforms. Each dataset offers unique advantages in spatial resolution, temporal coverage, and geographic extent.',
  };

  const datasetSections = [
    {
      id: 'landsat-kelp-data',
      title: 'Landsat-Derived Kelp Data',
      navLabel: 'Landsat',
      eyebrow: 'Satellite · 30 m',
      metadata: [
        { label: 'Resolution', value: 'Moderate (30-meter pixels)' },
        { label: 'Coverage', value: 'Coastwide' },
        { label: 'Temporal Range', value: `Annual (${datasetRange('landsat')})` },
        {
          label: 'Representation',
          value: 'Raster of kelp detections as percentage of satellite passes',
        },
        { label: 'Data Type', value: 'Tiff files (currently under review)' },
      ],
      annualArea:
        'Each hexagon’s yearly area adds 900 m² per pixel, scaled by how often that pixel showed kelp in clear views. Hexagons with too little clear habitat show as searched areas.',
      areaMethod: {
        hexagon: '10 km²',
        pixel: '30 m (900 m²)',
        pixels: '11,111',
        included: 'Clear habitat covers 0.675% (75 pixels)',
        kelpPixel: 'Not yes or no: each pixel adds the share of its clear views that saw kelp',
        year: 'July–September and all but at most one other quarter saw 75% of the habitat clearly',
        area: '900 m² × each pixel’s kelp share in its best quarter, summed',
      },
      description:
        'Landsat provides the longest continuous satellite record of kelp canopy extent. These datasets enable analysis of long-term trends, seasonal patterns, and responses to climatic events across entire coastlines.',
      bestFor: [
        'Long-term trend analysis',
        'Coastwide kelp monitoring',
        'Climate impact studies',
        'Seasonal and interannual variability',
      ],
      limitations: [
        'Moderate resolution may miss small, sparse and nearshore kelp forests',
        'Cloud cover can limit data availability',
      ],
      links: [
        {
          text: 'Metadata Record',
          url: 'https://doi.org/10.21966/xc7x-9207',
        },
      ],
      imageSrc: 'images/Landsat.jpg',
      imagePlaceholder: 'Landsat image of kelp',
      imageCaption:
        'Landsat satellite image (30 m) shown in false-colour captured August 17th, 2014 near Goose Island, British Columbia. Image courtesy of the USGS.',
      attribution: {
        text: 'This dataset was co-produced by the Woods Hole Oceanographic Institution Global Kelp Canopy Dynamics project and the Hakai Institute. For complete data attribution and methodology, refer to the associated metadata record. Funding for the work has been supported by the Tula Foundation and the NASA Ocean Biology and Biogeochemistry (Grant #80NSSC21K1429).',
        logos: [
          { src: 'images/hakai_logo.jpg', alt: 'Hakai Institute', darkBg: false },
          {
            src: 'images/whoi_logo.png',
            alt: 'Woods Hole Oceanographic Institution',
            darkBg: false,
          },
        ],
      },
    },
    {
      id: 'sentinel-kelp-data',
      title: 'Sentinel-2-Derived Kelp Data',
      navLabel: 'Sentinel-2',
      hidden: DATASETS.sentinel.hidden,
      eyebrow: 'Satellite · 10 m',
      isBeta: true,
      betaNote:
        'Sentinel-2 data are currently undergoing validation and are provided here to inform future decisions about data types and representation within KelpExplorer. These data have not yet been fully validated and should be interpreted with caution.',
      metadata: [
        { label: 'Resolution', value: 'Medium (10 m)' },
        { label: 'Coverage', value: 'British Columbia' },
        { label: 'Temporal Range', value: datasetRange('sentinel') },
        { label: 'Representation', value: 'Annual maximum surface canopy extent (rasters)' },
      ],
      annualArea:
        'Each hexagon’s yearly area is its kelp pixels × 100 m². Hexagons where kelp never covered 0.675% of the area show as searched areas.',
      areaMethod: {
        hexagon: '5 km²',
        pixel: '10 m (100 m²)',
        pixels: '50,000',
        included: 'Kelp covered 0.675% in some year (338 pixels)',
        kelpPixel: 'Detected as kelp at least 3 times that year',
        year: 'Pixels seen at least 3 times reach 75% of the hexagon’s peak kelp pixel count',
        area: 'Kelp pixels × 100 m²',
      },
      description:
        'The Sentinel-2 constellation (2A and 2B) collects medium-resolution imagery (10 m) at a coast-wide scale every 2–5 days. These more frequent revisit times provide improved chances of capturing low-tide, cloud-free imagery, filling the gap between the long Landsat record and higher-resolution commercial imagery.',
      bestFor: [
        'Regional and coast-wide kelp mapping',
        'Monitoring recent change in kelp forest extent',
        'Complementing the longer Landsat record at finer resolution',
      ],
      limitations: [
        'Shorter temporal record limits long-term trend analysis',
        "Cloud cover can reduce data availability, particularly along BC's coast",
        'At 10 m, fringing and sparse kelp beds are less likely to be detected',
      ],
      links: [
        {
          text: 'Publication: Ghanbari et al. (2026)',
          url: 'https://doi.org/10.3390/rs18203604',
        },
      ],
      imageSrc: 'images/sentinel_example.png',
      imagePlaceholder: 'Sentinel-2 image of kelp',
      imageCaption:
        'Sentinel-2 satellite image (10 m) shown in false-colour, with kelp canopy appearing red.',
      attribution: {
        text: 'This dataset was produced by the University of Victoria Spectral Lab in partnership with the Nam̓gis First Nation, the Hakai Institute, the UVic Computer Science Lab, and Vertex. For complete data attribution and methodology, refer to the associated metadata record. Funding was provided by the Canadian Space Agency and the Tula Foundation.',
        logos: [
          { src: 'images/spectral_logo.png', alt: 'UVic Spectral Lab', darkBg: false },
          { src: 'images/csa_logo.png', alt: 'Canadian Space Agency', darkBg: false },
          { src: 'images/namgis_logo.jpg', alt: 'Nam̓gis First Nation', darkBg: false },
          { src: 'images/hakai_logo.jpg', alt: 'Hakai Institute', darkBg: false },
          { src: 'images/vertex_logo.png', alt: 'Vertex', darkBg: false },
        ],
      },
    },
    {
      id: 'planet-kelp-data',
      title: 'Planet-Derived Kelp Data',
      navLabel: 'Planet',
      eyebrow: 'Satellite · 3 m',
      isBeta: true,
      betaNote:
        'Planet satellite data are currently undergoing validation and are provided here to inform future decisions about data types and representation within KelpExplorer. These data have not yet been fully validated and should be interpreted with caution. Coverage across British Columbia is incomplete and may not yet be available for all regions and/or years.',
      metadata: [
        { label: 'Resolution', value: 'High (3 m)' },
        { label: 'Coverage', value: 'Coastwide' },
        { label: 'Temporal Range', value: datasetRange('planet') },
        { label: 'Representation', value: 'Annual maximum surface canopy extent (rasters)' },
      ],
      annualArea:
        'Each hexagon’s yearly area is its kelp pixels × 9 m². Hexagons where kelp never covered 0.675% of the area show as searched areas.',
      areaMethod: {
        hexagon: '1 km²',
        pixel: '3 m (9 m²)',
        pixels: 'about 111,111',
        included: 'Kelp covered 0.675% in some year (about 750 pixels)',
        kelpPixel: 'Detected as kelp at least 3 times that year',
        year: 'Pixels seen at least 3 times reach 75% of the hexagon’s peak kelp pixel count',
        area: 'Kelp pixels × 9 m²',
      },
      description:
        "Planet's constellation of satellites provides high-resolution imagery (3 m) that enables detection of smaller and fringing nearshore kelp beds that are missed by moderate-resolution sensors. More frequent revisit times (almost near daily) provide improved chances of capturing low-tide, cloud-free imagery.",
      bestFor: [
        'Fine-scale kelp mapping',
        'Detecting small and nearshore kelp beds',
        'Monitoring short-term and seasonal change',
        'Validating and complementing other satellite-derived products (e.g. Landsat)',
      ],
      limitations: [
        'Shorter temporal record limits long-term trend analysis',
        "Cloud cover can reduce data availability, particularly along BC's coast",
        'Data access and processing costs are higher than open-access sensors such as Landsat',
      ],
      links: [],
      imageSrc: 'images/Planet_v2.jpg',
      imagePlaceholder: 'Planet image of kelp',
      imageCaption:
        'Planet satellite image (3 m) shown in false-colour captured September 14th, 2025 near Goose Island, British Columbia. Image courtesy of Planet.',
      attribution: {
        text: 'This dataset was produced by the Hakai Institute.',
        logos: [{ src: 'images/hakai_logo.jpg', alt: 'Hakai Institute', darkBg: false }],
      },
    },
    {
      id: 'aco-kelp-data',
      title: 'Airborne Coastal Observatory (ACO)-Derived Kelp Data',
      navLabel: 'ACO',
      eyebrow: 'Aircraft · 10–20 cm',
      metadata: [
        { label: 'Resolution', value: 'High (10-20cm scale)' },
        { label: 'Coverage', value: 'Regional coastal surveys' },
        { label: 'Temporal Range', value: `Annual data ${datasetRange('aco')}` },
        { label: 'Representation', value: 'Polygons of kelp extents' },
        { label: 'Data Type', value: 'File Geodatabase Feature Class (available upon request)' },
      ],
      description:
        'The Airborne Coastal Observatory uses PhaseOne cameras to deliver high-resolution kelp canopy maps across broader coastal regions. ACO data bridges the gap between drone-scale detail and satellite-scale coverage.',
      bestFor: [
        'Regional kelp assessments of species-level kelp forest extent',
        'Detailed coastline mapping',
        'Ground truthing and validation of satellite-derived products',
      ],
      limitations: ['Campaign-based availability, not continuous temporal coverage'],
      links: [
        {
          text: 'Metadata Record 2020-2022',
          url: 'https://doi.org/10.21966/kqzp-f639',
        },
        {
          text: 'Metadata Record 2023',
          url: 'https://doi.org/10.21966/qs1b-g693',
        },
        {
          text: 'Metadata Record 2024',
          url: 'https://doi.org/10.21966/w08z-zk15',
        },
      ],
      imageSrc: 'images/ACO.jpg',
      imagePlaceholder: 'ACO image of kelp',
      imageCaption:
        'Fixed-wing aerial image (0.1 m) shown in false colour captured July 14th, 2022 near Goose Island, British Columbia. Image courtesy of the Hakai Institute.',
      attribution: {
        text: "This dataset was produced by the Hakai Institute's Airborne Coastal Observatory. For complete data attribution and methodology, refer to the associated metadata records.",
        logos: [{ src: 'images/hakai_logo.jpg', alt: 'Hakai Institute', darkBg: false }],
      },
    },
    {
      id: 'drone-kelp-data',
      title: 'Drone-Derived Kelp Data',
      navLabel: 'Drone',
      eyebrow: 'Drone · cm scale',
      metadata: [
        { label: 'Resolution', value: 'Ultra-high (centimeter-scale)' },
        { label: 'Coverage', value: '11 small sites on the Central Coast of BC' },
        { label: 'Temporal Range', value: `Annual Data ${datasetRange('drone')}` },
        { label: 'Representation', value: 'Polygons of kelp extents' },
        { label: 'Data Type', value: 'File Geodatabase Feature Class' },
      ],
      description:
        'Drone surveys capture the highest resolution imagery of kelp canopy available. These datasets provide centimeter-scale detail, enabling precise mapping of individual kelp plants and canopy structure.',
      contents: [
        'Polygon vector features of canopy kelp',
        'Polygon vector features of the area of interest (AOI) of each monitoring site',
        'A metadata report (.pdf) describing methods for imagery collection, generating orthomosaics and delineating kelp extent',
        'A data dictionary (spreadsheet) describing the attributes of the canopy kelp polygons',
      ],
      bestFor: [
        'Detailed site assessments of species-level canopy extent',
        'Monitoring small-scale restoration projects',
        'Research requiring fine-scale canopy metrics',
      ],
      limitations: ['Limited geographic extent', 'Data availability depends on survey campaigns'],
      links: [
        {
          text: 'Metadata Record',
          url: 'https://doi.org/10.21966/9cbv-ra30',
        },
        {
          text: 'Direct download .zip (42.6mb)',
          url: 'https://github.com/HakaiInstitute/kelp-drone-mapping-data/archive/refs/tags/v1.0.zip',
        },
      ],
      imageSrc: 'images/drone.jpg',
      imagePlaceholder: 'Drone image of kelp',
      imageCaption:
        'Drone image (0.05 m) shown in true colour captured August 2nd, 2019, near Gosling Island, British Columbia. Image courtesy of the Hakai Institute.',
      attribution: {
        text: 'This dataset was produced by the Hakai Institute. For complete data attribution and methodology, refer to the associated metadata record.',
        logos: [{ src: 'images/hakai_logo.jpg', alt: 'Hakai Institute', darkBg: false }],
      },
    },
  ].filter((section) => !section.hidden);

  // The shared method section follows the last satellite section
  const areaSources = datasetSections.filter((s) => s.areaMethod);
  const lastAreaSourceId = areaSources.at(-1)?.id;

  const quickNav = datasetSections.flatMap((s) => [
    { label: s.navLabel, hash: s.id },
    ...(s.id === lastAreaSourceId
      ? [{ label: 'How area is calculated', hash: ANNUAL_AREA_ID }]
      : []),
  ]);

  return (
    <div className="data-page scrollable-container">
      {/* Intro */}
      <section className="data-intro">
        <h1 className="data-intro-title">{headerSection.title}</h1>
        <p className="data-intro-description">{headerSection.content}</p>
        <nav className="data-intro-nav" aria-label="Datasets on this page">
          {quickNav.map((item) => (
            <RouterLink key={item.hash} to={`#${item.hash}`} className="data-intro-chip">
              {item.label}
            </RouterLink>
          ))}
        </nav>
      </section>

      <div className="home-divider" role="presentation" />

      {/* Dataset Sections */}
      {datasetSections.map((section, sectionIndex) => (
        <Fragment key={section.id}>
          <section
            id={section.id}
            className={`data-section data-reveal${
              sectionIndex % 2 === 1 ? ' data-section--reverse' : ''
            }`}
          >
            <div className="data-section-text">
              <p className="data-section-eyebrow">{section.eyebrow}</p>
              <h2 className="data-section-title">
                {section.title}
                {section.isBeta && <span className="data-beta-chip">Beta</span>}
              </h2>

              {section.betaNote && (
                <div className="data-beta-note">
                  <strong>Beta Note:</strong> {section.betaNote}
                </div>
              )}

              {section.links.length > 0 && (
                <div className="data-section-links">
                  {section.links.map((link, index) => (
                    <a
                      key={index}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="data-section-link"
                    >
                      {link.text}
                      <ExternalLinkIcon />
                    </a>
                  ))}
                </div>
              )}

              {section.description && <p className="data-section-body">{section.description}</p>}

              {section.annualArea && (
                <p className="data-section-body">
                  {section.annualArea}{' '}
                  <RouterLink to={`#${ANNUAL_AREA_ID}`} className="data-inline-link">
                    How annual area is calculated
                  </RouterLink>
                </p>
              )}

              {section.metadata && (
                <dl className="data-meta">
                  {section.metadata.map((item, index) => (
                    <div className="data-meta-row" key={index}>
                      <dt>{item.label}</dt>
                      <dd>{item.value}</dd>
                    </div>
                  ))}
                </dl>
              )}

              {section.contents && (
                <div className="data-section-list-block">
                  <h3 className="data-section-subheading">In the data package</h3>
                  <ul className="data-section-list">
                    {section.contents.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="data-section-pair">
                {[
                  ['Best for', section.bestFor],
                  ['Limitations', section.limitations],
                ].map(
                  ([heading, items]) =>
                    items?.length > 0 && (
                      <div className="data-section-list-block" key={heading}>
                        <h3 className="data-section-subheading">{heading}</h3>
                        <ul className="data-section-list">
                          {items.map((item) => (
                            <li key={item}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )
                )}
              </div>

              {section.attribution && (
                <div className="data-attribution">
                  <h3 className="data-section-subheading">Data Attribution &amp; Credits</h3>
                  <div className="data-attribution-row">
                    {(section.attribution.logos ?? []).map((logo, i) => (
                      <span
                        key={i}
                        className={`data-attribution-logo${
                          logo.darkBg ? ' data-attribution-logo--dark' : ''
                        }`}
                      >
                        <img src={`${import.meta.env.BASE_URL}${logo.src}`} alt={logo.alt} />
                      </span>
                    ))}
                    <p className="data-attribution-text">{section.attribution.text}</p>
                  </div>
                </div>
              )}
            </div>

            <div className="data-section-media">
              {section.imageSrc ? (
                <figure className="data-figure">
                  <div className="data-figure-frame">
                    <img
                      src={`${import.meta.env.BASE_URL}${section.imageSrc}`}
                      alt={section.imagePlaceholder}
                      loading="lazy"
                    />
                  </div>
                  {section.imageCaption && <figcaption>{section.imageCaption}</figcaption>}
                </figure>
              ) : (
                <div className="data-figure-placeholder">[Image: {section.imagePlaceholder}]</div>
              )}
            </div>
          </section>
          {section.id === lastAreaSourceId && <AnnualAreaSection sources={areaSources} />}
        </Fragment>
      ))}
    </div>
  );
};

export default DataPage;
