
import { useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup,
  useMap,
} from "react-leaflet";

import "leaflet/dist/leaflet.css";

function MapUpdater({ center }) {
  const map = useMap();

  useEffect(() => {
    if (center) {
      map.setView(center, 14);
    }
  }, [center, map]);

  return null;
}

function HospitalAmbulanceMap({
  patientLocation,
  driverLocation,
  hospitalLocation,
}) {
  const locations = [
    patientLocation,
    driverLocation,
    hospitalLocation,
  ].filter(
    (location) =>
      location &&
      Number.isFinite(Number(location.latitude)) &&
      Number.isFinite(Number(location.longitude))
  );

  if (locations.length === 0) {
    return (
      <div className="alert alert-warning">
        Location data is not available yet.
      </div>
    );
  }

  const center = [
    Number(
      driverLocation?.latitude ??
      locations[0].latitude
    ),
    Number(
      driverLocation?.longitude ??
      locations[0].longitude
    ),
  ];

  return (
    <MapContainer
      center={center}
      zoom={14}
      scrollWheelZoom={true}
      style={{
        height: "400px",
        width: "100%",
        borderRadius: "12px",
      }}
    >
      <MapUpdater center={center} />

      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {patientLocation && (
        <CircleMarker
          center={[
            Number(patientLocation.latitude),
            Number(patientLocation.longitude),
          ]}
          radius={9}
          pathOptions={{ color: "red", fillColor: "red", fillOpacity: 1 }}
        >
          <Popup>Patient Pickup Location</Popup>
        </CircleMarker>
      )}

      {driverLocation && (
        <CircleMarker
          center={[
            Number(driverLocation.latitude),
            Number(driverLocation.longitude),
          ]}
          radius={9}
          pathOptions={{ color: "blue", fillColor: "blue", fillOpacity: 1 }}
        >
          <Popup>Live Ambulance Location</Popup>
        </CircleMarker>
      )}

      {hospitalLocation && (
        <CircleMarker
          center={[
            Number(hospitalLocation.latitude),
            Number(hospitalLocation.longitude),
          ]}
          radius={9}
          pathOptions={{
            color: "green",
            fillColor: "green",
            fillOpacity: 1,
          }}
        >
          <Popup>Hospital Location</Popup>
        </CircleMarker>
      )}
    </MapContainer>
  );
}

export default HospitalAmbulanceMap;
