// index.js
import express from "express";
import mongoose from "mongoose";
import dotenv from "dotenv";
import cors from "cors";
import bodyParser from "body-parser";
import nodemailer from "nodemailer";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { Candidate, Employer, Job} from "./models/schema.js";

dotenv.config();

const app = express();
app.use(cors());
app.use(bodyParser.json());

// ===== DB CONNECTION =====
mongoose
  .connect(process.env.MONGO_URL, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => console.log("✅ MongoDB Connected"))
  .catch((err) => console.error(err));

// ===== Helper Functions =====
const generateToken = (id, role) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET, { expiresIn: "7d" });
};

const authMiddleware = (roles = []) => {
  return (req, res, next) => {
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) return res.status(401).json({ message: "No token provided" });

    jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
      if (err) return res.status(403).json({ message: "Invalid token" });
      if (roles.length && !roles.includes(decoded.role))
        return res.status(403).json({ message: "Not authorized" });
      req.user = decoded;
      next();
    });
  };
};

// ===== AUTH ROUTES =====
// Candidate Signup
app.post("/api/candidate/signup", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const hashedPass = await bcrypt.hash(password, 10);
    const candidate = await Candidate.create({ name, email, password: hashedPass });
    res.json({ token: generateToken(candidate._id, "candidate"), candidate });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Candidate Login
app.post("/api/candidate/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const candidate = await Candidate.findOne({ email });
    if (!candidate) return res.status(404).json({ message: "Candidate not found" });
    const isMatch = await bcrypt.compare(password, candidate.password);
    if (!isMatch) return res.status(401).json({ message: "Invalid credentials" });
    res.json({ token: generateToken(candidate._id, "candidate"), candidate });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Employer Signup
app.post("/api/employer/signup", async (req, res) => {
  try {
    const { companyName, email, password } = req.body;
    const hashedPass = await bcrypt.hash(password, 10);
    const employer = await Employer.create({ companyName, email, password: hashedPass });
    res.json({ token: generateToken(employer._id, "employer"), employer });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Employer Login
app.post("/api/employer/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const employer = await Employer.findOne({ email });
    if (!employer) return res.status(404).json({ message: "Employer not found" });
    const isMatch = await bcrypt.compare(password, employer.password);
    if (!isMatch) return res.status(401).json({ message: "Invalid credentials" });
    res.json({ token: generateToken(employer._id, "employer"), employer });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===== CANDIDATE ROUTES =====
app.post("/api/candidate/profile", authMiddleware(["candidate"]), async (req, res) => {
  try {
    const candidate = await Candidate.findByIdAndUpdate(req.user.id, req.body, { new: true });
    res.json(candidate);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/jobs", async (req, res) => {
  try {
    const { search, location } = req.query;
    const query = {};
    if (search) query.title = new RegExp(search, "i");
    if (location) query.location = location;
    const jobs = await Job.find(query).populate("employer");
    res.json(jobs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/jobs/:jobId/apply", authMiddleware(["candidate"]), async (req, res) => {
  try {
    const { jobId } = req.params;
    const application = await Application.create({
      candidate: req.user.id,
      job: jobId,
      status: "applied",
    });
    res.json(application);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===== EMPLOYER ROUTES =====
app.post("/api/employer/job", authMiddleware(["employer"]), async (req, res) => {
  try {
    const job = await Job.create({ ...req.body, employer: req.user.id });
    res.json(job);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put("/api/employer/job/:id", authMiddleware(["employer"]), async (req, res) => {
  try {
    const job = await Job.findOneAndUpdate({ _id: req.params.id, employer: req.user.id }, req.body, { new: true });
    res.json(job);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/employer/job/:id", authMiddleware(["employer"]), async (req, res) => {
  try {
    await Job.findOneAndDelete({ _id: req.params.id, employer: req.user.id });
    res.json({ message: "Job deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/employer/applications/:jobId", authMiddleware(["employer"]), async (req, res) => {
  try {
    const applications = await Application.find({ job: req.params.jobId })
      .populate("candidate")
      .populate("job");
    res.json(applications);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/employer/applications/:appId/shortlist", authMiddleware(["employer"]), async (req, res) => {
  try {
    const appRecord = await Application.findByIdAndUpdate(req.params.appId, { status: "shortlisted" }, { new: true });

    // Send email to candidate
    const candidate = await Candidate.findById(appRecord.candidate);
    let transporter = nodemailer.createTransport({ service: "gmail", auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS } });
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: candidate.email,
      subject: "Shortlisted for Job",
      text: "Congratulations! You have been shortlisted for the job you applied for.",
    });

    res.json(appRecord);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===== START SERVER =====
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
