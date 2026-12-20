import mongoose from "mongoose";

const emergencyRequestSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: true,
    },

    driver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Driver",
      default: null,
    },

    hospital: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hospital",
      default: null,
    },

    pickupAddress: {
      type: String,
      required: true,
    },

    latitude: {
      type: Number,
      required: true,
    },

    longitude: {
      type: Number,
      required: true,
    },

    emergencyType: {
      type: String,
      enum: [
        "Accident",
        "Heart Attack",
        "Fire / Burn",
        "Pregnancy",
        "Stroke",
        "Other",
        "Breathing Problem",
        "Serious Injury"
      ],
      required: true,
    },

    status: {
  type: String,
  enum: [
    "Pending",
    "Accepted",
    "Driver Arrived",
    "Patient Picked",
    "Hospital Assigned",   
    "Hospital Accepted",
    "Patient Arrived",
    "Completed",
    "Cancelled",
  ],
  default: "Pending",
},
  },
  {
    timestamps: true,
  }
);

// Indexes for the most common queries (patient/driver/hospital lists)
emergencyRequestSchema.index({ patient: 1, createdAt: -1 });
emergencyRequestSchema.index({ driver: 1, createdAt: -1 });
emergencyRequestSchema.index({ hospital: 1, status: 1 });
emergencyRequestSchema.index({ status: 1 });

export default mongoose.model(
  "EmergencyRequest",
  emergencyRequestSchema
);