// models.js
import mongoose from "mongoose";

// ===== Candidate Schema =====
const candidateSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  phone: { type: String },
  resumeUrl: { type: String }, // link to uploaded resume
  profileDetails: {
    skills: [String],
    experience: String,
    education: String,
    location: String
  },
  appliedJobs: [{
    jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'Job' },
    appliedAt: { type: Date, default: Date.now },
    status: { type: String, enum: ['applied', 'shortlisted', 'rejected'], default: 'applied' }
  }]
}, { timestamps: true });

// ===== Employer Schema =====
const employerSchema = new mongoose.Schema({
  companyName: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  phone: { type: String },
  companyDetails: {
    website: String,
    address: String,
    description: String
  },
  jobs: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Job' }]
}, { timestamps: true });

// ===== Job Schema =====
const jobSchema = new mongoose.Schema({
  employer: { type: mongoose.Schema.Types.ObjectId, ref: 'Employer', required: true },
  title: { type: String, required: true },
  description: { type: String, required: true },
  requirements: [String],
  location: { type: String, required: true },
  salaryRange: { min: Number, max: Number },
  jobType: { type: String, enum: ['full-time', 'part-time', 'contract', 'internship'] },
  applicants: [{
    candidateId: { type: mongoose.Schema.Types.ObjectId, ref: 'Candidate' },
    appliedAt: { type: Date, default: Date.now },
    status: { type: String, enum: ['applied', 'shortlisted', 'rejected'], default: 'applied' }
  }]
}, { timestamps: true });

// ===== Export Models =====
const Candidate = mongoose.model('Candidate', candidateSchema);
const Employer = mongoose.model('Employer', employerSchema);
const Job = mongoose.model('Job', jobSchema);

export { Candidate, Employer, Job };
