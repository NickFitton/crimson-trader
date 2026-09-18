"use client";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import { locations, type Location } from "./locations";
import {
  coordinateSource,
  getTraderWorldPosition,
  mapToWorldPosition,
  MAP_HEIGHT,
  MAP_WIDTH,
} from "./data/traderPositions";
import styles from "./trade-map.module.css";

export function locationWorldPosition(location: Location): [number, number] | null {
  return (
    (location.catalog && getTraderWorldPosition(location.catalog.sourceId)) ||
    (location.position && mapToWorldPosition(location.position))
  );
}

// Leaflet CRS.Simple expects [northing, easting], whereas source data uses [X, Y].
function latLng([x, y]: [number, number]): L.LatLngTuple {
  return [y, x];
}

const bounds = L.latLngBounds(
  latLng(mapToWorldPosition([0, MAP_HEIGHT])),
  latLng(mapToWorldPosition([MAP_WIDTH, 0])),
);

export default function TradeMap({
  selectedId,
  onSelect,
  route,
}: {
  selectedId?: string;
  onSelect: (location: Location) => void;
  route: string[];
}) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markers = useRef(new Map<string, L.Marker>());
  const routeLayer = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelect);
  const [cursor, setCursor] = useState<[number, number] | null>(null);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    if (!container.current) return;
    const map = L.map(container.current, {
      crs: L.CRS.Simple,
      minZoom: -7,
      maxZoom: -1,
      zoomSnap: 0.25,
      maxBounds: bounds.pad(0.15),
      maxBoundsViscosity: 0.8,
    });
    mapRef.current = map;
    const markerRegistry = markers.current;
    L.imageOverlay("/cdfullsizemap.webp", bounds, {
      alt: "Continent of Pywel trading map",
    }).addTo(map);
    map.attributionControl.addAttribution(
      `<a href="${coordinateSource}" target="_blank" rel="noreferrer">Coordinate source: The Hidden Gaming Lair</a>`,
    );
    map.fitBounds(bounds);
    routeLayer.current = L.layerGroup().addTo(map);

    for (const location of locations) {
      const position = locationWorldPosition(location);
      if (!position) continue;
      const label = `${location.name}${location.character ? ` · ${location.character}` : ""}`;
      const tooltip = document.createElement("span");
      tooltip.textContent = `${label} · X ${position[0].toFixed(2)}, Y ${position[1].toFixed(2)}`;
      const marker = L.marker(latLng(position), {
        icon: L.divIcon({
          className: styles.marker,
          html: "<span aria-hidden='true'>◆</span>",
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        }),
        title: `Select ${label}`,
        alt: label,
        keyboard: true,
        riseOnHover: true,
      })
        .addTo(map)
        .bindTooltip(tooltip);
      marker.getElement()?.setAttribute("aria-label", `Select ${label}`);
      marker.on("click", () => onSelectRef.current(location));
      markerRegistry.set(location.id, marker);
    }
    map.on("mousemove", (event: L.LeafletMouseEvent) =>
      setCursor([event.latlng.lng, event.latlng.lat]),
    );
    map.on("mouseout", () => setCursor(null));
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(container.current);
    return () => {
      observer.disconnect();
      markerRegistry.clear();
      map.remove();
      mapRef.current = null;
      routeLayer.current = null;
    };
  }, []);

  useEffect(() => {
    for (const [id, marker] of markers.current) {
      marker.getElement()?.classList.toggle(styles.selected, id === selectedId);
      marker.getElement()?.setAttribute("aria-pressed", String(id === selectedId));
      marker.setZIndexOffset(id === selectedId ? 1000 : 0);
    }
    const marker = selectedId ? markers.current.get(selectedId) : undefined;
    if (marker) mapRef.current?.panTo(marker.getLatLng());
  }, [selectedId]);

  useEffect(() => {
    const layer = routeLayer.current;
    if (!layer) return;
    layer.clearLayers();
    const points = route
      .map((id) => locations.find((location) => location.id === id))
      .map((location) => location && locationWorldPosition(location))
      .filter((point): point is [number, number] => Boolean(point))
      .map(latLng);
    if (points.length < 2) return;
    L.polyline(points, { color: "#9a3412", weight: 5, opacity: 0.85, interactive: false }).addTo(
      layer,
    );
    points.forEach((point, index) => {
      const stop = L.circleMarker(point, { radius: 5, color: "#9a3412", fillOpacity: 1 }).addTo(
        layer,
      );
      stop.bindTooltip(
        `Step ${index + 1}${index === 0 ? " · Start" : index === points.length - 1 ? " · End" : ""}`,
      );
      if (index === 0 || index === points.length - 1) stop.openTooltip();
    });
  }, [route]);

  return (
    <div className={styles.wrapper}>
      <div ref={container} className={styles.map} aria-label="Interactive trading map" />
      <button className={styles.reset} onClick={() => mapRef.current?.fitBounds(bounds)}>
        Reset map
      </button>
      <output className={styles.coordinates}>
        {cursor
          ? `World X ${cursor[0].toFixed(2)} · Y ${cursor[1].toFixed(2)}`
          : "Drag to pan · Scroll or pinch to zoom"}
      </output>
    </div>
  );
}
