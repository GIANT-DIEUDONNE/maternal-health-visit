import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["admin", "nurse", "mother"], required: true },
    isActive: { type: Boolean, default: true },
    phone: { type: String, trim: true },
    profileImage: { type: String, maxlength: 18000, default: "" },
    preferredLanguage: { type: String, enum: ["en", "rw", "fr"], default: "en" },
    authVersion: { type: Number, default: 0 }
  },
  { timestamps: true }
);

const motherSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    dueDate: { type: Date, required: true },
    phone: { type: String, required: true, trim: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    isSample: { type: Boolean, default: false, select: false }
  },
  { timestamps: true }
);

const visitSchema = new mongoose.Schema(
  {
    motherId: { type: mongoose.Schema.Types.ObjectId, ref: "Mother", required: true, index: true },
    visitNo: { type: Number, required: true, min: 1, max: 5 },
    visitDate: { type: Date, required: true },
    completedAt: { type: Date, default: null },
    notes: { type: String, trim: true, maxlength: 2000, default: "" }
  },
  { timestamps: true }
);
visitSchema.index({ motherId: 1, visitNo: 1 }, { unique: true });

const systemSettingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    nurseRegistrationCodeHash: { type: String, default: "" }
  },
  { timestamps: true }
);

const availabilityRequestSchema = new mongoose.Schema(
  {
    motherId: { type: mongoose.Schema.Types.ObjectId, ref: "Mother", required: true, index: true },
    visitNo: { type: Number, required: true, min: 1, max: 5 },
    requestedDate: { type: Date, required: true },
    status: { type: String, enum: ["pending", "confirmed", "proposed", "accepted"], default: "pending" },
    responseDate: { type: Date, default: null },
    responseMessage: { type: String, trim: true, maxlength: 500, default: "" }
  },
  { timestamps: true }
);
availabilityRequestSchema.index({ motherId: 1, visitNo: 1 }, { unique: true });

export const User = mongoose.models.User || mongoose.model("User", userSchema);
export const Mother = mongoose.models.Mother || mongoose.model("Mother", motherSchema);
export const Visit = mongoose.models.Visit || mongoose.model("Visit", visitSchema);
export const SystemSetting = mongoose.models.SystemSetting || mongoose.model("SystemSetting", systemSettingSchema);
export const AvailabilityRequest = mongoose.models.AvailabilityRequest || mongoose.model("AvailabilityRequest", availabilityRequestSchema);
