import React from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline } from "react-leaflet";
import L from "leaflet";
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png'
});

export default function MapView({ nodes, edges, mode }) {
  const color = mode === "military" ? "#ff4d4f" : mode === "safety" ? "#0ea5a2" : "#3b82f6";
  const bounds = nodes.length ? nodes.map(n => [n.lat, n.lng]) : [[12.97,77.59]];

  return (
    <div className="map-box card">
      <MapContainer center={bounds[0]} zoom={7} style={{height:"100%", width:"100%"}}>
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        {edges.map((e, idx) => {
          const a = nodes.find(n => n.id === e.from);
          const b = nodes.find(n => n.id === e.to);
          if (!a || !b) return null;
          return (<Polyline key={idx} positions={[[a.lat,a.lng],[b.lat,b.lng]]} color={color}/>);
        })}
        {nodes.map(n => <Marker key={n.id} position={[n.lat,n.lng]}><Popup>{n.id}</Popup></Marker>)}
      </MapContainer>
    </div>
  );
}
