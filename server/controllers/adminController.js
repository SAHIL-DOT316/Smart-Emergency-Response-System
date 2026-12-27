import Driver from "../models/Driver.js";
import Hospital from "../models/Hospital.js";
import Admin from "../models/Admin.js";
import bcrypt from "bcryptjs";
import Patient from "../models/Patient.js";
import EmergencyRequest from "../models/EmergencyRequest.js";
export const addDriver = async (req, res) => {
  try {
    const {
      fullName,
      phone,
      email,
      password,
      ambulanceNumber,
      licenseNumber,
    } = req.body;

    // Check required fields
    if (
      !fullName ||
      !phone ||
      !email ||
      !password ||
      !ambulanceNumber ||
      !licenseNumber
    ) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    // Check email
    const existingDriver = await Driver.findOne({ email });

    if (existingDriver) {
      return res.status(400).json({
        success: false,
        message: "Driver already exists",
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create driver
    const driver = await Driver.create({
      fullName,
      phone,
      email,
      password: hashedPassword,
      ambulanceNumber,
      licenseNumber,
    });

    const driverData = driver.toObject();
    delete driverData.password;

    res.status(201).json({
      success: true,
      message: "Driver added successfully",
      driver: driverData,
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
export const getAllDrivers = async (req, res) => {
  try {
    const drivers = await Driver.find().select("-password");

    res.status(200).json({
      success: true,
      count: drivers.length,
      drivers,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
export const getDriverById = async (req, res) => {
  try {
    const { id } = req.params;

    const driver = await Driver.findById(id).select("-password");

    if (!driver) {
      return res.status(404).json({
        success: false,
        message: "Driver not found",
      });
    }

    res.status(200).json({
      success: true,
      driver,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


export const updateDriver = async (req, res) => {
  try {
    const { id } = req.params;

    const {
      fullName,
      phone,
      email,
      ambulanceNumber,
      licenseNumber,
      status,
    } = req.body;

    const driver = await Driver.findById(id);

    if (!driver) {
      return res.status(404).json({
        success: false,
        message: "Driver not found",
      });
    }

    driver.fullName = fullName || driver.fullName;
    driver.phone = phone || driver.phone;
    driver.email = email || driver.email;
    driver.ambulanceNumber =
      ambulanceNumber || driver.ambulanceNumber;
    driver.licenseNumber =
      licenseNumber || driver.licenseNumber;
    driver.status = status || driver.status;

    await driver.save();

    const driverData = driver.toObject();
    delete driverData.password;

    res.status(200).json({
      success: true,
      message: "Driver updated successfully",
      driver: driverData,
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


export const deleteDriver = async (req, res) => {
  try {
    const { id } = req.params;

    const driver = await Driver.findById(id);

    if (!driver) {
      return res.status(404).json({
        success: false,
        message: "Driver not found",
      });
    }

    await Driver.findByIdAndDelete(id);

    res.status(200).json({
      success: true,
      message: "Driver deleted successfully",
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};



export const addHospital = async (req, res) => {
  try {
    const {
      hospitalName,
      email,
      phone,
      password,
      address,
      city,
      emergencyBeds,
      availableBeds,
    } = req.body;

    if (
      !hospitalName ||
      !email ||
      !phone ||
      !password ||
      !address ||
      !city
    ) {
      return res.status(400).json({
        success: false,
        message: "All required fields must be provided",
      });
    }

    const existingHospital = await Hospital.findOne({
      $or: [{ email }, { phone }],
    });

    if (existingHospital) {
      return res.status(400).json({
        success: false,
        message: "Hospital already exists",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const hospital = await Hospital.create({
      hospitalName,
      email,
      phone,
      password: hashedPassword,
      address,
      city,
      emergencyBeds,
      availableBeds,
    });

    const hospitalData = hospital.toObject();
    delete hospitalData.password;

    res.status(201).json({
      success: true,
      message: "Hospital added successfully",
      hospital: hospitalData,
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


export const getAllHospitals = async (req, res) => {
  try {
    const hospitals = await Hospital.find().select("-password");

    res.status(200).json({
      success: true,
      count: hospitals.length,
      hospitals,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


export const getHospitalById = async (req, res) => {
  try {
    const { id } = req.params;

    const hospital = await Hospital.findById(id).select("-password");

    if (!hospital) {
      return res.status(404).json({
        success: false,
        message: "Hospital not found",
      });
    }

    res.status(200).json({
      success: true,
      hospital,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


export const updateHospital = async (req, res) => {
  try {
    const { id } = req.params;

    const {
      hospitalName,
      phone,
      email,
      address,
      city,
      emergencyBeds,
      availableBeds,
    } = req.body;

    const hospital = await Hospital.findById(id);

    if (!hospital) {
      return res.status(404).json({
        success: false,
        message: "Hospital not found",
      });
    }

    hospital.hospitalName = hospitalName || hospital.hospitalName;
    hospital.phone = phone || hospital.phone;
    hospital.email = email || hospital.email;
    hospital.address = address || hospital.address;
    hospital.city = city || hospital.city;
    hospital.emergencyBeds =
      emergencyBeds ?? hospital.emergencyBeds;
    hospital.availableBeds =
      availableBeds ?? hospital.availableBeds;

    await hospital.save();

    const hospitalData = hospital.toObject();
    delete hospitalData.password;

    res.status(200).json({
      success: true,
      message: "Hospital updated successfully",
      hospital: hospitalData,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const deleteHospital = async (req, res) => {
  try {
    const { id } = req.params;

    const hospital = await Hospital.findById(id);

    if (!hospital) {
      return res.status(404).json({
        success: false,
        message: "Hospital not found",
      });
    }

    await Hospital.findByIdAndDelete(id);

    res.status(200).json({
      success: true,
      message: "Hospital deleted successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ===============================
// UPDATE ADMIN PROFILE
// ===============================

export const updateAdminProfile = async (req, res) => {
  try {
    const { fullName, email } = req.body;

    // Admin ID comes from JWT middleware
    const adminId = req.user.id;

    if (!fullName || !email) {
      return res.status(400).json({
        success: false,
        message: "Full name and email are required",
      });
    }

    // Check whether email is already used by another admin
    const existingAdmin = await Admin.findOne({
      email,
      _id: { $ne: adminId },
    });

    if (existingAdmin) {
      return res.status(400).json({
        success: false,
        message: "Email is already in use",
      });
    }

    const admin = await Admin.findById(adminId);

    if (!admin) {
      return res.status(404).json({
        success: false,
        message: "Admin not found",
      });
    }

    admin.fullName = fullName;
    admin.email = email;

    await admin.save();

    const adminData = admin.toObject();
    delete adminData.password;

    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      admin: adminData,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// ===============================
// CHANGE ADMIN PASSWORD
// ===============================

export const changeAdminPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    // Admin ID comes from JWT middleware
    const adminId = req.user.id;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Current password and new password are required",
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 6 characters",
      });
    }

    const admin = await Admin.findById(adminId);

    if (!admin) {
      return res.status(404).json({
        success: false,
        message: "Admin not found",
      });
    }

    // Check current password
    const isMatch = await bcrypt.compare(
      currentPassword,
      admin.password
    );

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Current password is incorrect",
      });
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    admin.password = hashedPassword;

    await admin.save();

    res.status(200).json({
      success: true,
      message: "Password changed successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};



export const getDashboardStats = async (req, res) => {
  try {
    const totalDrivers = await Driver.countDocuments();

    const totalHospitals = await Hospital.countDocuments();

    const totalPatients = await Patient.countDocuments();

    const totalAmbulances = await Driver.countDocuments({
      ambulanceNumber: { $exists: true, $ne: "" },
    });

    const totalEmergencies = await EmergencyRequest.countDocuments();

    const pendingEmergencies = await EmergencyRequest.countDocuments({
      status: "Pending",
    });

    const activeEmergencies = await EmergencyRequest.countDocuments({
      status: {
        $in: [
          "Accepted",
          "Driver Arrived",
          "Patient Picked",
          "Hospital Assigned",
          "Hospital Accepted",
        ],
      },
    });

    const completedEmergencies = await EmergencyRequest.countDocuments({
      status: "Completed",
    });

    const cancelledEmergencies = await EmergencyRequest.countDocuments({
      status: "Cancelled",
    });

    res.status(200).json({
      success: true,

      stats: {
        drivers: totalDrivers,
        hospitals: totalHospitals,
        patients: totalPatients,
        ambulances: totalAmbulances,
        emergencies: totalEmergencies,
        pendingEmergencies: pendingEmergencies,
        activeEmergencies: activeEmergencies,
        completedEmergencies: completedEmergencies,
        cancelledEmergencies: cancelledEmergencies,
      },
    });
  } catch (error) {
    console.error("Dashboard Stats Error:", error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const getAnalyticsReports = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    // Default: Last 7 days
    const end = endDate ? new Date(endDate) : new Date();
    const start = startDate
      ? new Date(startDate)
      : new Date(end.getTime() - 6 * 24 * 60 * 60 * 1000);

    if (
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime()) ||
      start > end
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid date range",
      });
    }

    start.setHours(0, 0, 0, 0);
    end.setHours(0, 0, 0, 0);
    end.setDate(end.getDate() + 1);

    const dateFilter = {
      createdAt: {
        $gte: start,
        $lt: end,
      },
    };

    // 1. Emergency Status Distribution
    const statusReport = await EmergencyRequest.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
    ]);

    // 2. Daily Emergency Trends
    const dailyTrends = await EmergencyRequest.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m-%d",
              date: "$createdAt",
            },
          },
          total: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    // 3. Emergency Type Distribution
    const typeReport = await EmergencyRequest.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: "$emergencyType",
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
    ]);

    // 4. Driver Availability
    const driverReport = await Driver.aggregate([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
        },
      },
    ]);
    // 5. Hospital Availability
const hospitalReport = await Hospital.aggregate([
  {
    $group: {
      _id: null,
      totalHospitals: { $sum: 1 },
      totalBeds: { $sum: "$emergencyBeds" },
      availableBeds: { $sum: "$availableBeds" },
    },
  },
]);

    res.status(200).json({
      success: true,
      reports: {
        statusReport,
        dailyTrends,
        typeReport,
        driverReport,
        hospitalReport,
      },
    });

  } catch (error) {
    console.error("Analytics Report Error:", error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


