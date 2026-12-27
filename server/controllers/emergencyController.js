import mongoose from "mongoose";
import EmergencyRequest from "../models/EmergencyRequest.js";
import Hospital from "../models/Hospital.js";
import Driver from "../models/Driver.js";
import { calculateDistance } from "../utils/distance.js";
import { sendEmergencyToDriver } from "../socket/socketManager.js";

export const createEmergencyRequest = async (req, res) => {
  try {
    const {
      pickupAddress,
      latitude,
      longitude,
      emergencyType,
    } = req.body;

    if (
      !pickupAddress ||
      latitude === undefined ||
      longitude === undefined ||
      !emergencyType
    ) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

   

    const emergency = await EmergencyRequest.create({
      patient: req.user.id,
      pickupAddress,
      latitude,
      longitude,
      emergencyType,
      status: "Pending",
    });


    const emitAdminEmergency = async () => {
  const io = req.app.get("io");

  if (!io) return;

  const updatedEmergency = await EmergencyRequest.findById(
    emergency._id
  )
    .populate("patient", "fullName phone email")
    .populate(
      "driver",
      "fullName phone ambulanceNumber latitude longitude status"
    )
    .populate(
      "hospital",
      "hospitalName phone address city latitude longitude"
    );

  io.to("admins").emit("admin-emergency-updated", {
    emergency: updatedEmergency,
  });
};
    
    const drivers = await Driver.find({
      status: "available",
      latitude: { $ne: null },
      longitude: { $ne: null },
    }).select(
      "fullName phone ambulanceNumber latitude longitude status"
    );

    

    if (drivers.length === 0) {
  await emitAdminEmergency();

  return res.status(201).json({
        success: true,
        message:
          "Emergency request created. No ambulance is currently available.",
        emergency,
      });
    }

    

    const driversWithDistance = drivers.map(
      (driver) => {
        const distance = calculateDistance(
          latitude,
          longitude,
          driver.latitude,
          driver.longitude
        );

        return {
          ...driver.toObject(),
          distance,
        };
      }
    );

    // ==========================================
    // SORT NEAREST FIRST
    // ==========================================

    driversWithDistance.sort(
      (a, b) => a.distance - b.distance
    );

    

    const nearestDriver =
      driversWithDistance[0];

    // ==========================================
    // ASSIGN DRIVER
    // ==========================================

    emergency.driver =
      nearestDriver._id;

    emergency.status = "Accepted";

    await emergency.save();
    

    // ==========================================
    // MAKE DRIVER BUSY
    // ==========================================

    await Driver.findByIdAndUpdate(
      nearestDriver._id,
      {
        status: "busy",
      }
    );
     await emitAdminEmergency();
    // ==========================================
    // SEND SOCKET NOTIFICATION
    // ==========================================

    const io = req.app.get("io");

    let notificationSent = false;

    if (io) {
      notificationSent =
        sendEmergencyToDriver(
          io,
          nearestDriver._id,
          {
            requestId: emergency._id,
            emergencyType:
              emergency.emergencyType,
            pickupAddress:
              emergency.pickupAddress,
            latitude:
              emergency.latitude,
            longitude:
              emergency.longitude,
            distance: Number(
              nearestDriver.distance.toFixed(2)
            ),
            patient: req.user.id,
          }
        );
    }

    // ==========================================
    // RESPONSE
    // ==========================================

    return res.status(201).json({
      success: true,

      message: notificationSent
        ? "Emergency created and nearest ambulance assigned."
        : "Emergency created and ambulance assigned, but driver is currently offline.",

      emergency,

      driver: {
        _id: nearestDriver._id,
        fullName: nearestDriver.fullName,
        phone: nearestDriver.phone,
        ambulanceNumber:
          nearestDriver.ambulanceNumber,
        distance: Number(
          nearestDriver.distance.toFixed(2)
        ),
        online: notificationSent,
      },
    });

  } catch (error) {
    console.error(
      "Create Emergency Error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
//Get my emergency request

export const getMyEmergencyRequests = async (req, res) => {
  try {
    // One database call (aggregate + $lookup) instead of find + populate (two calls).
    // aggregate() does not cast ids, so the patient id is converted by hand.
    const requests = await EmergencyRequest.aggregate([
      { $match: { patient: new mongoose.Types.ObjectId(req.user.id) } },
      { $sort: { createdAt: -1 } },
      { $limit: 50 },
      {
        $lookup: {
          from: Driver.collection.name,
          localField: "driver",
          foreignField: "_id",
          pipeline: [
            { $project: { fullName: 1, phone: 1, ambulanceNumber: 1 } },
          ],
          as: "driver",
        },
      },
      { $unwind: { path: "$driver", preserveNullAndEmptyArrays: true } },
    ]);

    res.status(200).json({
      success: true,
      requests
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};


// Get Available Ambulances
// Cached for a few seconds: every patient asks for the same list, so many
// users share one database call instead of one each.
const AVAILABLE_DRIVERS_TTL_MS = 3000;
let availableDriversCache = { drivers: null, time: 0 };

export const getAvailableDrivers = async (req, res) => {
  try {
    const now = Date.now();
    let drivers = availableDriversCache.drivers;

    if (!drivers || now - availableDriversCache.time > AVAILABLE_DRIVERS_TTL_MS) {
      drivers = await Driver.find({
        status: "available",
        latitude: { $ne: null },
        longitude: { $ne: null },
      })
        .select("fullName phone ambulanceNumber latitude longitude status")
        .lean();

      availableDriversCache = { drivers, time: now };
    }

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

// Get nearest available ambulances

export const getNearestDrivers = async (req, res) => {
  try {
    const { requestId } = req.params;

    const emergency =
      await EmergencyRequest.findById(requestId);

    if (!emergency) {
      return res.status(404).json({
        success: false,
        message: "Emergency request not found",
      });
    }

    if (emergency.status !== "Pending") {
      return res.status(400).json({
        success: false,
        message:
          "Nearest ambulances can only be found for pending requests",
      });
    }

    const drivers = await Driver.find({
      status: "available",
      latitude: { $ne: null },
      longitude: { $ne: null },
    }).select(
      "fullName phone ambulanceNumber latitude longitude status"
    );

    const driversWithDistance = drivers.map((driver) => {
      const distance = calculateDistance(
        emergency.latitude,
        emergency.longitude,
        driver.latitude,
        driver.longitude
      );

      return {
        ...driver.toObject(),
        distance: Number(distance.toFixed(2)),
      };
    });

    driversWithDistance.sort(
      (a, b) => a.distance - b.distance
    );

    // Return nearest 5
    const nearestDrivers =
      driversWithDistance.slice(0, 5);

    res.status(200).json({
      success: true,
      requestId,
      count: nearestDrivers.length,
      drivers: nearestDrivers,
    });

  } catch (error) {
    console.error(
      "Get nearest drivers error:",
      error
    );

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

//Get All Emergency Requests (Admin)

export const getAllEmergencyRequests = async (req, res) => {
  try {
    const requests = await EmergencyRequest.find()
      .populate("patient", "fullName phone email")
      .populate("driver", "fullName phone")
      .populate("hospital", "hospitalName city")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: requests.length,
      requests,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};



//Driver assign api
export const assignDriver = async (req, res) => {
  try {
    const { requestId, driverId } = req.body;

    if (!requestId || !driverId) {
      return res.status(400).json({
        success: false,
        message: "Request ID and Driver ID are required",
      });
    }

    const emergency = await EmergencyRequest.findById(requestId);
     
    if (!emergency) {
      return res.status(404).json({
        success: false,
        message: "Emergency request not found",
      });
    }
     if (emergency.driver) {
  return res.status(400).json({
    success: false,
    message: "Driver is already assigned to this request",
  });
}

if (emergency.status !== "Pending") {
  return res.status(400).json({
    success: false,
    message: "Emergency request is not pending",
  });
}
  
    const driver = await Driver.findById(driverId);

    if (!driver) {
      return res.status(404).json({
        success: false,
        message: "Driver not found",
      });
    }

    if (driver.status !== "available") {
      return res.status(400).json({
        success: false,
        message: "Driver is not available",
      });
    }

    emergency.driver = driver._id;
    emergency.status = "Accepted";

    driver.status = "busy";

    await emergency.save();
    await driver.save();
    const io = req.app.get("io");

if (io) {
  const updatedEmergency = await EmergencyRequest.findById(requestId)
    .populate("patient", "fullName phone email")
    .populate(
      "driver",
      "fullName phone ambulanceNumber latitude longitude status"
    )
    .populate(
      "hospital",
      "hospitalName phone address city latitude longitude"
    );

  io.to("admins").emit("admin-emergency-updated", {
    emergency: updatedEmergency,
  });
}

    res.status(200).json({
      success: true,
      message: "Driver assigned successfully",
      emergency,
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

//Get Driver Assigned Request
export const getDriverRequests = async (req, res) => {
  try {
    const driverId = req.user.id;
   
    const requests = await EmergencyRequest.find({
      driver: driverId,
    })
      .populate("patient", "fullName phone")
      .populate("hospital", "hospitalName city")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: requests.length,
      requests,
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

//status update  controller

export const updateEmergencyStatus = async (req, res) => {
  try {
    const { requestId, status } = req.body;

    const allowedStatuses = [
      "Pending",
      "Accepted",
      "Driver Arrived",
      "Patient Picked",
      "Hospital Assigned",
      "Hospital Accepted",
      "Patient Arrived",
      "Completed",
      "Cancelled",
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid emergency status",
      });
    }

    const emergency = await EmergencyRequest.findById(requestId);

    if (!emergency) {
      return res.status(404).json({
        success: false,
        message: "Emergency request not found",
      });
    }

    emergency.status = status;
    await emergency.save();

    // Send updated emergency to Admin dashboard
    const io = req.app.get("io");

    if (io) {
      const updatedEmergency = await EmergencyRequest.findById(requestId)
        .populate("patient", "fullName phone email")
        .populate(
          "driver",
          "fullName phone ambulanceNumber latitude longitude status"
        )
        .populate(
          "hospital",
          "hospitalName phone address city latitude longitude"
        );

      io.to("admins").emit("admin-emergency-updated", {
        emergency: updatedEmergency,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Status updated successfully",
      emergency,
    });

  } catch (error) {
    console.error("Update Emergency Status Error:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// Hospital Emergency service

// Get nearest hospitals with available emergency beds
export const getNearestHospitals = async (req, res) => {
  try {
    const { requestId } = req.params;

    // Find emergency request
    const emergency = await EmergencyRequest.findById(requestId);

    if (!emergency) {
      return res.status(404).json({
        success: false,
        message: "Emergency request not found",
      });
    }

    // Find hospitals having:
    // 1. location
    // 2. available emergency beds
    const hospitals = await Hospital.find({
  latitude: { $ne: null },
  longitude: { $ne: null },
  locationSet: true,
  status: "online",
  emergencyBeds: { $gt: 0 },
  availableBeds: { $gt: 0 },
}).select(
  "hospitalName phone email address city latitude longitude emergencyBeds availableBeds status"
);

    // Calculate distance
    const hospitalsWithDistance = hospitals.map(
      (hospital) => {
        const distance = calculateDistance(
          emergency.latitude,
          emergency.longitude,
          hospital.latitude,
          hospital.longitude
        );

        return {
          ...hospital.toObject(),
          distance: Number(distance.toFixed(2)),
        };
      }
    );

    // Nearest hospital first
    hospitalsWithDistance.sort(
      (a, b) => a.distance - b.distance
    );

    // Return nearest 5 hospitals
    const nearestHospitals =
      hospitalsWithDistance.slice(0, 5);

    return res.status(200).json({
      success: true,
      requestId,
      count: nearestHospitals.length,
      hospitals: nearestHospitals,
    });

  } catch (error) {
    console.error(
      "Get nearest hospitals error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// ==========================================
// GET HOSPITAL EMERGENCY REQUESTS
// ==========================================

export const getHospitalRequests = async (req, res) => {
  try {
    const hospitalId = req.user.id;

    const requests = await EmergencyRequest.find({
      hospital: hospitalId,
      status: {
        $in: [
          "Hospital Assigned",
          "Hospital Accepted",
          "Patient Arrived",
        ],
      },
    })
      .populate(
        "patient",
        "fullName phone email"
      )
      .populate(
  "driver",
  "fullName phone ambulanceNumber latitude longitude"
)
      .populate(
  "hospital",
  "hospitalName phone city availableBeds latitude longitude"
)
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: requests.length,
      requests,
    });

  } catch (error) {
    console.error(
      "Get Hospital Requests Error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
 export const acceptHospitalEmergency = async (req, res) => {
  try {
    const hospitalId = req.user.id;
    const { requestId } = req.body;

    if (!requestId) {
      return res.status(400).json({
        success: false,
        message: "Request ID is required",
      });
    }

    const emergency =
      await EmergencyRequest.findById(requestId);

    if (!emergency) {
      return res.status(404).json({
        success: false,
        message: "Emergency request not found",
      });
    }

    // Make sure this request belongs to this hospital
    if (
      !emergency.hospital ||
      emergency.hospital.toString() !== hospitalId
    ) {
      return res.status(403).json({
        success: false,
        message: "This emergency is not assigned to your hospital",
      });
    }

    // Check status
    if (emergency.status !== "Hospital Assigned") {
      return res.status(400).json({
        success: false,
        message: "Emergency cannot be accepted at this stage",
      });
    }

    const hospital =
      await Hospital.findById(hospitalId);

    if (!hospital) {
      return res.status(404).json({
        success: false,
        message: "Hospital not found",
      });
    }

    // Check beds
    if (hospital.availableBeds <= 0) {
      return res.status(400).json({
        success: false,
        message: "No emergency beds available",
      });
    }

    // Reserve one bed
    hospital.availableBeds -= 1;

    emergency.status = "Hospital Accepted";

    await hospital.save();
    await emergency.save();
    const io = req.app.get("io");

if (io) {
  const updatedEmergency = await EmergencyRequest.findById(requestId)
    .populate("patient", "fullName phone email")
    .populate(
      "driver",
      "fullName phone ambulanceNumber latitude longitude status"
    )
    .populate(
      "hospital",
      "hospitalName phone address city latitude longitude"
    );

  io.to("admins").emit("admin-emergency-updated", {
    emergency: updatedEmergency,
  });
}

    return res.status(200).json({
      success: true,
      message: "Emergency accepted successfully",
      emergency,
      availableBeds: hospital.availableBeds,
    });

  } catch (error) {
    console.error(
      "Accept Hospital Emergency Error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
export const rejectHospitalEmergency = async (req, res) => {
  try {
    const hospitalId = req.user.id;
    const { requestId } = req.body;

    const emergency =
      await EmergencyRequest.findById(requestId);

    if (!emergency) {
      return res.status(404).json({
        success: false,
        message: "Emergency request not found",
      });
    }

    if (
      !emergency.hospital ||
      emergency.hospital.toString() !== hospitalId
    ) {
      return res.status(403).json({
        success: false,
        message: "This emergency is not assigned to your hospital",
      });
    }

    if (emergency.status !== "Hospital Assigned") {
      return res.status(400).json({
        success: false,
        message: "Emergency cannot be rejected now",
      });
    }

    // Remove hospital
    emergency.hospital = null;

    emergency.status = "Accepted";

    await emergency.save();
    const io = req.app.get("io");

if (io) {
  const updatedEmergency = await EmergencyRequest.findById(requestId)
    .populate("patient", "fullName phone email")
    .populate(
      "driver",
      "fullName phone ambulanceNumber latitude longitude status"
    )
    .populate(
      "hospital",
      "hospitalName phone address city latitude longitude"
    );

  io.to("admins").emit("admin-emergency-updated", {
    emergency: updatedEmergency,
  });
}

    return res.status(200).json({
      success: true,
      message: "Hospital rejected the emergency",
      emergency,
    });

  } catch (error) {
    console.error(
      "Reject Hospital Emergency Error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
export const assignHospital = async (req, res) => {
  try {
    const { requestId, hospitalId } = req.body;

    if (!requestId || !hospitalId) {
      return res.status(400).json({
        success: false,
        message: "Request ID and Hospital ID are required",
      });
    }


    const emergency =
      await EmergencyRequest.findById(requestId);

    if (!emergency) {
      return res.status(404).json({
        success: false,
        message: "Emergency request not found",
      });
    }


    if (emergency.status !== "Patient Picked") {
      return res.status(400).json({
        success: false,
        message:
          "Hospital can only be selected after patient is picked",
      });
    }

    
    if (emergency.hospital) {
      return res.status(400).json({
        success: false,
        message: "Hospital already assigned",
      });
    }

    
    const hospital =
      await Hospital.findById(hospitalId);

    if (!hospital) {
      return res.status(404).json({
        success: false,
        message: "Hospital not found",
      });
    }

    

    if (hospital.status !== "online") {
      return res.status(400).json({
        success: false,
        message: "Hospital is currently offline",
      });
    }

    

    if (
      hospital.locationSet !== true ||
      hospital.latitude === null ||
      hospital.longitude === null
    ) {
      return res.status(400).json({
        success: false,
        message: "Hospital location is not available",
      });
    }

    

    if (hospital.availableBeds <= 0) {
      return res.status(400).json({
        success: false,
        message:
          "Hospital has no available emergency beds",
      });
    }


    emergency.hospital = hospital._id;
    emergency.status = "Hospital Assigned";

    await emergency.save();

  const io = req.app.get("io");

if (io) {
  const updatedEmergency = await EmergencyRequest.findById(requestId)
    .populate("patient", "fullName phone email")
    .populate(
      "driver",
      "fullName phone ambulanceNumber latitude longitude status"
    )
    .populate(
      "hospital",
      "hospitalName phone address city latitude longitude"
    );

  io.to("admins").emit("admin-emergency-updated", {
    emergency: updatedEmergency,
  });
}

    return res.status(200).json({
      success: true,
      message: "Hospital assigned successfully",
      emergency,
    });

  } catch (error) {

    console.error(
      "Assign Hospital Error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ==========================================
// ADMIN LIVE EMERGENCY REQUESTS
// ==========================================

export const getLiveEmergencyRequests = async (req, res) => {
  try {

    // Only admin can access this API
    if (req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Access denied. Admin only.",
      });
    }

    const requests = await EmergencyRequest.find({
      status: {
        $nin: ["Completed", "Cancelled"],
      },
    })
      .populate(
        "patient",
        "fullName phone email"
      )
      .populate(
        "driver",
        "fullName phone ambulanceNumber latitude longitude status"
      )
      .populate(
        "hospital",
        "hospitalName phone address city latitude longitude"
      )
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: requests.length,
      requests,
    });

  } catch (error) {

    console.error("Live Emergency Error:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
