"use client";

import { useEffect } from "react";
import L from "leaflet";
import { MapContainer, Marker, Polyline, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";

type Point = { lat: number; lon: number };

function FollowAircraft({ point }: { point: Point }) {
  const map = useMap();
  useEffect(() => {
    map.setView([point.lat, point.lon], Math.max(map.getZoom(), 8), { animate: true });
  }, [map, point]);
  return null;
}

const aircraftIcon = L.divIcon({
  className: "aircraft-map-marker",
  html: '<div aria-label="Aircraft position">✈</div>',
  iconSize: [36, 36],
  iconAnchor: [18, 18]
});

export default function FlightMap({ point, track }: { point: Point; track: Point[] }) {
  return (
    <MapContainer center={[point.lat, point.lon]} zoom={8} scrollWheelZoom={false} zoomControl={true} className="flight-map">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {track.length > 1 && <Polyline positions={track.map(item => [item.lat, item.lon])} pathOptions={{ color: "#20aa8b", weight: 4, opacity: 0.8 }} />}
      <Marker position={[point.lat, point.lon]} icon={aircraftIcon} />
      <FollowAircraft point={point} />
    </MapContainer>
  );
}
