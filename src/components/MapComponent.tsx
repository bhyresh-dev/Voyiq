"use client";

import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
import L from "leaflet";

const createIcon = (color: string) => {
  if (typeof window === "undefined") return undefined as any;
  return new L.DivIcon({
    html: `<span style="background-color: ${color}; width: 14px; height: 14px; display: block; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 6px rgba(0,0,0,0.5);"></span>`,
    className: "custom-leaflet-icon",
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  });
};

const getActiveIcon = () => {
  if (typeof window === "undefined") return undefined as any;
  return new L.DivIcon({
    html: `<span style="background-color: #ef4444; width: 18px; height: 18px; display: block; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 12px #ef4444; position: relative;">
             <span class="ping-ring"></span>
           </span>`,
    className: "custom-leaflet-icon-active",
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
};

function MapRecenter({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom());
  }, [center, map]);
  return null;
}

interface Waypoint {
  day: number;
  time: string;
  locationName: string;
  latitude: number;
  longitude: number;
  activity: string;
}

interface MapProps {
  waypoints: Waypoint[];
  activeIndex: number;
}

export default function MapComponent({ waypoints, activeIndex }: MapProps) {
  if (typeof window === "undefined") return null;

  if (!waypoints || waypoints.length === 0) {
    return (
      <div className="h-full w-full min-h-[350px] flex items-center justify-center bg-slate-900/60 backdrop-blur-md text-slate-400 rounded-2xl border border-slate-800">
        <p className="text-sm">Enter details and generate an itinerary to load the map view.</p>
      </div>
    );
  }

  const activeWaypoint = waypoints[activeIndex] || waypoints[0];
  const centerPosition: [number, number] = [activeWaypoint.latitude, activeWaypoint.longitude];
  const positions: [number, number][] = waypoints.map((w) => [w.latitude, w.longitude]);

  return (
    <div className="h-full w-full min-h-[400px] rounded-2xl overflow-hidden border border-slate-800 shadow-2xl relative z-0">
      <MapContainer
        center={centerPosition}
        zoom={6}
        scrollWheelZoom={true}
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://carto.com/attributions">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        />
        <Polyline positions={positions} color="#3b82f6" weight={3} dashArray="5, 8" />

        {waypoints.map((wp, idx) => {
          const isActive = idx === activeIndex;
          const pos: [number, number] = [wp.latitude, wp.longitude];
          const icon = isActive ? getActiveIcon() : createIcon(wp.day === 1 ? "#10b981" : "#3b82f6");
          return (
            <Marker key={idx} position={pos} icon={icon}>
              <Popup>
                <div className="text-slate-950 font-sans p-1 max-w-[200px]">
                  <strong className="block text-sm font-semibold">{wp.locationName}</strong>
                  <span className="text-xs text-slate-500 font-medium">Day {wp.day} | {wp.time}</span>
                  <p className="text-xs mt-1 text-slate-600 leading-relaxed">{wp.activity}</p>
                </div>
              </Popup>
            </Marker>
          );
        })}
        <MapRecenter center={centerPosition} />
      </MapContainer>
    </div>
  );
}
