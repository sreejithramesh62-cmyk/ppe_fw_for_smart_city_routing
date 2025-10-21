// server.js
import express from "express";
import cors from "cors";
import bodyParser from "body-parser";
import dotenv from "dotenv";
import { floydNormal, floydEncryptedSim } from "./floyd_core.js";
import twilio from "twilio";

dotenv.config();
const app = express();
app.use(cors());
app.use(bodyParser.json());

const PORT = process.env.PORT || 4000;

// in-memory contacts (demo). For production use DB.
let CONTACTS = []; // each: { name, phone }

// Twilio client (if env set)
let twilioClient = null;
if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
  twilioClient = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
}

// helper to send SMS (Twilio) or mock
async function sendSMS(to, body) {
  if (twilioClient && process.env.TWILIO_FROM) {
    return twilioClient.messages.create({ body, from: process.env.TWILIO_FROM, to });
  } else {
    console.log("[MOCK SMS] to:", to, "body:", body);
    return Promise.resolve({ sid: "MOCK" });
  }
}

// compute endpoint
app.post("/compute", async (req, res) => {
  try {
    const { matrix, mode } = req.body;
    if (!matrix || !Array.isArray(matrix)) return res.status(400).json({ error: "matrix required" });

    if (mode === "encrypted") {
      const { result, steps } = await floydEncryptedSim(matrix, 0); // delay 0 for speed
      return res.json({ result, encryptedSteps: steps, mode: "encrypted" });
    } else {
      const { result, steps } = floydNormal(matrix);
      return res.json({ result, steps, mode: "normal" });
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// contacts register
app.post("/contacts/register", (req, res) => {
  const { name, phone } = req.body;
  if (!phone) return res.status(400).json({ error: "phone required" });
  CONTACTS.push({ name: name || "Unknown", phone });
  res.json({ ok: true, contacts: CONTACTS });
});

// view contacts
app.get("/contacts", (req, res) => {
  res.json(CONTACTS);
});

// send SOS alert to all registered contacts
app.post("/alert", async (req, res) => {
  try {
    const { sender, message, location } = req.body;
    if (!CONTACTS.length) return res.status(400).json({ error: "no contacts registered" });

    const body = `SOS from ${sender || "Unknown"}: ${message || "Emergency!"}` + (location ? ` Location: ${location}` : "");
    const results = [];
    for (const c of CONTACTS) {
      // send and gather results (Twilio or mock)
      // WARNING: if using real Twilio, ensure compliance and consent of recipients
      // For demo we simply log or perform Twilio send
      const r = await sendSMS(c.phone, body);
      results.push({ to: c.phone, status: r.sid ? "sent" : "unknown" });
    }
    res.json({ ok: true, sent: results });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log("Backend running on port", PORT);
});
