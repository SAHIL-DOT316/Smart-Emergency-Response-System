
import { useEffect, useState } from "react";
import { getLiveEmergencyRequests } from "../../services/adminService";
import { io } from "socket.io-client";
import { useAuth } from "../../context/AuthContext";
import LiveMap from "../../components/admin/LiveMap";
function LiveMonitoring() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
 const { token } = useAuth();

const [driverLocations, setDriverLocations] = useState({});
  const fetchLiveEmergencies = async () => {
    try {
      const data = await getLiveEmergencyRequests();

      if (data.success) {
        setRequests(data.requests);
      }
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to load emergencies"
      );
    } finally {
      setLoading(false);
    }
  };
  // =========================================
// ADMIN LIVE SOCKET CONNECTION
// =========================================

useEffect(() => {
  if (!token) return;

  const socket = io("http://localhost:5000", {
    withCredentials: true,
    transports: ["websocket", "polling"],
  });

  socket.on("connect", () => {
    console.log("ADMIN SOCKET CONNECTED:", socket.id);

    // Send admin JWT token
    socket.emit("admin-online", token);
  });

  // Receive live driver GPS locations
  socket.on("admin-driver-location", (data) => {
    console.log("LIVE DRIVER LOCATION:", data);

    setDriverLocations((prev) => ({
  ...prev,
  [data.driverId.toString()]: data,
}));
  });
  // Receive live emergency status updates
socket.on("admin-emergency-updated", (data) => {
  const updatedEmergency = data.emergency;

  setRequests((prev) => {
    // Remove completed or cancelled emergencies
    if (
      ["Completed", "Cancelled"].includes(updatedEmergency.status)
    ) {
      return prev.filter(
        (request) => request._id !== updatedEmergency._id
      );
    }

    // Update existing emergency
    const exists = prev.some(
      (request) => request._id === updatedEmergency._id
    );

    if (exists) {
      return prev.map((request) =>
        request._id === updatedEmergency._id
          ? updatedEmergency
          : request
      );
    }

    // Add newly received emergency
    return [updatedEmergency, ...prev];
  });
});

  socket.on("connect_error", (error) => {
    console.error("ADMIN SOCKET ERROR:", error.message);
  });

  return () => {
    socket.off("connect");
    socket.off("admin-driver-location");
     socket.off("admin-emergency-updated");
    socket.off("connect_error");

    socket.disconnect();
  };
}, [token]);

  useEffect(() => {
    fetchLiveEmergencies();
  }, []);

  const pendingCount = requests.filter(
    (request) => request.status === "Pending"
  ).length;

  const activeCount = requests.filter(
    (request) =>
      !["Pending", "Completed", "Cancelled"].includes(request.status)
  ).length;

  return (
    <div className="container-fluid">
      <h3 className="mb-4">Live Emergency Monitoring</h3>
     <LiveMap
  driverLocations={driverLocations}
  requests={requests}
/>
      {loading ? (
        <p>Loading emergencies...</p>
      ) : error ? (
        <p className="text-danger">{error}</p>
      ) : (
        <>
          <div className="row g-3 mb-4">
            <div className="col-md-4">
              <div className="card p-3 shadow-sm">
                <h6>Total Active Emergencies</h6>
                <h3>{requests.length}</h3>
              </div>
            </div>

            <div className="col-md-4">
              <div className="card p-3 shadow-sm">
                <h6>Pending</h6>
                <h3>{pendingCount}</h3>
              </div>
            </div>

            <div className="col-md-4">
              <div className="card p-3 shadow-sm">
                <h6>In Progress</h6>
                <h3>{activeCount}</h3>
              </div>
            </div>
          </div>

          <div className="card shadow-sm p-3">
            <h5 className="mb-3">Active Emergency Requests</h5>

            {requests.length === 0 ? (
              <p className="text-muted">No active emergencies right now.</p>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle">
                  <thead>
                    <tr>
                      <th>Patient</th>
                      <th>Emergency</th>
                      <th>Driver</th>
                      <th>Ambulance</th>
                      <th>Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {requests.map((request) => (
                      <tr key={request._id}>
                        <td>
                          {request.patient?.fullName || "N/A"}
                          <br />
                          <small>{request.patient?.phone || ""}</small>
                        </td>

                        <td>{request.emergencyType}</td>

                        <td>
                          {request.driver?.fullName || "Not assigned"}
                        </td>

                        <td>
                          {request.driver?.ambulanceNumber || "N/A"}
                        </td>

                        <td>
                          <span className="badge bg-primary">
                            {request.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default LiveMonitoring;
