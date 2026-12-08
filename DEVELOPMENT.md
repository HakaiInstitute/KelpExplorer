# Development guide

How kelp data gets from satellite imagery to the Kelp Explorer map, how the five
repos fit together, and the hosting setup. Each repo's README covers its own commands;
this covers what sits between them.

This file names no internal paths, bucket names or credentials. Ask a maintainer for
those.

## The repos

| Repo                                                                                                     | Role                                                                                                                   |
| -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| [`habitat-mapper`](https://github.com/HakaiInstitute/habitat-mapper)                                     | Segmentation models and the `hab` CLI. Used by both satellite pipelines. [Docs](https://habitat-mapper.readthedocs.io) |
| [`satellite_kelp_mapping_planet8b`](https://github.com/HakaiInstitute/satellite_kelp_mapping_planet8b)   | PlanetScope pipeline (`pl-kelp`): select, order, segment, aggregate, review, burn                                      |
| [`satellite_kelp_mapping_sentinel2`](https://github.com/HakaiInstitute/satellite_kelp_mapping_sentinel2) | Sentinel-2 pipeline (`s2-kelp`): segment, accumulate                                                                   |
| [`KelpExplorerHexagons`](https://github.com/HakaiInstitute/KelpExplorerHexagons)                         | Aggregates the kelp rasters into hexagons (`kelp-hex run`) and traces extent polygons (`kelp-hex extent`)              |
| [`KelpExplorer`](https://github.com/HakaiInstitute/KelpExplorer)                                         | This repo: the web app                                                                                                 |

Landsat's rasters come from an earlier pipeline that isn't in any of these repos. Its
quarterly GeoTIFFs are read by `KelpExplorerHexagons` from the geospatial share.
The Aircraft (ACO) and Drone layers don't go through any of these repos either. They
are built in ArcGIS Pro by `kelp-explorer/KelpExplorer_ACO_Drone_DataPrep.ipynb` in
[`hakai-gis-tools`](https://github.com/HakaiInstitute/hakai-gis-tools), from kelp
polygons digitized from the ACO orthomosaics and drone surveys. See
[Adding Aircraft (ACO) and Drone data](#adding-aircraft-aco-and-drone-data).
`scripts/match_drone_to_hexagon.py` here is a leftover from an early prototype. It is not
part of that workflow, and nothing in the app reads its output.

## Data flow

```mermaid
graph TD
    PL[PlanetScope imagery<br/>Planet API → S3] --> P8[planet8b<br/>pl-kelp]
    CDSE[Sentinel-2 L2A<br/>Copernicus Data Space] --> S2[sentinel2<br/>s2-kelp]
    HM[habitat-mapper<br/>models from Hugging Face] -.-> P8
    HM -.-> S2

    P8 -->|"*_kelp_detections / observations / fraction (COG)"| RAS[Kelp rasters<br/>geospatial share]
    S2 -->|"same three COGs"| RAS
    LS[Landsat quarterly GeoTIFFs] --> RAS

    RAS --> KH[KelpExplorerHexagons<br/>kelp-hex]
    KH -->|"run: hexagon layer + CSVs"| HEX[GeoJSON]
    KH -->|"extent: GeoParquet"| EXT[Extent polygons]

    POLY[ACO and drone kelp polygons<br/>digitized, with species] --> NB[hakai-gis-tools<br/>ACO_Drone_DataPrep notebook]
    NB -->|"GeoJSON, WGS84"| HEX

    HEX -->|"copy into data/"| KE[KelpExplorer<br/>data/ → prepare-data → public/*.json.gz]
    EXT -->|"upload in Mapbox Studio"| MB[Mapbox tilesets]
    MB -->|"tileset ID in extentTilesets.js"| KE
    KE -->|Amplify| WEB[kelpexplorer.hakai.org]
```

Each year's run is roughly:

1. **Segment** the year's imagery with `pl-kelp` and `s2-kelp`. Both call habitat-mapper.
2. **Aggregate** to per-pixel detection counts, observation counts and kelp fraction
   (Cloud-Optimized GeoTIFFs, BC Albers). Planet has a manual QGIS review step before
   `burn` writes the final rasters.
3. **Hexagons**: run `kelp-hex run` per sensor on those rasters, then copy the output
   into this repo (below).
4. **Extent layers**: run `kelp-hex extent` per sensor, then publish to Mapbox (below).
5. Open a PR against `dev`; merging `dev` to `main` releases.

Follow each pipeline's README for the commands and options.

## Where things live

| Thing                             | Where                                                                                                                                                                                                                  |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Model weights                     | [Hugging Face](https://huggingface.co/HakaiInstitute), open to anyone. habitat-mapper downloads them on first use by model name (`kelp-ps8b` for PlanetScope, `kelp-skema` for Sentinel-2). Nothing to set up by hand. |
| Planet imagery                    | Ordered through the Planet API and delivered to an S3 bucket by `pl-kelp order`. `pl-kelp segment` downloads it to local working storage.                                                                              |
| Sentinel-2 imagery                | Downloaded from Copernicus Data Space to local working storage by `s2-kelp segment`. Budget 0.5–1 TB per year.                                                                                                         |
| Output rasters and Landsat inputs | A shared geospatial network drive, which `KelpExplorerHexagons` reads from. The path is set per sensor in its `sensors.toml`. A DVC remote uses the same root.                                                         |
| Hexagon grids                     | Shipped with `KelpExplorerHexagons` in its `data/` directory. `kelp-hex make-grid` builds new sizes.                                                                                                                   |
| Mapbox tilesets and styles        | The `hakai` Mapbox account.                                                                                                                                                                                            |
| Web app                           | AWS Amplify.                                                                                                                                                                                                           |

Ask a maintainer for the share location, the S3 bucket, the Planet and Copernicus
credentials, and Amplify and Mapbox access.

## Adding hexagons to Kelp Explorer

1. In `KelpExplorerHexagons`, run `kelp-hex inspect --sensor <name>` to confirm the
   rasters and dates, then `kelp-hex run --sensor <name> --format .geojson`.
   Hexagon sizes are 10 km² (Landsat), 5 km² (Sentinel-2) and 1 km² (Planet). The
   output names the hexagon size.
2. Export the hexagon layer as GeoJSON in **WGS84 (EPSG:4326)**. Mapbox GL expects
   lon/lat, and the pipeline works in BC Albers (EPSG:3005), so a layer left in its
   working CRS draws in the wrong place or not at all. Usually done in QGIS: open the
   layer, then Export > Save Features As, format GeoJSON, CRS EPSG:4326. On the
   command line: `ogr2ogr -f GeoJSON -t_srs EPSG:4326 out.geojson in.gpkg`.
3. Put the WGS84 GeoJSON in `data/` here. Existing files are named
   `<Sensor>_Kelp_<size>Hex_<date>.geojson`. Remove the superseded file.
4. Point the dataset's `file` in `DATASETS` (`src/utils/dataSources.js`) at the new
   name. `dataSources.test.js` fails if its fallback years no longer match the file.
   For a brand-new dataset see "Adding a Dataset" in `CLAUDE.md`.
5. Properties the app reads: `nKelp_Sum_<year>` (m²), plus `status` and the label
   field. Species sources use `nKelp_Sum_<year>_<Species>`.
6. Optional: `npm run optimize:geojson` reports how much coordinate precision (default 6
   decimals, about 11 cm) can be trimmed; add `-- --write` to rewrite the files in place.
   Source files shipped 14–17 decimals, which dominated their size.
7. `npm run dev` or `npm run build` runs `scripts/prepare-data.mjs` first. It trims each
   file to what the app reads and drops `not_observed` hexagons. It then gzips the result
   to `public/<name>.json.gz` (not committed). It fails if trimming changes a file's year
   coverage, so a bad column rename shows up at build time.
8. At runtime the browser downloads the `.json.gz` and inflates it
   (`src/utils/datasetFile.js`). Amplify doesn't compress GeoJSON, which is why the
   files are gzipped at build time.

`CLAUDE.md` covers how the app then uses the data: `status` handling, searched
hexagons, trend and status modes.

## Adding Aircraft (ACO) and Drone data

Both layers come from kelp polygons digitized from imagery, each with an image date
and a species, rather than from classified rasters. One ArcGIS Pro notebook in
`hakai-gis-tools` (`kelp-explorer/KelpExplorer_ACO_Drone_DataPrep.ipynb`) handles both.
Set `sensor` (`'ACO'` or `'Drone'`) and `process_years` (end year exclusive) in the
first cell. The inputs live in the Kelp Explorer project geodatabase on the shared drive.

The two differ in what the values are summed over:

|                         | Aircraft (ACO)                                                                                                     | Drone                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| Summed over             | A 1 km² hexagon grid (`ACO_Hexagons_V5`, `GRID_ID`)                                                                | One survey-area polygon (AOI) per site (`Drone_AOIs`, `siteName`)                         |
| Drawn as                | Those hexagons                                                                                                     | One small display hexagon per site (`Drone_Site_Hexagons`), joined on `siteName`          |
| Coverage                | Per year, from the orthomosaic footprints (below)                                                                  | Assumed complete for any year the site has kelp polygons                                  |
| Years / features (now)  | 2020–2024, 294 hexagons                                                                                            | 2015–2025, 11 sites                                                                       |

A drone hexagon's value is the kelp area of the whole survey site, not of the
hexagon it's drawn as.

Steps in the notebook:

1. **ACO coverage (ACO only).** List the orthomosaics flagged for Kelp Explorer
   (`ACO_KE_Dataset = 'Yes'` in GORD). The notebook finds each one's `_bounds.shp`
   footprint, merges them and dissolves by acquisition year. It then clips the hexagons
   to each year's footprint and drops any hexagon under 1 km² after clipping. A hexagon
   counts for a year only if that year's imagery covers all of it.
2. **Kelp by year.** Split the kelp polygons by the year of their `img_date` field. For
   ACO, keep only polygons that intersect that year's covered hexagons.
3. **Summarize.** `SummarizeWithin` sums kelp area (m²) per hexagon (ACO) or per AOI
   (drone), grouped by the `species` / `ke_species` field.
4. **Join to the display layer** as `nKelp_Sum_<year>_Macro` and `nKelp_Sum_<year>_Nereo`.
   Species are matched by name (`ner…` → Nereo, `macr…` → Macro). Values mean:
   - a number: kelp area in m². `0` means the area was surveyed and that species
     wasn't found.
   - null: not surveyed that year. Also null when any polygon in the hexagon has a
     blank or non-kelp species, so a mislabelled polygon blanks that hexagon's year.
   - Drone only: a site with `0` for both species is set to null. Every AOI
     appears every year, so 0/0 means the site wasn't flown rather than that
     it had no kelp.
5. **Export and QC.** The export cell writes
   `<sensor>_kelp_hex_summary<timestamp>.geojson`, already in WGS84, and reports years,
   species and value ranges per field. Check for missing years or species before
   using it. The last cell (run in ArcGIS Pro's Python window) exports a QC map per
   field.
6. **Add it to the app** as in steps 3–8 of the previous section: copy the file into
   `data/`, point the `aco` or `drone` entry in `DATASETS` at it, and update
   `fallbackYears`. Both are `kind: 'species'` datasets.

Only Macro and Nereo are produced. The app's species charts also handle a `Mixed`
category, which neither file currently has.

## Adding kelp extent layers to Mapbox

The footprint ("max extent") outlines are vector tilesets, not bundled GeoJSON, so
the browser only fetches tiles for the current view. Each is declared in
`src/utils/extentTilesets.js`.

1. Generate the polygons: `kelp-hex extent --sensor <planet|s2|landsat>`. This writes a
   GeoParquet of the kelp footprint (kelp in any year) with an `area_m2` column. Add
   `--annual` for a per-year layer; the app currently uses only the any-year layer.
   `kelp-hex` doesn't cover ACO or drone. Their footprints (`ACO_MaxExtent_Simplified`,
   `Drone_Kelp_MaxExtent_Simplified`) are a union of all the ACO or drone kelp
   polygons across every year, run through Simplify Polygon in ArcGIS Pro.

2. Convert it to a format Mapbox Studio accepts (GeoJSON), clipping or simplifying if
   needed. Existing names such as `Landsat_kelp_maxextent_clipped_<date>` and
   `ACO_MaxExtent_Simplified` show what was done to previous uploads.
3. Upload it in [Mapbox Studio](https://studio.mapbox.com/tilesets/) on the `hakai` account.
   Existing tilesets are built for z5–12 (z5–16 for ACO; the drone tileset starts at
   z7). Replace the existing tileset in place, or create a new one.
4. In `extentTilesets.js`, update:
   - `url`: `mapbox://hakai.<tileset id>`. If you replaced the tileset in place, add
     or bump `?v=N`, because browsers cache the TileJSON.
   - `sourceLayer`: the layer name inside the tileset. Studio shows it on the
     tileset page. It is usually a generated ID, so note the file it came from in a
     comment as the existing entries do.
   - `minzoom` to match the zoom range the tileset was built for.
5. Check in the app with the "Footprint" checkbox on the map page. It defaults to hidden
   and only the active source's footprint shows.

The Mapbox access token in `Map.jsx` is a public (`pk.`) token, as Mapbox GL JS
requires, so it ships to the browser. Rotating it means editing the source.

## Web hosting

- **Platform**: AWS Amplify, one app with three kinds of deployment:

  | Trigger                    | Result                                                                                                 |
  | -------------------------- | ------------------------------------------------------------------------------------------------------ |
  | Push to `main`             | Production: <https://kelpexplorer.hakai.org>                                                           |
  | Push to `dev`              | Persistent dev site, linked from the README                                                            |
  | PR against `dev` or `main` | Preview at `https://pr-<number>.<app-id>.amplifyapp.com`, posted on the PR, deleted when the PR closes |

- **Build**: `npm run build` (runs `prebuild`, which creates `public/*.json.gz`, then
  `vite build`) with Node 22 (`.nvmrc`, `engines`). The build settings live in the
  Amplify console, not in this repo. A build fails if `data/` is missing or a file's
  coverage changes under trimming.
- **Environment variables**: the app needs none. The only one it reads is the optional
  `VITE_BASE_PATH` (default `/`), the Vite `base` for serving under a sub-path.
- **Compression**: Amplify doesn't compress GeoJSON, hence the gzipped dataset files.
- **Branches**: `dev` is the integration branch; PRs target it. `main` is what's
  live.
- **Access**: Amplify and Mapbox access go through a maintainer. CI runs lint and tests
  from `.github/workflows/`.
