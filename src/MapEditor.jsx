import React, { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMapEvents } from "react-leaflet";
import L from "leaflet";
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png'
});

function ClickCollector({ onMapClick }) {
  useMapEvents({
    click(e) { onMapClick(e.latlng); }
  });
  return null;
}

export default function MapEditor({ nodes, edges, onMapClick, onSelectNode, selectedNodes, pathEdges, mode }) {
  const color = mode === "military" ? "#ff4d4f" : mode === "safety" ? "#0ea5a2" : "#3b82f6";

  return (
    <div style={{ height: 480, borderRadius: 8, overflow: "hidden", border: "1px solid #123" }}>
      <MapContainer center={[12.97,77.59]} zoom={7} style={{ height: "100%", width: "100%" }}>
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <ClickCollector onMapClick={onMapClick} />
        {edges.map((e, idx) => {
          const a = nodes.find(n => n.id === e.from);
          const b = nodes.find(n => n.id === e.to);
          if (!a || !b) return null;
          return <Polyline key={idx} positions={[[a.lat,a.lng],[b.lat,b.lng]]} color={color} weight={3} dashArray={pathEdges && pathEdges.has(`${e.from}-${e.to}`) ? null : "6 6"} />;
        })}
        {nodes.map(n => (
          <Marker
            key={n.id}
            position={[n.lat, n.lng]}
            eventHandlers={{
              click: () => onSelectNode(n.id)
            }}
          >
            <Popup><b>{n.id}</b><br/>Click to select</Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
