
import { useEffect, useState } from "react";
import { getAnalyticsReports } from "../../services/adminService";
import { io } from "socket.io-client";
import { useAuth } from "../../context/AuthContext";
import "./Analytics.css";

function Analytics() {
  const { token } = useAuth();

  const [reports, setReports] = useState({
    statusReport: [],
    dailyTrends: [],
    typeReport: [],
    driverReport: [],
    hospitalReport: [],
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const getDate = (daysAgo = 0) => {
    const date = new Date();
    date.setDate(date.getDate() - daysAgo);

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  };

  const [startDate, setStartDate] = useState(() => getDate(6));
  const [endDate, setEndDate] = useState(() => getDate());

  const fetchReports = async (showLoading = true) => {
    try {
      if (showLoading) {
        setLoading(true);
      }

      setError("");

      const response = await getAnalyticsReports(
        startDate,
        endDate
      );

      if (response.success && response.reports) {
        setReports({
          statusReport: response.reports.statusReport || [],
          dailyTrends: response.reports.dailyTrends || [],
          typeReport: response.reports.typeReport || [],
          driverReport: response.reports.driverReport || [],
          hospitalReport: response.reports.hospitalReport || [],
        });
      } else {
        setError(response.message || "Unable to load reports");
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to fetch analytics"
      );
    } finally {
      if (showLoading) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  // Real-time Analytics Updates
  useEffect(() => {
  if (!token) return;

  const socket = io("http://localhost:5000", {
    withCredentials: true,
    transports: ["websocket", "polling"],
  });

  socket.on("connect", () => {
    socket.emit("admin-online", token);
    console.log("Analytics Admin Socket Connected");
  });

  // Emergency updates
  socket.on("admin-emergency-updated", (data) => {
    if (!data.emergency) return;

    fetchReports(false);
  });

  // Hospital bed availability updates
  socket.on("admin-hospital-updated", () => {
    console.log("Hospital Availability Updated");
    fetchReports(false);
  });

  socket.on("connect_error", (error) => {
    console.error("Analytics Socket Error:", error.message);
  });

  return () => {
    socket.off("connect");
    socket.off("admin-emergency-updated");
    socket.off("admin-hospital-updated");
    socket.off("connect_error");
    socket.disconnect();
  };
}, [token]);
  const getTotal = (data) =>
    data.reduce((sum, item) => sum + Number(item.count || 0), 0);

  const totalEmergencies = getTotal(reports.statusReport);
  const totalDrivers = getTotal(reports.driverReport);

  const completedEmergencies =
    reports.statusReport.find(
      (item) => item._id?.toLowerCase() === "completed"
    )?.count || 0;

  const pendingEmergencies =
    reports.statusReport.find(
      (item) => item._id?.toLowerCase() === "pending"
    )?.count || 0;

  const getPercentage = (value, total) =>
    total ? Math.round((value / total) * 100) : 0;

  // Hospital Availability
  const hospitalStats = reports.hospitalReport[0] || {};

  const totalHospitals = hospitalStats.totalHospitals || 0;
  const totalBeds = hospitalStats.totalBeds || 0;
  const availableBeds = hospitalStats.availableBeds || 0;

  const occupiedBeds = Math.max(totalBeds - availableBeds, 0);

  const bedAvailability = getPercentage(
    availableBeds,
    totalBeds
  );

  const colors = [
    "#2563eb",
    "#16a34a",
    "#f59e0b",
    "#dc2626",
    "#9333ea",
    "#0891b2",
    "#64748b",
  ];

  const driverLabels = {
    available: "Available",
    busy: "Busy",
    offline: "Offline",
  };

  const statusColors = {
    available: "#16a34a",
    busy: "#f59e0b",
    offline: "#64748b",
  };

  const renderReport = (data, total, labelMap = {}, colorMap = {}) => {
    if (!data.length) {
      return (
        <div className="analytics-empty">
          No data available.
        </div>
      );
    }

    return data.map((item, index) => {
      const value = Number(item.count || 0);
      const key = String(item._id || "unknown").toLowerCase();

      return (
        <div className="report-item" key={key}>
          <div className="report-label">
            <span>{labelMap[key] || item._id || "Unknown"}</span>
            <strong>
              {value}
              <small>{` (${getPercentage(value, total)}%)`}</small>
            </strong>
          </div>

          <div className="report-track">
            <div
              className="report-progress"
              style={{
                width: `${getPercentage(value, total)}%`,
                background:
                  colorMap[key] || colors[index % colors.length],
              }}
            />
          </div>
        </div>
      );
    });
  };

  if (loading) {
    return (
      <div className="analytics-loading">
        <div className="spinner-border text-primary"></div>
        <p>Loading analytics...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="analytics-error">
        <i className="bi bi-exclamation-circle"></i>
        <h5>Unable to load analytics</h5>
        <p>{error}</p>
        <button className="btn btn-primary" onClick={() => fetchReports()}>
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="analytics-page">

      {/* Header */}
      <div className="analytics-header">
        <div>
          <span className="analytics-subtitle">ADMINISTRATION</span>
          <h2>Reports & Analytics</h2>
          <p>
            Monitor emergency activities and system performance.
          </p>
        </div>

        <button
          className="btn btn-outline-primary"
          onClick={() => fetchReports()}
        >
          <i className="bi bi-arrow-clockwise me-2"></i>
          Refresh
        </button>
      </div>

      {/* Date Filter */}

      <div className="analytics-filter">
        <div className="filter-field">
          <label>Start Date</label>
          <input
            type="date"
            value={startDate}
            max={endDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </div>

        <div className="filter-field">
          <label>End Date</label>
          <input
            type="date"
            value={endDate}
            min={startDate}
            max={getDate()}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>

        <button
          className="btn btn-primary filter-button"
          disabled={
            !startDate ||
            !endDate ||
            startDate > endDate ||
            endDate > getDate()
          }
          onClick={() => fetchReports()}
        >
          <i className="bi bi-funnel me-2"></i>
          Apply Filter
        </button>
      </div>

      {/* Summary Cards */}

      <div className="row g-4 mb-4">

        <div className="col-md-6 col-xl-3">
          <div className="analytics-card">
            <div className="analytics-icon blue">
              <i className="bi bi-heart-pulse"></i>
            </div>
            <div>
              <span>Total Emergencies</span>
              <h3>{totalEmergencies}</h3>
            </div>
          </div>
        </div>

        <div className="col-md-6 col-xl-3">
          <div className="analytics-card">
            <div className="analytics-icon green">
              <i className="bi bi-check-circle"></i>
            </div>
            <div>
              <span>Completed</span>
              <h3>{completedEmergencies}</h3>
            </div>
          </div>
        </div>

        <div className="col-md-6 col-xl-3">
          <div className="analytics-card">
            <div className="analytics-icon orange">
              <i className="bi bi-clock-history"></i>
            </div>
            <div>
              <span>Pending</span>
              <h3>{pendingEmergencies}</h3>
            </div>
          </div>
        </div>

        <div className="col-md-6 col-xl-3">
          <div className="analytics-card">
            <div className="analytics-icon purple">
              <i className="bi bi-truck"></i>
            </div>
            <div>
              <span>Total Drivers</span>
              <h3>{totalDrivers}</h3>
            </div>
          </div>
        </div>

      </div>

      {/* Daily Trends */}

      <div className="analytics-panel mb-4">
        <div className="panel-heading">
          <div>
            <h5>Daily Emergency Trends</h5>
            <p>Emergency requests during selected period</p>
          </div>
          <span className="panel-icon">
            <i className="bi bi-bar-chart-line"></i>
          </span>
        </div>

        {reports.dailyTrends.length === 0 ? (
          <div className="analytics-empty">
            No emergency activity found.
          </div>
        ) : (
          <div className="trend-chart">
            {reports.dailyTrends.map((item) => {
              const max = Math.max(
                ...reports.dailyTrends.map((d) => Number(d.total || 0)),
                1
              );

              return (
                <div className="trend-column" key={item._id}>
                  <strong>{item.total}</strong>

                  <div className="trend-bar-container">
                    <div
                      className="trend-bar"
                      style={{
                        height: `${Math.max(
                          (Number(item.total || 0) / max) * 100,
                          3
                        )}%`,
                      }}
                      title={`${item.total} emergencies`}
                    ></div>
                  </div>

                  <small>
                    {new Date(item._id + "T00:00:00").toLocaleDateString(
                      "en-IN",
                      {
                        day: "2-digit",
                        month: "short",
                      }
                    )}
                  </small>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Distribution Reports */}

      <div className="row g-4">

        {/* Emergency Status */}

        <div className="col-lg-6">
          <div className="analytics-panel h-100">
            <div className="panel-heading">
              <div>
                <h5>Emergency Status Distribution</h5>
                <p>Breakdown by emergency status</p>
              </div>
              <i className="bi bi-clipboard-data panel-icon"></i>
            </div>

            {renderReport(reports.statusReport, totalEmergencies)}
          </div>
        </div>

        {/* Emergency Type */}

        <div className="col-lg-6">
          <div className="analytics-panel h-100">
            <div className="panel-heading">
              <div>
                <h5>Emergency Type Distribution</h5>
                <p>Breakdown by emergency category</p>
              </div>
              <i className="bi bi-pie-chart panel-icon"></i>
            </div>

            {renderReport(reports.typeReport, totalEmergencies)}
          </div>
        </div>

        {/* Driver Availability */}

        <div className="col-lg-6">
          <div className="analytics-panel h-100">
            <div className="panel-heading">
              <div>
                <h5>Driver Availability</h5>
                <p>Current driver availability status</p>
              </div>
              <i className="bi bi-truck panel-icon"></i>
            </div>

            {renderReport(
              reports.driverReport,
              totalDrivers,
              driverLabels,
              statusColors
            )}
          </div>
        </div>

        {/* Hospital Availability */}

        <div className="col-lg-6">
          <div className="analytics-panel h-100">
            <div className="panel-heading">
              <div>
                <h5>Hospital Availability</h5>
                <p>Current hospital bed availability</p>
              </div>
              <i className="bi bi-hospital panel-icon"></i>
            </div>

            <div className="report-item">
              <div className="report-label">
                <span>Total Hospitals</span>
                <strong>{totalHospitals}</strong>
              </div>
            </div>

            <div className="report-item">
              <div className="report-label">
                <span>Total Emergency Beds</span>
                <strong>{totalBeds}</strong>
              </div>
            </div>

            <div className="report-item">
              <div className="report-label">
                <span>Available Beds</span>
                <strong>
                  {availableBeds}
                  <small> ({bedAvailability}%)</small>
                </strong>
              </div>

              <div className="report-track">
                <div
                  className="report-progress"
                  style={{
                    width: `${bedAvailability}%`,
                    background: "#16a34a",
                  }}
                />
              </div>
            </div>

            <div className="report-item">
              <div className="report-label">
                <span>Occupied Beds</span>
                <strong>{occupiedBeds}</strong>
              </div>

              <div className="report-track">
                <div
                  className="report-progress"
                  style={{
                    width: `${getPercentage(occupiedBeds, totalBeds)}%`,
                    background: "#f59e0b",
                  }}
                />
              </div>
            </div>

          </div>
        </div>

      </div>

    </div>
  );
}

export default Analytics;
