import api from "./api";

// Update admin profile
export const updateAdminProfile = async (profileData) => {
  const response = await api.put("/admin/profile", profileData);
  return response.data;
};

// Change admin password
export const changeAdminPassword = async (passwordData) => {
  const response = await api.put(
    "/admin/change-password",
    passwordData
  );

  return response.data;
};

export const getDashboardStats = async () => {
  const response = await api.get("/admin/dashboard");
  return response.data;
};

export const getAnalyticsReports = async (startDate, endDate) => {
  const response = await api.get("/admin/reports/analytics", {
    params: {
      startDate,
      endDate,
    },
  });

  return response.data;
};

// Get active emergencies for live monitoring
export const getLiveEmergencyRequests = async () => {
  const response = await api.get("/admin/live-emergencies");
  return response.data;
};
