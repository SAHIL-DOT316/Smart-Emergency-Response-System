import { io } from "socket.io-client";

let socket = null;
let activeToken = null;
let activeRole = null;

export const connectSocket = (token, role) => {
  if (socket && activeToken === token && activeRole === role) {
    return socket;
  }

  if (socket) {
    socket.disconnect();
    socket = null;
  }

  activeToken = token;
  activeRole = role;

  socket = io("http://localhost:5000", {
    transports: ["websocket"],
    reconnection: true,
  });

  socket.on("connect", () => {
    console.log("Socket connected:", socket.id);

    if (role === "hospital") {
      socket.hospitalAuthPromise = new Promise((resolve) => {
        socket.emit("hospital-online", token, (response) => {
          console.log("Hospital authentication:", response);
          resolve(response);
        });
      });
    }

    if (role === "admin") {
      socket.emit("admin-online", token);
    }
  });

  socket.on("connect_error", (error) => {
    console.error("Socket connection error:", error.message);
  });

  return socket;
};

export const waitForHospitalAuth = async (currentSocket) => {
  if (!currentSocket.connected) {
    await new Promise((resolve) => {
      currentSocket.once("connect", resolve);
    });
  }

  return currentSocket.hospitalAuthPromise;
};

export const getSocket = () => socket;

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
    activeToken = null;
    activeRole = null;
  }
};