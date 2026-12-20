import jwt from "jsonwebtoken";
const connectedDrivers = new Map();

// Latest known location of every driver
const driverLocations = new Map();

// One room per driver. Only patients tracking that driver join it,
// so a location update reaches only the people who need it.
const driverRoom = (driverId) => `driver:${driverId}`;

export const connectToSocket = (io) => {
  io.on("connection", (socket) => {

    // =========================================
    // ADMIN ONLINE
    // =========================================

    socket.on("admin-online", (token) => {
      try {
        if (!token) {
          return;
        }

        const decoded = jwt.verify(
          token,
          process.env.JWT_SECRET
        );

        if (decoded.role !== "admin") {
          return;
        }

        socket.join("admins");

        console.log("Admin joined live monitoring:", decoded.id);

      } catch (error) {
        console.log("Invalid admin socket token");
      }
    });

    // ---------------------------------------------
    // DRIVER ONLINE
    // ---------------------------------------------
    socket.on("driver-online", (driverId) => {
      if (!driverId) return;
      connectedDrivers.set(driverId.toString(), socket.id);
    });

    // ---------------------------------------------
    // PATIENT STARTS / STOPS TRACKING A DRIVER
    // ---------------------------------------------
    socket.on("track-driver", (driverId) => {
      if (!driverId) return;
      socket.join(driverRoom(driverId));

      // Send the last known position immediately so the map
      // does not wait up to 5 seconds for the next update.
      const last = driverLocations.get(driverId.toString());
      if (last) {
        socket.emit("driver-location-update", {
          driverId,
          latitude: last.latitude,
          longitude: last.longitude,
          updatedAt: last.updatedAt,
        });
      }
    });

    socket.on("untrack-driver", (driverId) => {
      if (!driverId) return;
      socket.leave(driverRoom(driverId));
    });

    // ---------------------------------------------
    // DRIVER LOCATION UPDATE
    // ---------------------------------------------
    socket.on("driver-location-update", (data) => {
      try {
        const { driverId, latitude, longitude } = data || {};

        if (
          !driverId ||
          latitude === undefined ||
          longitude === undefined
        ) {
          return;
        }

        const updatedAt = new Date();

        driverLocations.set(driverId.toString(), {
          latitude,
          longitude,
          updatedAt,
        });

        // Only clients tracking this driver receive the update
        io.to(driverRoom(driverId)).emit("driver-location-update", {
          driverId,
          latitude,
          longitude,
          updatedAt,
        });
        // Send live location to Admins

io.to("admins").emit(
  "admin-driver-location",
  {
    driverId,
    latitude,
    longitude,
     updatedAt,
  }
);
      } catch (error) {
        console.error("Driver location socket error:", error);
      }
    });

    // ---------------------------------------------
    // DISCONNECT
    // ---------------------------------------------
    socket.on("disconnect", () => {
      for (const [driverId, socketId] of connectedDrivers.entries()) {
        if (socketId === socket.id) {
          connectedDrivers.delete(driverId);
          break;
        }
      }
    });
  });
};

// ---------------------------------------------
// SEND EMERGENCY TO DRIVER
// ---------------------------------------------
export const sendEmergencyToDriver = (io, driverId, emergency) => {
  const socketId = connectedDrivers.get(driverId.toString());

  if (!socketId) {
    return false;
  }

  io.to(socketId).emit("new-emergency-request", emergency);
  return true;
};

// ---------------------------------------------
// GET DRIVER LOCATION
// ---------------------------------------------
export const getDriverLocation = (driverId) => {
  return driverLocations.get(driverId.toString());
};
