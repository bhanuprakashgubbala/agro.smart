import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Layers, RotateCcw } from 'lucide-react';

export default function FarmMap({
  lat = 16.5449,
  lng = 81.5212,
  boundary = [],
  farms = [],
  drawMode = false,
  onPickLocation,
  onBoundaryChange,
  height = '320px',
  ndviOverlay = false,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);
  const tileRef = useRef(null);
  const [layerType, setLayerType] = useState(ndviOverlay ? 'satellite' : 'street');
  const [points, setPoints] = useState(Array.isArray(boundary) ? boundary : []);

  useEffect(() => {
    setPoints(Array.isArray(boundary) ? boundary : []);
  }, [JSON.stringify(boundary)]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current).setView([lat, lng], 15);
    mapRef.current = map;
    layerGroupRef.current = L.layerGroup().addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Tile switcher (Street vs Satellite)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) map.removeLayer(tileRef.current);

    const url =
      layerType === 'satellite'
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    const attribution =
      layerType === 'satellite'
        ? 'Esri World Imagery'
        : 'OpenStreetMap';

    tileRef.current = L.tileLayer(url, { attribution, maxZoom: 19 }).addTo(map);
  }, [layerType]);

  // Center map when primary coordinates change
  useEffect(() => {
    const map = mapRef.current;
    if (map && lat && lng) {
      map.setView([lat, lng], map.getZoom() || 15);
    }
  }, [lat, lng]);

  // Click handler for coordinate picking or boundary drawing
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleClick = (e) => {
      const { lat: cLat, lng: cLng } = e.latlng;
      const rLat = Number(cLat.toFixed(6));
      const rLng = Number(cLng.toFixed(6));

      if (drawMode) {
        const next = [...points, [rLat, rLng]];
        setPoints(next);
        onBoundaryChange && onBoundaryChange(next);
      } else if (onPickLocation) {
        onPickLocation(rLat, rLng);
      }
    };

    map.on('click', handleClick);
    return () => map.off('click', handleClick);
  }, [drawMode, points, onPickLocation, onBoundaryChange]);

  // Render markers & polygons
  useEffect(() => {
    const grp = layerGroupRef.current;
    if (!grp) return;
    grp.clearLayers();

    if (farms.length > 0) {
      farms.forEach((f) => {
        L.circleMarker([f.lat, f.lng], {
          radius: 7,
          color: '#14532d',
          fillColor: '#22c55e',
          fillOpacity: 0.9,
          weight: 2,
        })
          .bindPopup(`<b>${f.name}</b><br/>${f.acres} acres · ${f.crop || 'Mixed'}<br/>Survey: ${f.survey_no}`)
          .addTo(grp);

        if (f.boundary_json) {
          try {
            const poly = JSON.parse(f.boundary_json);
            if (Array.isArray(poly) && poly.length >= 3) {
              L.polygon(poly, {
                color: ndviOverlay ? '#10b981' : '#16a34a',
                fillColor: ndviOverlay ? '#22c55e' : '#4ade80',
                fillOpacity: ndviOverlay ? 0.42 : 0.22,
                weight: 2,
              }).addTo(grp);
            }
          } catch {
            // ignore malformed JSON
          }
        }
      });
    } else if (lat && lng) {
      L.circleMarker([lat, lng], {
        radius: 7,
        color: '#14532d',
        fillColor: '#22c55e',
        fillOpacity: 0.95,
        weight: 2,
      }).addTo(grp);
    }

    if (points.length >= 2) {
      if (points.length >= 3) {
        L.polygon(points, {
          color: '#15803d',
          fillColor: '#22c55e',
          fillOpacity: 0.28,
          weight: 2,
          dashArray: drawMode ? '6 4' : undefined,
        }).addTo(grp);
      } else {
        L.polyline(points, { color: '#15803d', weight: 2, dashArray: '6 4' }).addTo(grp);
      }
      points.forEach((pt, idx) => {
        L.circleMarker(pt, {
          radius: 4,
          color: '#ffffff',
          fillColor: '#15803d',
          fillOpacity: 1,
          weight: 1.5,
        })
          .bindTooltip(`Vertex ${idx + 1}`)
          .addTo(grp);
      });
    }
  }, [farms, lat, lng, points, drawMode, ndviOverlay]);

  const clearPoly = () => {
    setPoints([]);
    onBoundaryChange && onBoundaryChange([]);
  };

  return (
    <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
      <div ref={containerRef} style={{ height, width: '100%' }} />
      <div className="absolute top-3 right-3 z-[400] flex items-center gap-2">
        {drawMode && points.length > 0 && (
          <button
            type="button"
            onClick={clearPoly}
            className="inline-flex items-center gap-1 rounded-lg bg-white/95 px-2.5 py-1.5 text-xs font-semibold text-rose-700 shadow border border-slate-200 hover:bg-rose-50"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Clear Boundary
          </button>
        )}
        <button
          type="button"
          onClick={() => setLayerType((t) => (t === 'street' ? 'satellite' : 'street'))}
          className="inline-flex items-center gap-1.5 rounded-lg bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow border border-slate-200 hover:bg-slate-50"
        >
          <Layers className="h-3.5 w-3.5 text-agro-600" />
          {layerType === 'street' ? 'Satellite View' : 'Street Map'}
        </button>
      </div>
      {(onPickLocation || drawMode) && (
        <div className="bg-white/95 px-3 py-1.5 text-xs text-slate-600 border-t border-slate-200 flex items-center justify-between">
          <span>
            {drawMode
              ? `Boundary Drawing Active (${points.length} vertices) — click corners on map to mark land boundary`
              : 'Click anywhere on map to set farm GPS coordinates'}
          </span>
          <span className="text-[11px] text-slate-400">Leaflet Interactive GIS (Google Maps API compatible)</span>
        </div>
      )}
    </div>
  );
}
