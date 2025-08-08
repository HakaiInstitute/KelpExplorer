# Component Refactoring Documentation

## Overview
The Kelp Explorer application has been refactored from a single monolithic App.jsx file into a well-organized component structure.

## New Component Structure

```
src/
├── App.jsx (Main component - simplified)
├── App.css
├── components/
│   ├── Map.jsx (Mapbox map with all layers)
│   ├── Legend.jsx (Map legend)
│   ├── Sidebar.jsx (Sidebar container)
│   ├── charts/
│   │   ├── HexagonChart.jsx (Bar chart for Landsat data)
│   │   └── DroneChart.jsx (Stacked bar chart for drone data)
│   └── stats/
│       ├── HexagonStats.jsx (Statistics for hexagon data)
│       └── DroneStats.jsx (Statistics for drone data)
```

## Component Responsibilities

### 1. **App.jsx** (Main Container)
- State management for all child components
- Layout orchestration
- Error display
- Minimal logic, mainly composition

### 2. **Map.jsx**
- Mapbox GL initialization
- Data loading (hexagons, drone polygons, CSV)
- Layer management
- Event handlers (hover, click)
- Popups and interactions
- Map controls

### 3. **Legend.jsx**
- Color scale display
- Hexagon shape indicator
- Drone polygon shape indicator
- Static legend information

### 4. **Sidebar.jsx**
- Sidebar container and header
- Dynamic title based on selection type
- Chart container
- Delegates to appropriate chart and stats components

### 5. **HexagonChart.jsx**
- D3.js bar chart for Landsat time series
- Linear regression calculation and display
- Tooltips for data points
- Legend for chart elements
- Trend analysis display

### 6. **DroneChart.jsx**
- D3.js stacked bar chart for drone survey data
- Species-based color coding
- Regression line for total area
- Interactive tooltips
- Multi-species legend

### 7. **HexagonStats.jsx**
- Statistics calculation for hexagon data
- 2024 value, average, min, max
- Trend calculation
- R² value computation

### 8. **DroneStats.jsx**
- Statistics for drone survey data
- Latest year total, average, min, max
- Trend in m²/year
- Years of data display

## Benefits of Refactoring

### 1. **Maintainability**
- Each component has a single responsibility
- Easier to locate and fix bugs
- Clearer code organization

### 2. **Reusability**
- Charts can be reused in other contexts
- Stats components are modular
- Map component could be extended easily

### 3. **Testing**
- Components can be unit tested individually
- Easier to mock dependencies
- Better isolation of functionality

### 4. **Performance**
- Components only re-render when their props change
- Better React optimization opportunities
- Lazy loading potential for charts

### 5. **Collaboration**
- Multiple developers can work on different components
- Clear boundaries between features
- Reduced merge conflicts

## State Flow

```
App.jsx (State Owner)
    ├── Map.jsx (Updates state via callbacks)
    ├── Legend.jsx (Reads kelpStats)
    └── Sidebar.jsx (Reads selection state)
        ├── HexagonChart/DroneChart (Reads data)
        └── HexagonStats/DroneStats (Reads data)
```

## Key Patterns Used

### 1. **Prop Drilling**
- State is managed in App.jsx
- Props passed down to child components
- Callbacks passed for state updates

### 2. **Conditional Rendering**
- Sidebar shows based on showSidebar state
- Chart type determined by sidebarType
- Stats component chosen dynamically

### 3. **Separation of Concerns**
- Data visualization (D3.js) separated from React
- Business logic isolated in specific components
- Styling inline but consistent

## Future Improvements

### 1. **State Management**
- Consider Redux or Context API for complex state
- Reduce prop drilling

### 2. **Styling**
- Extract inline styles to CSS modules or styled-components
- Create a consistent theme system

### 3. **TypeScript**
- Add type definitions for better development experience
- Catch errors at compile time

### 4. **Custom Hooks**
- Extract chart logic to custom hooks
- Reusable data fetching hooks

### 5. **Error Boundaries**
- Add error boundaries for graceful error handling
- Prevent entire app crashes

### 6. **Code Splitting**
- Lazy load chart components
- Reduce initial bundle size

### 7. **Testing**
- Add unit tests for each component
- Integration tests for user flows
- E2E tests for critical paths

## Migration Notes

The refactoring maintains 100% functionality while improving code organization. All features work exactly as before:
- Map interactions
- Hexagon and drone polygon clicks
- Time series visualizations
- Statistics displays
- Legend information

No breaking changes were introduced, and the user experience remains identical.
