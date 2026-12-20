
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
import { useMap } from "react-leaflet";
// Ambulance marker icon
const ambulanceIcon = new L.Icon({
  iconUrl: "https://cdn-icons-png.flaticon.com/512/2967/2967350.png",
  iconSize: [38, 38],
  iconAnchor: [19, 19],
});
function MapAutoCenter({ locations }) {
  const map = useMap();

  useEffect(() => {
    if (locations.length > 0) {
      const latest = locations[locations.length - 1];

      map.setView(
        [latest.latitude, latest.longitude],
        14,
        { animate: true }
      );
    }
  }, [locations, map]);

  return null;
}
function LiveMap({ driverLocations, requests }) {
 const activeDriverIds = new Set(
  requests
    .filter(
      (request) =>
        !["Completed", "Cancelled"].includes(request.status)
    )
    .map((request) => request.driver?._id?.toString())
    .filter(Boolean)
);

const locations = Object.values(driverLocations).filter((location) =>
  activeDriverIds.has(location.driverId?.toString())
);

  // Use first available driver location as map center
  const center =
    locations.length > 0
      ? [locations[0].latitude, locations[0].longitude]
      : [20.5937, 78.9629];

  return (
    <div className="card shadow-sm p-3 mb-4">
      <h5 className="mb-3">Live Ambulance Tracking</h5>

     <MapContainer
  center={center}
  zoom={16}
  scrollWheelZoom={true}
  style={{ height: "550px", width: "100%" }}
>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
          <MapAutoCenter locations={locations} />
        {locations.map((location) => {
          const request = requests.find(
            (item) =>
              item.driver?._id?.toString() ===
              location.driverId?.toString()
          );

          return (
            <Marker
              key={location.driverId}
              position={[location.latitude, location.longitude]}
              icon={ambulanceIcon}
            >
              <Popup>
                <strong>
                  {request?.driver?.fullName || "Ambulance"}
                </strong>
                <br />
                Ambulance: {request?.driver?.ambulanceNumber || "N/A"}
                <br />
                Status: {request?.status || "Location received"}
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>

      {locations.length === 0 && (
        <p className="text-muted mt-2">
          Waiting for live ambulance locations...
        </p>
      )}
    </div>
  );
}

export default LiveMap;
