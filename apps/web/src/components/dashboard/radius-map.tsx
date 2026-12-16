"use client";

import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
import { Circle, CircleMarker, MapContainer, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import { latLng } from "leaflet";

export interface MapBranch {
  id: string;
  name: string;
  lat: number;
  lng: number;
  radius: number;
}

/** يقرّب على دايرة الفرع المختار كل ما الفرع أو النطاق يتغيّر */
function FitSelected({ branch }: { branch?: MapBranch }) {
  const map = useMap();
  const key = branch ? `${branch.id}:${branch.radius}` : "";
  useEffect(() => {
    if (!branch) return;
    map.flyToBounds(latLng(branch.lat, branch.lng).toBounds(branch.radius * 2.6), { duration: 0.6, maxZoom: 17 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return null;
}

/** الضغط على الخريطة بيحدد مكان (فرع جديد في لوحة الأدمن) */
function PickOnClick({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onPick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6))) });
  return null;
}

export default function RadiusMap({
  branches,
  selectedId,
  color,
  onSelect,
  onPick,
}: {
  branches: MapBranch[];
  selectedId: string;
  color: string;
  onSelect: (id: string) => void;
  onPick?: (lat: number, lng: number) => void;
}) {
  const selected = branches.find((b) => b.id === selectedId);
  const center = selected ?? branches[0];
  return (
    <MapContainer
      center={[center?.lat ?? 30.0444, center?.lng ?? 31.2357]}
      zoom={15}
      scrollWheelZoom
      className="size-full"
      attributionControl
    >
      {onPick && <PickOnClick onPick={onPick} />}
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      />
      {branches.map((b) => {
        const on = b.id === selectedId;
        return (
          <Circle
            key={`${b.id}-${on}`}
            center={[b.lat, b.lng]}
            radius={b.radius}
            pathOptions={{ color, weight: on ? 3 : 1.5, fillColor: color, fillOpacity: on ? 0.22 : 0.08, dashArray: on ? undefined : "6 6" }}
            eventHandlers={{ click: () => onSelect(b.id) }}
          >
            <Tooltip direction="top" permanent={on} className="!font-[inherit]">
              {b.name} · {b.radius} m
            </Tooltip>
          </Circle>
        );
      })}
      {branches.map((b) => (
        <CircleMarker
          key={`dot-${b.id}`}
          center={[b.lat, b.lng]}
          radius={6}
          pathOptions={{ color: "#fff", weight: 2, fillColor: color, fillOpacity: 1 }}
          eventHandlers={{ click: () => onSelect(b.id) }}
        />
      ))}
      <FitSelected branch={selected} />
    </MapContainer>
  );
}
