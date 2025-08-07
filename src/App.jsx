import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import { interpolateBuGn } from "d3-scale-chromatic";
import * as d3 from "d3";
import "mapbox-gl/dist/mapbox-gl.css";
import "./App.css";

// Set your Mapbox access token
mapboxgl.accessToken =
  "pk.eyJ1IjoiaGFrYWkiLCJhIjoiY20wbXh4emprMDc3cjJrcTI5czI3cXRjbCJ9.XNfWqelIzmfMTVRJlc7nIg";

function App() {
  const mapContainer = useRef(null);
  const map = useRef(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState(null);
  const [kelpStats, setKelpStats] = useState({ min: 0, max: 0 });
  const [selectedHexagon, setSelectedHexagon] = useState(null);
  const [selectedDronePolygon, setSelectedDronePolygon] = useState(null);
  const [showSidebar, setShowSidebar] = useState(false);
  const [sidebarType, setSidebarType] = useState(null); // 'hexagon' or 'drone'
  const [droneKelpData, setDroneKelpData] = useState(null);
  const chartRef = useRef(null);

  useEffect(() => {
    // Prevent re-initialization
    if (map.current) return;

    // Ensure container is available
    if (!mapContainer.current) {
      console.error("Map container not available");
      return;
    }

    console.log("Initializing map...");
    console.log("Container element:", mapContainer.current);
    console.log("Container dimensions:", {
      width: mapContainer.current.offsetWidth,
      height: mapContainer.current.offsetHeight,
    });

    try {
      map.current = new mapboxgl.Map({
        container: mapContainer.current,
        style: "mapbox://styles/mapbox/light-v11",
        center: [-128.5, 50.8],
        zoom: 9,
        attributionControl: true,
        preserveDrawingBuffer: true,
      });

      // Add navigation controls
      map.current.addControl(new mapboxgl.NavigationControl(), "top-right");

      // Track all events for debugging
      map.current.on("error", (e) => {
        console.error("Mapbox error:", e);
        setMapError(e.error?.message || "Unknown map error");
      });

      map.current.on("style.load", () => {
        console.log("Style loaded successfully");
      });

      map.current.on("load", async () => {
        console.log("Map fully loaded!");
        setMapLoaded(true);

        // Load drone kelp area data
        try {
          const droneDataResponse = await fetch("/kelp_area_yearly_data.csv");
          const droneDataText = await droneDataResponse.text();
          const parsedDroneData = d3.csvParse(droneDataText, (d) => ({
            year: +d.year,
            siteName: d.siteName,
            species: d.species,
            avg_area: +d.avg_area,
          }));
          setDroneKelpData(parsedDroneData);
          console.log(
            "Drone kelp data loaded:",
            parsedDroneData.length,
            "records"
          );
        } catch (error) {
          console.error("Error loading drone kelp data:", error);
        }

        // Load and add the kelp hexagon data
        try {
          const response = await fetch(
            "/HexGrid_CentralCoast10k_annual_20250805.json"
          );
          const kelpData = await response.json();

          console.log("Kelp data loaded:", {
            type: kelpData.type,
            features: kelpData.features?.length || 0,
          });

          // Ensure features have IDs for hover effect
          if (kelpData.features) {
            kelpData.features.forEach((feature, index) => {
              console.log(feature);
              if (!feature.id) {
                feature.id = index;
              }
            });
          }

          // Add the GeoJSON source
          map.current.addSource("kelp-hexagons", {
            type: "geojson",
            data: kelpData,
          });

          // Calculate statistics for nKelp_Sum_2024 data distribution
          let minKelp = Infinity;
          let maxKelp = -Infinity;
          let totalHexagons = 0;
          let hexagonsWithKelp = 0;
          const kelpValues = [];

          kelpData.features.forEach((feature) => {
            // Filter out features without nKelp_Sum_2024 data
            kelpData.features = kelpData.features.filter((feature) => {
              // console.log(
              //   feature.properties.GRID_ID,
              //   feature.properties.nKelp_Sum_2024
              // );

              return feature.properties.nKelp_Sum_2024 != null;
            });
            const kelpCount = feature.properties.nKelp_Sum_2024 || 0;
            kelpValues.push(kelpCount);
            if (kelpCount < minKelp) minKelp = kelpCount;
            if (kelpCount > maxKelp) maxKelp = kelpCount;
            if (kelpCount > 0) hexagonsWithKelp++;
            totalHexagons++;
          });

          // Calculate median
          const sortedKelp = [...kelpValues].sort((a, b) => a - b);
          const median = sortedKelp[Math.floor(sortedKelp.length / 2)];

          console.log("Kelp statistics (nKelp_Sum_2024):", {
            min: minKelp,
            max: maxKelp,
            median: median,
            totalHexagons: totalHexagons,
            hexagonsWithKelp: hexagonsWithKelp,
            percentWithKelp:
              ((hexagonsWithKelp / totalHexagons) * 100).toFixed(1) + "%",
          });
          setKelpStats({ min: minKelp, max: maxKelp });

          // Add a fill layer for the hexagons with BuGn color scheme
          // Using d3's BuGn (Blue-Green) sequential multi-hue color scale
          map.current.addLayer({
            id: "kelp-hexagons-fill",
            type: "fill",
            source: "kelp-hexagons",
            paint: {
              "fill-color": [
                "step",
                ["get", "nKelp_Sum_2024"],
                "#ffffff", // 0 - white (no kelp)
                1,
                interpolateBuGn(0.1), // 1+ pixels
                10,
                interpolateBuGn(0.2), // 10+ pixels
                25,
                interpolateBuGn(0.3), // 25+ pixels
                50,
                interpolateBuGn(0.4), // 50+ pixels
                75,
                interpolateBuGn(0.5), // 75+ pixels
                100,
                interpolateBuGn(0.6), // 100+ pixels
                150,
                interpolateBuGn(0.7), // 150+ pixels
                200,
                interpolateBuGn(0.8), // 200+ pixels
                250,
                interpolateBuGn(0.9), // 250+ pixels
                300,
                interpolateBuGn(1.0), // 300+ pixels (darkest)
              ],
              "fill-opacity": 0.7,
            },
          });

          // Add an outline layer for the hexagons
          map.current.addLayer({
            id: "kelp-hexagons-outline",
            type: "line",
            source: "kelp-hexagons",
            paint: {
              "line-color": "#000000",
              "line-width": 1,
              "line-opacity": 0.3,
            },
          });

          // Add hover effect
          let hoveredHexId = null;

          // Create popup
          const popup = new mapboxgl.Popup({
            closeButton: false,
            closeOnClick: false,
          });

          map.current.on("mousemove", "kelp-hexagons-fill", (e) => {
            map.current.getCanvas().style.cursor = "pointer";

            if (e.features.length > 0) {
              if (hoveredHexId !== null) {
                map.current.setFeatureState(
                  { source: "kelp-hexagons", id: hoveredHexId },
                  { hover: false }
                );
              }

              hoveredHexId = e.features[0].id;
              map.current.setFeatureState(
                { source: "kelp-hexagons", id: hoveredHexId },
                { hover: true }
              );

              // Show popup with feature properties
              const properties = e.features[0].properties;
              const coordinates = e.lngLat;
              const kelpCount2024 = properties.nKelp_Sum_2024 || 0;
              const gridId = properties.GRID_ID || "Unknown";

              const html = `
                <div style="padding: 10px;">
                  <h4 style="margin: 0 0 8px 0; color: #333;">Kelp Count 2024</h4>
                  <div style="font-size: 18px; font-weight: bold; color: #08519c; margin-bottom: 8px;">
                    ${kelpCount2024} 
                  </div>
                  <div style="font-size: 12px; color: #666;">
                    Grid ID: ${gridId}
                  </div>
                </div>
              `;

              popup.setLngLat(coordinates).setHTML(html).addTo(map.current);
            }
          });

          map.current.on("mouseleave", "kelp-hexagons-fill", () => {
            map.current.getCanvas().style.cursor = "";

            if (hoveredHexId !== null) {
              map.current.setFeatureState(
                { source: "kelp-hexagons", id: hoveredHexId },
                { hover: false }
              );
            }
            hoveredHexId = null;
            popup.remove();
          });

          // Add click handler for hexagons
          map.current.on("click", "kelp-hexagons-fill", (e) => {
            if (e.features.length > 0) {
              const feature = e.features[0];
              setSelectedHexagon(feature.properties);
              setSelectedDronePolygon(null);
              setSidebarType("hexagon");
              setShowSidebar(true);
            }
          });

          // Update paint property for hover effect
          map.current.setPaintProperty("kelp-hexagons-fill", "fill-opacity", [
            "case",
            ["boolean", ["feature-state", "hover"], false],
            0.9,
            0.7,
          ]);

          // Fit map to the bounds of the data
          const bounds = new mapboxgl.LngLatBounds();
          kelpData.features.forEach((feature) => {
            if (feature.geometry.type === "Polygon") {
              feature.geometry.coordinates[0].forEach((coord) => {
                bounds.extend(coord);
              });
            }
          });

          map.current.fitBounds(bounds, {
            padding: 50,
            duration: 0,
          });

          // Load and add drone polygon data
          try {
            const droneResponse = await fetch("/Drone_AOI_Polygons.geojson");
            const droneData = await droneResponse.json();

            console.log("Drone data loaded:", {
              type: droneData.type,
              features: droneData.features?.length || 0,
            });

            // Add the drone polygons source
            map.current.addSource("drone-polygons", {
              type: "geojson",
              data: droneData,
            });

            // Add a fill layer for the drone polygons
            map.current.addLayer({
              id: "drone-polygons-fill",
              type: "fill",
              source: "drone-polygons",
              paint: {
                "fill-color": "#ff6b35", // Orange color for drone areas
                "fill-opacity": 0.3,
              },
            });

            // Add an outline layer for the drone polygons
            map.current.addLayer({
              id: "drone-polygons-outline",
              type: "line",
              source: "drone-polygons",
              paint: {
                "line-color": "#ff6b35",
                "line-width": 2,
                "line-opacity": 1,
              },
            });

            // Add labels for drone polygons if they have name properties
            map.current.addLayer({
              id: "drone-polygons-labels",
              type: "symbol",
              source: "drone-polygons",
              layout: {
                "text-field": ["get", "name"],
                "text-font": ["Open Sans Bold", "Arial Unicode MS Bold"],
                "text-size": 12,
                "text-anchor": "center",
              },
              paint: {
                "text-color": "#ff6b35",
                "text-halo-color": "#ffffff",
                "text-halo-width": 2,
              },
            });

            // Add hover effect for drone polygons
            let hoveredDroneId = null;

            map.current.on("mousemove", "drone-polygons-fill", (e) => {
              map.current.getCanvas().style.cursor = "pointer";

              if (e.features.length > 0) {
                // Remove previous hover state
                if (hoveredDroneId !== null) {
                  map.current.setFeatureState(
                    { source: "drone-polygons", id: hoveredDroneId },
                    { hover: false }
                  );
                }

                // Set new hover state
                const feature = e.features[0];
                hoveredDroneId =
                  feature.id || feature.properties.id || Math.random();

                if (!feature.id) {
                  feature.id = hoveredDroneId;
                }

                map.current.setFeatureState(
                  { source: "drone-polygons", id: hoveredDroneId },
                  { hover: true }
                );

                // Show popup with drone polygon properties
                const properties = feature.properties;
                const coordinates = e.lngLat;
                const html = `
                  <div style="padding: 10px; background: #fff5f0;">
                    <h4 style="margin: 0 0 8px 0; color: #ff6b35;">Drone Survey Area</h4>
                    ${Object.entries(properties)
                      .map(
                        ([key, value]) => `<strong>${key}:</strong> ${value}`
                      )
                      .join("<br>")}
                  </div>
                `;

                popup.setLngLat(coordinates).setHTML(html).addTo(map.current);
              }
            });

            map.current.on("mouseleave", "drone-polygons-fill", () => {
              map.current.getCanvas().style.cursor = "";

              if (hoveredDroneId !== null) {
                map.current.setFeatureState(
                  { source: "drone-polygons", id: hoveredDroneId },
                  { hover: false }
                );
                hoveredDroneId = null;
              }
              popup.remove();
            });

            // Add click handler for drone polygons
            map.current.on("click", "drone-polygons-fill", (e) => {
              if (e.features.length > 0) {
                const feature = e.features[0];
                const siteName =
                  feature.properties.name ||
                  feature.properties.siteName ||
                  "Unknown";
                setSelectedDronePolygon({ siteName });
                setSelectedHexagon(null);
                setSidebarType("drone");
                setShowSidebar(true);
              }
            });

            // Update paint property for drone hover effect
            map.current.setPaintProperty(
              "drone-polygons-fill",
              "fill-opacity",
              ["case", ["boolean", ["feature-state", "hover"], false], 0.5, 0.3]
            );
          } catch (error) {
            console.error("Error loading drone data:", error);
            // Don't set error state as this is optional data
          }
        } catch (error) {
          console.error("Error loading kelp data:", error);
          setMapError("Failed to load kelp hexagon data");
        }
      });

      // Check if WebGL is supported
      if (!mapboxgl.supported()) {
        console.error("WebGL is not supported in this browser");
        setMapError(
          "Your browser does not support WebGL, which is required for Mapbox GL JS"
        );
      }
    } catch (error) {
      console.error("Error creating map:", error);
      setMapError(error.message);
    }

    // Cleanup
    return () => {
      if (map.current) {
        map.current.remove();
        map.current = null;
      }
    };
  }, []);

  // D3.js plotting function for hexagon data (converted to bar chart)
  useEffect(() => {
    if (
      !selectedHexagon ||
      !showSidebar ||
      !chartRef.current ||
      sidebarType !== "hexagon"
    )
      return;

    // Clear previous chart
    d3.select(chartRef.current).selectAll("*").remove();

    // Extract time series data
    const years = [];
    const values = [];
    for (let year = 1985; year <= 2024; year++) {
      const key = `nKelp_Sum_${year}`;
      if (selectedHexagon[key] !== undefined) {
        years.push(year);
        values.push(selectedHexagon[key]);
      }
    }

    // Calculate linear regression
    const n = years.length;
    const sumX = years.reduce((a, b) => a + b, 0);
    const sumY = values.reduce((a, b) => a + b, 0);
    const sumXY = years.reduce((acc, x, i) => acc + x * values[i], 0);
    const sumX2 = years.reduce((acc, x) => acc + x * x, 0);

    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;

    // Generate regression line points
    const regressionLine = years.map((year) => ({
      x: year,
      y: slope * year + intercept,
    }));

    // Set dimensions and margins
    const margin = { top: 20, right: 30, bottom: 60, left: 60 };
    const width = 360 - margin.left - margin.right;
    const height = 300 - margin.top - margin.bottom;

    // Create SVG
    const svg = d3
      .select(chartRef.current)
      .append("svg")
      .attr("width", width + margin.left + margin.right)
      .attr("height", height + margin.top + margin.bottom)
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // Create scales
    const xScale = d3.scaleBand().domain(years).range([0, width]).padding(0.1);

    const yScale = d3
      .scaleLinear()
      .domain([0, d3.max(values)])
      .nice()
      .range([height, 0]);

    // Add X axis
    svg
      .append("g")
      .attr("transform", `translate(0,${height})`)
      .call(
        d3
          .axisBottom(xScale)
          .tickValues(xScale.domain().filter((d, i) => i % 5 === 0)) // Show every 5th year
      )
      .selectAll("text")
      .style("text-anchor", "end")
      .attr("dx", "-.8em")
      .attr("dy", ".15em")
      .attr("transform", "rotate(-45)");

    // Add Y axis
    svg.append("g").call(d3.axisLeft(yScale));

    // Add axis labels
    svg
      .append("text")
      .attr("transform", "rotate(-90)")
      .attr("y", 0 - margin.left)
      .attr("x", 0 - height / 2)
      .attr("dy", "1em")
      .style("text-anchor", "middle")
      .style("font-size", "12px")
      .text("Kelp ...");

    // svg
    //   .append("text")
    //   .attr("transform", `translate(${width / 2}, ${height + margin.bottom})`)
    //   .style("text-anchor", "middle")
    //   .style("font-size", "12px")
    //   .text("Year");

    // Add bars
    svg
      .selectAll(".bar")
      .data(values)
      .enter()
      .append("rect")
      .attr("class", "bar")
      .attr("x", (d, i) => xScale(years[i]))
      .attr("y", (d) => yScale(d))
      .attr("width", xScale.bandwidth())
      .attr("height", (d) => height - yScale(d))
      .attr("fill", "#22c55e")
      .on("mouseover", function (event, d) {
        const i = values.indexOf(d);
        const tooltip = d3
          .select("body")
          .append("div")
          .attr("class", "d3-tooltip")
          .style("position", "absolute")
          .style("background", "rgba(0, 0, 0, 0.8)")
          .style("color", "white")
          .style("padding", "8px")
          .style("border-radius", "4px")
          .style("font-size", "12px")
          .style("pointer-events", "none")
          .style("z-index", "10000")
          .style("opacity", 0);

        tooltip.transition().duration(200).style("opacity", 0.9);

        tooltip
          .html(`Year: ${years[i]}<br/>Count: ${d}`)
          .style("left", event.pageX + 10 + "px")
          .style("top", event.pageY - 28 + "px");
      })
      .on("mouseout", function () {
        d3.selectAll(".d3-tooltip").remove();
      });

    // Add the regression line
    const lineGenerator = d3
      .line()
      .x((d) => xScale(d.x) + xScale.bandwidth() / 2)
      .y((d) => yScale(d.y));

    svg
      .append("path")
      .datum(regressionLine)
      .attr("fill", "none")
      .attr("stroke", "#ef4444")
      .attr("stroke-width", 2)
      .attr("stroke-dasharray", "5,5")
      .attr("d", lineGenerator)
      .attr("opacity", 0.7);

    // Add legend
    const legend = svg
      .append("g")
      .attr("transform", `translate(${width - 120}, 10)`);

    // Bar legend
    // legend
    //   .append("rect")
    //   .attr("x", 0)
    //   .attr("width", 15)
    //   .attr("height", 15)
    //   .attr("fill", "#22c55e");

    // legend
    //   .append("text")
    //   .attr("x", 20)
    //   .attr("y", 12)
    //   .style("font-size", "12px")
    //   .text("Kelp Count");

    // Regression line legend
    // legend
    //   .append("line")
    //   .attr("x1", 0)
    //   .attr("x2", 15)
    //   .attr("y1", 27)
    //   .attr("y2", 27)
    //   .attr("stroke", "#ef4444")
    //   .attr("stroke-width", 2)
    //   .attr("stroke-dasharray", "5,5")
    //   .attr("opacity", 0.7);

    // legend
    //   .append("text")
    //   .attr("x", 20)
    //   .attr("y", 30)
    //   .style("font-size", "12px")
    //   .text("Trend");

    // Add trend information text
    const trendText =
      slope > 0 ? "Increasing" : slope < 0 ? "Decreasing" : "Stable";
    const trendColor =
      slope > 0 ? "#22c55e" : slope < 0 ? "#ef4444" : "#6b7280";
    const changePerYear = Math.abs(slope).toFixed(1);

    svg
      .append("text")
      .attr("x", width / 2)
      .attr("y", height + margin.bottom - 5)
      .attr("text-anchor", "middle")
      .style("font-size", "11px")
      .style("fill", trendColor)
      .style("font-weight", "500")
      .text(`Trend: ${trendText} `);
  }, [selectedHexagon, showSidebar, sidebarType]);

  // D3.js stacked bar chart for drone data
  useEffect(() => {
    if (
      !selectedDronePolygon ||
      !showSidebar ||
      !chartRef.current ||
      sidebarType !== "drone" ||
      !droneKelpData
    )
      return;

    // Clear previous chart
    d3.select(chartRef.current).selectAll("*").remove();

    // Filter data for selected site
    const siteData = droneKelpData.filter(
      (d) => d.siteName === selectedDronePolygon.siteName
    );

    if (siteData.length === 0) {
      d3.select(chartRef.current)
        .append("div")
        .style("text-align", "center")
        .style("padding", "20px")
        .style("color", "#6b7280")
        .text("No data available for this site");
      return;
    }

    // Get unique years and species
    const years = [...new Set(siteData.map((d) => d.year))].sort();
    const species = [...new Set(siteData.map((d) => d.species))].sort();

    // Restructure data for stacking
    const dataByYear = years.map((year) => {
      const yearData = { year };
      let total = 0;
      species.forEach((sp) => {
        const record = siteData.find(
          (d) => d.year === year && d.species === sp
        );
        yearData[sp] = record ? record.avg_area : 0;
        total += yearData[sp];
      });
      yearData.total = total;
      return yearData;
    });

    // Set dimensions and margins
    const margin = { top: 20, right: 120, bottom: 60, left: 60 };
    const width = 360 - margin.left - margin.right;
    const height = 300 - margin.top - margin.bottom;

    // Create SVG
    const svg = d3
      .select(chartRef.current)
      .append("svg")
      .attr("width", width + margin.left + margin.right)
      .attr("height", height + margin.top + margin.bottom)
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // Create scales
    const xScale = d3.scaleBand().domain(years).range([0, width]).padding(0.1);

    const yScale = d3
      .scaleLinear()
      .domain([0, d3.max(dataByYear, (d) => d.total)])
      .nice()
      .range([height, 0]);

    // Color scale for species
    const colorScale = d3
      .scaleOrdinal()
      .domain(species)
      .range(["#22c55e", "#3b82f6", "#f59e0b", "#ef4444"]);

    // Stack the data
    const stack = d3
      .stack()
      .keys(species)
      .order(d3.stackOrderNone)
      .offset(d3.stackOffsetNone);

    const stackedData = stack(dataByYear);

    // Add X axis
    svg
      .append("g")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(xScale))
      .selectAll("text")
      .style("text-anchor", "end")
      .attr("dx", "-.8em")
      .attr("dy", ".15em")
      .attr("transform", "rotate(-45)");

    // Add Y axis
    svg.append("g").call(d3.axisLeft(yScale));

    // Add axis labels
    svg
      .append("text")
      .attr("transform", "rotate(-90)")
      .attr("y", 0 - margin.left)
      .attr("x", 0 - height / 2)
      .attr("dy", "1em")
      .style("text-anchor", "middle")
      .style("font-size", "12px")
      .text("Area (m²)");

    // svg
    //   .append("text")
    //   .attr("transform", `translate(${width / 2}, ${height + margin.bottom})`)
    //   .style("text-anchor", "middle")
    //   .style("font-size", "12px")
    //   .text("Year");

    // Create groups for each species
    const groups = svg
      .selectAll(".species-group")
      .data(stackedData)
      .enter()
      .append("g")
      .attr("class", "species-group")
      .attr("fill", (d) => colorScale(d.key));

    // Add bars
    groups
      .selectAll("rect")
      .data((d) => d)
      .enter()
      .append("rect")
      .attr("x", (d) => xScale(d.data.year))
      .attr("y", (d) => yScale(d[1]))
      .attr("height", (d) => yScale(d[0]) - yScale(d[1]))
      .attr("width", xScale.bandwidth())
      .on("mouseover", function (event, d) {
        const speciesName = d3.select(this.parentNode).datum().key;
        const value = d.data[speciesName];
        const tooltip = d3
          .select("body")
          .append("div")
          .attr("class", "d3-tooltip")
          .style("position", "absolute")
          .style("background", "rgba(0, 0, 0, 0.8)")
          .style("color", "white")
          .style("padding", "8px")
          .style("border-radius", "4px")
          .style("font-size", "12px")
          .style("pointer-events", "none")
          .style("z-index", "10000")
          .style("opacity", 0);

        tooltip.transition().duration(200).style("opacity", 0.9);

        tooltip
          .html(
            `Year: ${
              d.data.year
            }<br/>Species: ${speciesName}<br/>Area: ${value.toFixed(1)} m²`
          )
          .style("left", event.pageX + 10 + "px")
          .style("top", event.pageY - 28 + "px");
      })
      .on("mouseout", function () {
        d3.selectAll(".d3-tooltip").remove();
      });

    // Calculate and add regression line for total values
    const totals = dataByYear.map((d) => d.total);
    const n = years.length;
    const sumX = years.reduce((a, b) => a + b, 0);
    const sumY = totals.reduce((a, b) => a + b, 0);
    const sumXY = years.reduce((acc, x, i) => acc + x * totals[i], 0);
    const sumX2 = years.reduce((acc, x) => acc + x * x, 0);

    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;

    // Generate regression line points
    const regressionLine = years.map((year) => ({
      x: year,
      y: slope * year + intercept,
    }));

    // Add regression line
    const lineGenerator = d3
      .line()
      .x((d) => xScale(d.x) + xScale.bandwidth() / 2)
      .y((d) => yScale(d.y));

    svg
      .append("path")
      .datum(regressionLine)
      .attr("fill", "none")
      .attr("stroke", "#ef4444")
      .attr("stroke-width", 2)
      .attr("stroke-dasharray", "5,5")
      .attr("d", lineGenerator)
      .attr("opacity", 0.7);

    // Add legend
    const legend = svg
      .append("g")
      .attr("transform", `translate(${width + 10}, 10)`);

    // Species legend
    species.forEach((sp, i) => {
      const legendRow = legend
        .append("g")
        .attr("transform", `translate(0, ${i * 20})`);

      legendRow
        .append("rect")
        .attr("width", 15)
        .attr("height", 15)
        .attr("fill", colorScale(sp));

      legendRow
        .append("text")
        .attr("x", 20)
        .attr("y", 12)
        .style("font-size", "12px")
        .text(sp);
    });

    // Trend line legend
    const trendLegend = legend
      .append("g")
      .attr("transform", `translate(0, ${(species.length + 0.5) * 20})`);

    trendLegend
      .append("line")
      .attr("x1", 0)
      .attr("x2", 15)
      .attr("y1", 7)
      .attr("y2", 7)
      .attr("stroke", "#ef4444")
      .attr("stroke-width", 2)
      .attr("stroke-dasharray", "5,5")
      .attr("opacity", 0.7);

    trendLegend
      .append("text")
      .attr("x", 20)
      .attr("y", 12)
      .style("font-size", "12px")
      .text("Trend");

    // Add trend information text
    const trendText =
      slope > 0 ? "Increasing" : slope < 0 ? "Decreasing" : "Stable";
    const trendColor =
      slope > 0 ? "#22c55e" : slope < 0 ? "#ef4444" : "#6b7280";
    const changePerYear = Math.abs(slope).toFixed(1);

    svg
      .append("text")
      .attr("x", width / 2)
      .attr("y", height + margin.bottom - 5)
      .attr("text-anchor", "middle")
      .style("font-size", "11px")
      .style("fill", trendColor)
      .style("font-weight", "500")
      .text(
        `Trend: ${trendText} (${slope > 0 ? "+" : "-"}${changePerYear} m²/year)`
      );
  }, [selectedDronePolygon, showSidebar, sidebarType, droneKelpData]);

  return (
    <div style={{ width: "100vw", height: "100vh", position: "relative" }}>
      {/* Sidebar for time series plot */}
      {showSidebar && (
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: "400px",
            height: "100%",
            backgroundColor: "white",
            boxShadow: "2px 0 10px rgba(0,0,0,0.1)",
            zIndex: 1001,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: "20px",
              background: "linear-gradient(135deg, #667eea 0%, #22c55e 100%)",
              color: "white",
              position: "relative",
            }}
          >
            <button
              onClick={() => setShowSidebar(false)}
              style={{
                position: "absolute",
                top: "20px",
                right: "20px",
                background: "rgba(255,255,255,0.2)",
                border: "none",
                color: "white",
                width: "30px",
                height: "30px",
                borderRadius: "50%",
                cursor: "pointer",
                fontSize: "18px",
              }}
            >
              ×
            </button>
            <h2 style={{ margin: 0, fontSize: "1.5rem" }}>
              {sidebarType === "hexagon"
                ? "Kelp Time Series"
                : "Drone Survey Data"}
            </h2>
            <div style={{ fontSize: "0.9rem", marginTop: "5px", opacity: 0.9 }}>
              {sidebarType === "hexagon"
                ? `Grid ID: ${selectedHexagon?.GRID_ID || "Unknown"}`
                : `Site: ${selectedDronePolygon?.siteName || "Unknown"}`}
            </div>
          </div>

          {/* Chart */}
          <div style={{ padding: "20px", flex: 1, overflow: "auto" }}>
            <h3
              style={{
                marginBottom: "15px",
                color: "#333",
                fontSize: "1.1rem",
              }}
            >
              Annual Kelp Area
            </h3>
            <div ref={chartRef}></div>

            {/* Statistics */}
            {(selectedHexagon || selectedDronePolygon) &&
              sidebarType === "hexagon" &&
              selectedHexagon && (
                <div
                  style={{
                    marginTop: "30px",
                    padding: "15px",
                    backgroundColor: "#f8f9fa",
                    borderRadius: "8px",
                  }}
                >
                  <h4
                    style={{
                      margin: "0 0 15px 0",
                      color: "#333",
                      fontSize: "1rem",
                    }}
                  >
                    Statistics
                  </h4>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: "10px",
                    }}
                  >
                    <div>
                      <div style={{ color: "#6c757d", fontSize: "0.85rem" }}>
                        2024 Value
                      </div>
                      <div
                        style={{
                          fontWeight: "600",
                          fontSize: "1.1rem",
                          color: "#22c55e",
                        }}
                      >
                        {selectedHexagon.nKelp_Sum_2024}
                      </div>
                    </div>
                    <div>
                      <div style={{ color: "#6c757d", fontSize: "0.85rem" }}>
                        Average (All Years)
                      </div>
                      <div
                        style={{
                          fontWeight: "600",
                          fontSize: "1.1rem",
                          color: "#495057",
                        }}
                      >
                        {(() => {
                          const values = [];
                          for (let year = 1985; year <= 2024; year++) {
                            const key = `nKelp_Sum_${year}`;
                            if (selectedHexagon[key] !== undefined) {
                              values.push(selectedHexagon[key]);
                            }
                          }
                          return Math.round(
                            values.reduce((a, b) => a + b, 0) / values.length
                          );
                        })()}
                      </div>
                    </div>
                    <div>
                      <div style={{ color: "#6c757d", fontSize: "0.85rem" }}>
                        Maximum
                      </div>
                      <div
                        style={{
                          fontWeight: "600",
                          fontSize: "1.1rem",
                          color: "#495057",
                        }}
                      >
                        {Math.max(
                          ...Object.keys(selectedHexagon)
                            .filter((k) => k.startsWith("nKelp_Sum_"))
                            .map((k) => selectedHexagon[k])
                        )}
                      </div>
                    </div>
                    <div>
                      <div style={{ color: "#6c757d", fontSize: "0.85rem" }}>
                        Minimum
                      </div>
                      <div
                        style={{
                          fontWeight: "600",
                          fontSize: "1.1rem",
                          color: "#495057",
                        }}
                      >
                        {Math.min(
                          ...Object.keys(selectedHexagon)
                            .filter((k) => k.startsWith("nKelp_Sum_"))
                            .map((k) => selectedHexagon[k])
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

            {/* Drone Statistics */}
            {selectedDronePolygon &&
              sidebarType === "drone" &&
              droneKelpData && (
                <div
                  style={{
                    marginTop: "30px",
                    padding: "15px",
                    backgroundColor: "#f8f9fa",
                    borderRadius: "8px",
                  }}
                >
                  <h4
                    style={{
                      margin: "0 0 15px 0",
                      color: "#333",
                      fontSize: "1rem",
                    }}
                  >
                    Statistics
                  </h4>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: "10px",
                    }}
                  >
                    {(() => {
                      const siteData = droneKelpData.filter(
                        (d) => d.siteName === selectedDronePolygon.siteName
                      );
                      if (siteData.length === 0) return null;

                      const years = [
                        ...new Set(siteData.map((d) => d.year)),
                      ].sort();
                      const totalsByYear = years.map((year) => {
                        return siteData
                          .filter((d) => d.year === year)
                          .reduce((sum, d) => sum + d.avg_area, 0);
                      });

                      const latestYear = years[years.length - 1];
                      const latestTotal = totalsByYear[totalsByYear.length - 1];
                      const avgTotal =
                        totalsByYear.reduce((a, b) => a + b, 0) /
                        totalsByYear.length;
                      const maxTotal = Math.max(...totalsByYear);
                      const minTotal = Math.min(...totalsByYear);

                      // Calculate trend
                      const n = years.length;
                      const sumX = years.reduce((a, b) => a + b, 0);
                      const sumY = totalsByYear.reduce((a, b) => a + b, 0);
                      const sumXY = years.reduce(
                        (acc, x, i) => acc + x * totalsByYear[i],
                        0
                      );
                      const sumX2 = years.reduce((acc, x) => acc + x * x, 0);
                      const slope =
                        (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
                      const trendColor =
                        slope > 0
                          ? "#22c55e"
                          : slope < 0
                          ? "#ef4444"
                          : "#6b7280";

                      return (
                        <>
                          <div>
                            <div
                              style={{ color: "#6c757d", fontSize: "0.85rem" }}
                            >
                              {latestYear} Total
                            </div>
                            <div
                              style={{
                                fontWeight: "600",
                                fontSize: "1.1rem",
                                color: "#22c55e",
                              }}
                            >
                              {latestTotal.toFixed(0)} m²
                            </div>
                          </div>
                          <div>
                            <div
                              style={{ color: "#6c757d", fontSize: "0.85rem" }}
                            >
                              Average (All Years)
                            </div>
                            <div
                              style={{
                                fontWeight: "600",
                                fontSize: "1.1rem",
                                color: "#495057",
                              }}
                            >
                              {avgTotal.toFixed(0)} m²
                            </div>
                          </div>
                          <div>
                            <div
                              style={{ color: "#6c757d", fontSize: "0.85rem" }}
                            >
                              Maximum
                            </div>
                            <div
                              style={{
                                fontWeight: "600",
                                fontSize: "1.1rem",
                                color: "#495057",
                              }}
                            >
                              {maxTotal.toFixed(0)} m²
                            </div>
                          </div>
                          <div>
                            <div
                              style={{ color: "#6c757d", fontSize: "0.85rem" }}
                            >
                              Minimum
                            </div>
                            <div
                              style={{
                                fontWeight: "600",
                                fontSize: "1.1rem",
                                color: "#495057",
                              }}
                            >
                              {minTotal.toFixed(0)} m²
                            </div>
                          </div>
                          <div>
                            <div
                              style={{ color: "#6c757d", fontSize: "0.85rem" }}
                            >
                              Trend (per year)
                            </div>
                            <div
                              style={{ fontWeight: "600", fontSize: "1.1rem" }}
                            >
                              <span style={{ color: trendColor }}>
                                {slope > 0 ? "+" : ""}
                                {slope.toFixed(0)} m²
                              </span>
                            </div>
                          </div>
                          <div>
                            <div
                              style={{ color: "#6c757d", fontSize: "0.85rem" }}
                            >
                              Years of Data
                            </div>
                            <div
                              style={{
                                fontWeight: "600",
                                fontSize: "1.1rem",
                                color: "#495057",
                              }}
                            >
                              {years.length}
                            </div>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                </div>
              )}
          </div>
        </div>
      )}

      {/* Status overlay */}

      {/* Legend */}
      {mapLoaded && (
        <div
          style={{
            position: "absolute",
            top: 30,
            right: 10,
            zIndex: 1000,
            background: "rgba(255, 255, 255, 0.95)",
            padding: "15px",
            borderRadius: "5px",
            boxShadow: "0 2px 4px rgba(0,0,0,0.2)",
          }}
        >
          <h4 style={{ margin: "0 0 10px 0", color: "#333", fontSize: "16px" }}>
            Kelp Abundance (2024)
          </h4>

          {/* Color scale info */}
          {/* <div
            style={{ marginBottom: "12px", fontSize: "11px", color: "#666" }}
          >
            <div>0 = White (no kelp)</div>
            <div>1-50 = Light blue-greens</div>
            <div>50-150 = Medium blue-greens</div>
            <div>150-250 = Dark greens</div>
            <div>&gt; 250 = Darkest greens</div>
          </div> */}

          {/* Gradient bar with hexagon */}
          <div style={{ marginBottom: "8px", display: "flex", alignItems: "center", gap: "10px" }}>
            <div>
            <div
              style={{
                width: "200px",
                height: "20px",
                background: `linear-gradient(to right, #ffffff, ${interpolateBuGn(
                  0.1
                )} 10%, ${interpolateBuGn(0.2)} 20%, ${interpolateBuGn(
                  0.3
                )} 30%, ${interpolateBuGn(0.4)} 40%, ${interpolateBuGn(
                  0.5
                )} 50%, ${interpolateBuGn(0.6)} 60%, ${interpolateBuGn(
                  0.7
                )} 70%, ${interpolateBuGn(0.8)} 80%, ${interpolateBuGn(
                  0.9
                )} 90%, ${interpolateBuGn(1.0)})`,
                border: "1px solid #ccc",
                borderRadius: "2px",
              }}
            />
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginTop: "4px",
                fontSize: "12px",
                color: "#666",
              }}
            >
              <span>{kelpStats.min}</span>
              <span>{kelpStats.max}</span>
            </div>
            </div>
            {/* Hexagon shape */}
            <svg width="30" height="30" viewBox="0 0 30 30">
              <polygon
                points="15,3 25,8 25,18 15,23 5,18 5,8"
                fill={interpolateBuGn(0.6)}
                stroke="#000"
                strokeWidth="0.5"
                opacity="0.7"
              />
            </svg>
          </div>

          {/* Drone polygon indicator */}
          <div
            style={{
              marginTop: "15px",
              paddingTop: "15px",
              borderTop: "1px solid #ddd",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
              }}
            >
              {/* Irregular polygon shape mimicking drone survey area */}
              <svg width="24" height="24" viewBox="0 0 24 24">
                <polygon
                  points="4,8 8,4 16,5 20,10 18,18 10,20 3,15"
                  fill="#ff6b35"
                  stroke="#ff6b35"
                  strokeWidth="1.5"
                  opacity="0.3"
                />
                <polygon
                  points="4,8 8,4 16,5 20,10 18,18 10,20 3,15"
                  fill="none"
                  stroke="#ff6b35"
                  strokeWidth="1.5"
                  opacity="1"
                />
              </svg>
              <span style={{ fontSize: "14px", color: "#333" }}>
                Drone Survey Areas
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Map container */}
      <div
        ref={mapContainer}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
        }}
      />
    </div>
  );
}

export default App;
