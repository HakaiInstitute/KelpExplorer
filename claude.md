# Kelp Explorer - Claude Context

## Project Overview
Interactive map visualization of kelp forest data across different scales (coastal/satellite, regional, and local drone/ACO surveys) from 1985-2024.

## Tech Stack
- React + Vite
- Mapbox GL JS for mapping
- Material-UI (MUI) for components
- D3 for color scales (Viridis)

## Key Components

### Map Component (`src/components/Map.jsx`)
- Main map initialization and layer management
- Handles three data types: satellite (coastal), drone (local), ACO (local)
- Supports two aggregation types: hexagons and DFO regions
- Color scales applied via `createColorSteps()` with dataType parameter

### Color Scale (`src/utils/colorScale.js`)
- Uses reversed Viridis scale (yellow = low, purple = high)
- Different transformations by data type:
  - Satellite/coastal: `Math.pow(reversed, 10)` - aggressive compression for huge value range
  - Drone/ACO/Regions: `Math.pow(reversed, 0.5)` - square root for even distribution
- White = 0 m², yellow starts at fractional pixel values
- Values in pixels internally, converted to m² for display (1 pixel = 900m²)

### Legend (`src/components/Legend.jsx`)
- Dynamic gradient bar matching map color scale
- Shows appropriate max values per data type
- Different scales for satellite hexagons vs regions/drone/ACO

### Sidebars
- **LeftSidebar**: Data type toggle, aggregation toggle, legend, search
- **BottomBar**: Timeline slider, detail panels for selected features

## Data Structure
- Satellite: Hexagons with `nKelp_Sum_YYYY` properties (pixels)
- Drone/ACO: Hexagons with `nKelp_Sum_YYYY_Macro/Nereo/Mixed` properties (m²)
- DFO Regions: Polygons with `nKelp_Sum_YYYY` properties (pixels)
- Years: 1985-2024 (satellite), 2015-2025 (drone), 2020-2024 (ACO)

## Recent Changes
- Updated regional/local color scales to use square root transformation for more even yellow-green distribution
- Added color for values >= 0.001 pixels (~1m²) to show yellow instead of white for small values
- Fixed legend gradient to start color at 2% instead of 10% for regional/local data
- Changed "No kelp detected" to "Low kelp amounts" and "Not measured" to "Not surveyed in {year}"

## Common Tasks

### Adjusting Color Scales
Edit `src/utils/colorScale.js`:
- Modify power transformation in `kelpColorScale()` function
- Update threshold values in `createColorSteps()`
- Different dataTypes: 'satellite', 'drone', 'aco', 'regions'

### Adding New Layers
1. Load data in `src/hooks/useKelpData.js`
2. Add source and layers in Map.jsx's `dataready` event handler
3. Create event handlers using `createLayerEventHandlers()`
4. Add visibility toggle in DataTypeToggle component

### Modifying Legend
Edit `src/components/Legend.jsx`:
- Update gradient stops in the linear-gradient CSS
- Adjust getMaxValue() for custom max value handling
- Modify getMiddleValue() for middle label positioning

## File Locations
- Map: `src/components/Map.jsx`
- Color utilities: `src/utils/colorScale.js`
- Legend: `src/components/Legend.jsx`
- Left sidebar: `src/components/LeftSidebar.jsx`
- Bottom bar: `src/components/BottomBar.jsx`
- Data hooks: `src/hooks/useKelpData.js`
- Map event handlers: `src/utils/mapEventHandlers.js`

## Important Notes
- Always pass correct `dataType` parameter to color scale functions
- Color scales work with normalized values (0-1) internally
- Mapbox uses pixel values for thresholds, display uses m²
- Feature states used for hover/selection highlighting
- Year changes update paint properties dynamically without recreating layers
