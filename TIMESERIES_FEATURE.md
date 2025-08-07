# Kelp Time Series Visualization Feature

## Overview
Added interactive D3.js time series plots that display when clicking on hexagons in the map.

## Changes Made

### 1. **Updated App.jsx**
- Added D3.js import for data visualization
- Created state variables for managing selected hexagon and sidebar visibility
- Added click handler to hexagons that triggers the sidebar and plot
- Implemented D3.js plotting function using `useEffect` hook
- Added sidebar UI component with:
  - Header with Grid ID display
  - Close button
  - D3.js line chart showing kelp pixel counts from 1985-2024
  - Statistics panel showing 2024 value, average, maximum, and minimum

### 2. **Updated package.json**
- Added `d3` (^7.9.0) as a dependency for creating the time series visualizations

## Features

### Interactive Time Series Plot
- **Line Chart**: Shows annual kelp pixel count from 1985 to 2024
- **Data Points**: Interactive dots that show year and count on hover
- **Gridlines**: Subtle gridlines for easier reading
- **Axis Labels**: Clear labeling of X-axis (Year) and Y-axis (Kelp Pixel Count)
- **Smooth Curve**: Uses D3's monotone curve interpolation for smooth lines

### Statistics Panel
Displays key metrics for the selected hexagon:
- **2024 Value**: Current year's kelp pixel count (highlighted in green)
- **Average**: Mean value across all years
- **Maximum**: Highest recorded value
- **Minimum**: Lowest recorded value

### User Interaction
1. **Click any hexagon** on the map to open the sidebar
2. **Hover over data points** in the chart to see exact values
3. **Click the X button** to close the sidebar

## Installation & Running

1. Install dependencies:
```bash
npm install
```

2. Run the development server:
```bash
npm run dev
```

## Technical Details

### D3.js Implementation
- Uses D3 v7 for modern, efficient data visualization
- Responsive SVG chart that fits within a 400px wide sidebar
- Automatic scale calculation based on data range
- Tooltip implementation for data point interaction

### React Integration
- Chart updates automatically when a new hexagon is selected
- Proper cleanup of D3 elements on component updates
- Efficient re-rendering using React hooks

### Styling
- Gradient header matching the map's blue-green color scheme
- Clean, modern design with proper spacing and typography
- Smooth transitions for sidebar open/close

## Color Scheme
- Line and dots: `#22c55e` (green) to match the kelp theme
- Header gradient: Purple to green (`#667eea` to `#22c55e`)
- Consistent with the existing map visualization style
