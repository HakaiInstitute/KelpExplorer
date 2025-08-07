# Drone Polygon Visualization Feature

## Overview
Added interactive D3.js stacked bar charts for drone survey data that display when clicking on drone polygons in the map.

## Features Added

### 1. **Stacked Bar Charts**
- Shows kelp area (m²) by species over time
- Each species has a different color:
  - Macro: Green (#22c55e)
  - Nereo: Blue (#3b82f6)
  - Mixed: Orange (#f59e0b)
  - Additional species: Red (#ef4444)
- Bars are stacked to show total area and composition
- Interactive tooltips on hover showing Year, Species, and Area

### 2. **Linear Regression Line**
- Red dashed line showing trend of TOTAL kelp area (all species combined)
- Calculated using least squares regression
- Displayed over the stacked bars at 70% opacity

### 3. **Dynamic Sidebar**
The sidebar now adapts based on what's clicked:
- **Hexagon Click**: Shows line chart with pixel counts (1985-2024)
- **Drone Polygon Click**: Shows stacked bar chart with area measurements

### 4. **Drone Data Statistics Panel**
When viewing drone data, displays:
- Latest year's total area (m²)
- Average area across all years
- Maximum and minimum total areas
- Trend (m²/year) with color coding
- Number of years with data

### 5. **Legend**
- Color-coded boxes for each kelp species
- Separate indicator for trend line
- Positioned to the right of the chart

## Data Source
- CSV file: `/public/kelp_area_yearly_data.csv`
- Contains columns: year, siteName, species, avg_area
- Data parsed and grouped by site and year

## Technical Implementation

### Data Processing
```javascript
// Parse CSV data
const parsedDroneData = d3.csvParse(droneDataText, d => ({
  year: +d.year,
  siteName: d.siteName,
  species: d.species,
  avg_area: +d.avg_area
}));

// Restructure for stacking
const dataByYear = years.map(year => {
  const yearData = { year };
  species.forEach(sp => {
    const record = siteData.find(d => d.year === year && d.species === sp);
    yearData[sp] = record ? record.avg_area : 0;
  });
  yearData.total = /* sum of all species */;
  return yearData;
});
```

### D3.js Stacking
```javascript
const stack = d3.stack()
  .keys(species)
  .order(d3.stackOrderNone)
  .offset(d3.stackOffsetNone);

const stackedData = stack(dataByYear);
```

### Regression Calculation
- Uses combined total of all species for each year
- Same linear regression formula as hexagon data
- Trend displayed as m²/year instead of pixels/year

## User Interaction

1. **Click on a drone polygon** (orange areas on map)
2. **Sidebar opens** showing:
   - Site name in header
   - Stacked bar chart with species composition
   - Regression trend line
   - Statistics panel with key metrics
3. **Hover over bars** to see detailed values
4. **Click X button** to close sidebar

## Visual Design

### Color Scheme
- **Species Colors**: Green, Blue, Orange, Red (automatic assignment)
- **Trend Line**: Red dashed (#ef4444)
- **Positive Trend Text**: Green (#22c55e)
- **Negative Trend Text**: Red (#ef4444)
- **Stable Trend Text**: Gray (#6b7280)

### Chart Layout
- Width: 360px (with margins: 240px chart area)
- Height: 300px (with margins: 240px chart area)
- X-axis: Years (rotated 45° for readability)
- Y-axis: Area in m²
- Legend: Right side of chart

## State Management

### New State Variables
```javascript
const [selectedDronePolygon, setSelectedDronePolygon] = useState(null);
const [sidebarType, setSidebarType] = useState(null); // 'hexagon' or 'drone'
const [droneKelpData, setDroneKelpData] = useState(null);
```

### Click Handlers
- Hexagon click: Sets `sidebarType` to 'hexagon'
- Drone polygon click: Sets `sidebarType` to 'drone'
- Each click clears the other selection

## Benefits

1. **Unified Interface**: Single sidebar handles both data types
2. **Species Composition**: Visual breakdown of kelp types
3. **Temporal Trends**: Clear visualization of changes over time
4. **Quantitative Analysis**: Exact area measurements and trends
5. **Comparative View**: Can switch between satellite (hexagon) and drone data

## How to Use

1. **Run the application**:
   ```bash
   npm run dev
   ```

2. **Interact with drone polygons**:
   - Orange polygons on the map represent drone survey areas
   - Click any orange polygon to view its data
   - Different sites have different years of coverage
   - Some sites have multiple kelp species

3. **Read the visualization**:
   - Bar height = total kelp area
   - Bar segments = different species
   - Red dashed line = overall trend
   - Statistics panel = numerical summary

## Example Sites
Based on the data, sites include:
- Simonds
- Golden
- Manley_Womanley
- North_Beach
- Stryker
- Triquet
- Triquetta
- West_Beach_Second_Beach

Each site may have different:
- Years of data (2017-2024 range)
- Species composition (Macro, Nereo, Mixed)
- Total area coverage
- Trends over time

## Next Steps (Optional)
1. Add species-specific trend lines
2. Export functionality for charts
3. Comparison view between sites
4. Seasonal data if available
5. Integration with environmental variables

The drone polygon visualization is now fully integrated with your Kelp Explorer application!