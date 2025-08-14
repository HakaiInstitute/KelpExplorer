#!/usr/bin/env python3
"""
Script to match drone survey polygons to overlapping Landsat hexagons.
This creates a mapping file that can be used to quickly lookup which hexagon
corresponds to each drone survey area.

Requirements:
- geopandas
- shapely
- pandas
- json

Usage:
python match_drone_to_hexagon.py
"""

import json
import geopandas as gpd
import pandas as pd
from shapely.geometry import shape, Point
import warnings
warnings.filterwarnings('ignore')

def load_drone_polygons(filepath='../public/Drone_AOI_Polygons.geojson'):
    """Load drone survey polygons from GeoJSON file."""
    print(f"Loading drone polygons from {filepath}")
    gdf = gpd.read_file(filepath)
    return gdf

def load_hexagon_data(filepath='../public/HexGrid_CentralCoast10k_annual_20250805.json'):
    """Load hexagon data from JSON file."""
    print(f"Loading hexagon data from {filepath}")
    with open(filepath, 'r') as f:
        data = json.load(f)
    
    # Convert to GeoDataFrame
    features = []
    for feature in data['features']:
        geometry = shape(feature['geometry'])
        properties = feature['properties']
        features.append({
            'geometry': geometry,
            'GRID_ID': properties.get('GRID_ID'),
            **properties
        })
    
    gdf = gpd.GeoDataFrame(features)
    gdf.set_crs(epsg=4326, inplace=True)
    return gdf

def find_overlapping_hexagon(drone_polygon, hexagons_gdf):
    """
    Find the hexagon that overlaps with or is closest to a drone polygon.
    
    Args:
        drone_polygon: Shapely polygon geometry
        hexagons_gdf: GeoDataFrame of hexagons
    
    Returns:
        GRID_ID of the overlapping/nearest hexagon
    """
    # First, try to find direct overlap
    overlaps = hexagons_gdf[hexagons_gdf.geometry.intersects(drone_polygon)]
    
    if len(overlaps) > 0:
        # If multiple overlaps, choose the one with largest intersection area
        if len(overlaps) > 1:
            overlaps['intersection_area'] = overlaps.geometry.apply(
                lambda x: x.intersection(drone_polygon).area
            )
            best_match = overlaps.loc[overlaps['intersection_area'].idxmax()]
        else:
            best_match = overlaps.iloc[0]
        return best_match['GRID_ID']
    
    # If no overlap, find the nearest hexagon
    drone_centroid = drone_polygon.centroid
    hexagons_gdf['distance'] = hexagons_gdf.geometry.apply(
        lambda x: x.distance(drone_centroid)
    )
    nearest = hexagons_gdf.loc[hexagons_gdf['distance'].idxmin()]
    return nearest['GRID_ID']

def create_mapping(drone_gdf, hexagons_gdf):
    """
    Create a mapping from drone survey sites to hexagon GRID_IDs.
    
    Args:
        drone_gdf: GeoDataFrame of drone polygons
        hexagons_gdf: GeoDataFrame of hexagons
    
    Returns:
        Dictionary mapping site names to hexagon GRID_IDs
    """
    mapping = {}
    
    for idx, row in drone_gdf.iterrows():
        site_name = row.get('siteName', row.get('name', f'Site_{idx}'))
        polygon = row.geometry
        
        hexagon_id = find_overlapping_hexagon(polygon, hexagons_gdf)
        mapping[site_name] = hexagon_id
        
        print(f"  {site_name} -> Hexagon {hexagon_id}")
    
    return mapping

def save_mapping(mapping, output_file='../public/drone_to_hexagon_mapping.json'):
    """Save the mapping to a JSON file."""
    with open(output_file, 'w') as f:
        json.dump(mapping, f, indent=2)
    print(f"\nMapping saved to {output_file}")

def create_comparison_data(mapping, drone_data_file='../public/kelp_area_yearly_data.csv', 
                          hexagon_file='../public/HexGrid_CentralCoast10k_annual_20250805.json'):
    """
    Create a comparison dataset with both drone and Landsat data for matched locations.
    """
    # Load drone kelp data
    drone_df = pd.read_csv(drone_data_file)
    
    # Load hexagon data
    with open(hexagon_file, 'r') as f:
        hexagon_data = json.load(f)
    
    # Create hexagon lookup
    hexagon_lookup = {}
    for feature in hexagon_data['features']:
        grid_id = feature['properties']['GRID_ID']
        hexagon_lookup[grid_id] = feature['properties']
    
    # Create comparison records
    comparisons = []
    PIXEL_TO_M2 = 900  # 30x30m = 900m²
    
    for site_name, grid_id in mapping.items():
        # Get drone data for this site
        site_drone_data = drone_df[drone_df['siteName'] == site_name]
        
        if grid_id in hexagon_lookup:
            hex_props = hexagon_lookup[grid_id]
            
            # Get years with drone data
            drone_years = site_drone_data['year'].unique()
            
            for year in drone_years:
                # Get drone data for this year
                year_drone_data = site_drone_data[site_drone_data['year'] == year]
                drone_total_area = year_drone_data['avg_area'].sum()
                
                # Get Landsat data for this year
                landsat_key = f'nKelp_Sum_{year}'
                if landsat_key in hex_props:
                    landsat_pixels = hex_props[landsat_key]
                    landsat_area = landsat_pixels * PIXEL_TO_M2
                    
                    comparisons.append({
                        'site_name': site_name,
                        'hexagon_grid_id': grid_id,
                        'year': year,
                        'drone_area_m2': drone_total_area,
                        'landsat_area_m2': landsat_area,
                        'difference_m2': drone_total_area - landsat_area,
                        'ratio': drone_total_area / landsat_area if landsat_area > 0 else None
                    })
    
    # Save comparison data
    comparison_df = pd.DataFrame(comparisons)
    comparison_df.to_csv('../public/drone_landsat_comparison.csv', index=False)
    print(f"\nComparison data saved to ../public/drone_landsat_comparison.csv")
    
    # Print summary statistics
    if len(comparison_df) > 0:
        print("\nSummary Statistics:")
        print(f"  Average drone area: {comparison_df['drone_area_m2'].mean():.0f} m²")
        print(f"  Average Landsat area: {comparison_df['landsat_area_m2'].mean():.0f} m²")
        valid_ratios = comparison_df['ratio'].dropna()
        if len(valid_ratios) > 0:
            print(f"  Average drone/Landsat ratio: {valid_ratios.mean():.2f}")
            print(f"  Median drone/Landsat ratio: {valid_ratios.median():.2f}")

def main():
    """Main execution function."""
    print("Matching Drone Polygons to Hexagons")
    print("=" * 40)
    
    # Load data
    drone_gdf = load_drone_polygons()
    hexagons_gdf = load_hexagon_data()
    
    print(f"\nFound {len(drone_gdf)} drone polygons")
    print(f"Found {len(hexagons_gdf)} hexagons")
    
    # Create mapping
    print("\nCreating mapping:")
    mapping = create_mapping(drone_gdf, hexagons_gdf)
    
    # Save mapping
    save_mapping(mapping)
    
    # Create comparison dataset
    print("\nCreating comparison dataset...")
    create_comparison_data(mapping)
    
    print("\nComplete!")

if __name__ == "__main__":
    main()