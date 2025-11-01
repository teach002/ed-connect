/**
 * =========================
 *  Ed Connect — Backend Server (v9.6 Stable Ultimate)
 *  ✅ All file types (PDF, DOCX, JPG, MP4, etc.)
 *  ✅ Correct raw URL handling
 *  ✅ SPA fallback fixed
 *  ✅ Exams + Submissions APIs intact
 * =========================
 */

import express from "express";
import multer from "multer";
import fs from "fs";
import path from "path";
import cors from "cors";
import dotenv from "dotenv";
import { v2 as cloudinary } from "cloudinary";

dotenv.config();
const app = express();
const PORT = process.env.PORT || 3000;
const __dirname = path.resolve();

/* ==============================
   📁 Local Data Folder
   ============================== */
const dataDir = path.join(__dirname, "data");
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

/* ==============================
   ⚙️ Middleware
   ============================== */
app.use(cors());
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

/* ==============================
   🧩 JSON Helpers
   ============================== */
function readJSON(file) {
  const f = path.join(dataDir, file);
  if (!fs.existsSync(f)) return [];
  try {
    return JSON.parse(fs.readFileSync(f, "utf8") || "[]");
  } catch {
    return [];
  }
}
function writeJSON(file, data) {
  fs.writeFileSync(path.join(dataDir, file), JSON.stringify(data, null, 2));
}

/* ==============================
   ☁️ Cloudinary Configuration
   ============================== */
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});
/* ==============================
   ☁️ Cloudinary Storage (preserve exact filename)
   ============================== */
import { CloudinaryStorage } from "multer-storage-cloudinary";

const storage = new CloudinaryStorage({
  cloudinary,
  params: async (req, file) => {
    const originalName = file.originalname;
    const ext = path.extname(originalName).replace(".", "").toLowerCase();
    const baseName = path.basename(originalName, path.extname(originalName));

    // ✅ Keep file name safe but identical visually
    const safeName = baseName
      .replace(/[^\w\s.-]/g, "")  // allow letters, numbers, spaces, dots, dashes
      .replace(/\s+/g, "_");      // replace spaces with underscores

    return {
      folder: "edconnect_uploads",
      public_id: safeName,          // exact base name (no random hash)
      format: ext,                  // keeps extension (.png, .pdf, etc.)
      resource_type: "auto",        // works for any file type
      use_filename: true,
      unique_filename: false,
      overwrite: true,
    };
  },
});

const upload = multer({ storage });

/* ==============================
   🧩 Helpers
   ============================== */
function safeBasename(name) {
  return String(name || "").replace(/\\/g, "/").split("/").pop();
}

function sanitizeFilename(name, { replaceSpaces = true } = {}) {
  if (!name) return "file";
  let base = safeBasename(name);
  base = base.replace(/[^a-zA-Z0-9\u00C0-\u024F._\-\s()]/g, "");
  base = base.trim();
  if (replaceSpaces) base = base.replace(/\s+/g, "_");
  return base || "file";
}

function determineResourceType(mimetype = "", ext = "") {
  const e = (ext || "").replace(/^\./, "").toLowerCase();
  if (!mimetype && e) {
    const map = {
      jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif",
      mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm",
      pdf: "application/pdf",
      doc: "application/msword",
      docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ppt: "application/vnd.ms-powerpoint",
      pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      xls: "application/vnd.ms-excel",
      xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      txt: "text/plain",
    };
    mimetype = map[e] || "";
  }

  if (!mimetype) return "raw";
  if (mimetype.startsWith("image/")) return "image";
  if (mimetype.startsWith("video/")) return "video";
  if (
    mimetype === "application/pdf" ||
    mimetype.includes("officedocument") ||
    mimetype === "application/msword" ||
    mimetype.includes("sheet") ||
    mimetype.includes("presentation") ||
    mimetype === "text/plain"
  )
    return "raw";

  return "raw";
}

/* ===============================================
   📤 Ed Connect Upload — FINAL VERIFIED (Fix for PDF rename + missing URLs)
   =============================================== */
app.post("/api/upload", upload.array("files"), async (req, res) => {
  try {
    if (!req.files?.length) {
      return res.status(400).json({ success: false, error: "No files uploaded" });
    }

    const uploaded = req.files.map((file) => {
      // Extract safe filename and extension
      const ext = path.extname(file.originalname).replace(".", "").toLowerCase();
      const base = path.basename(file.originalname, path.extname(file.originalname));

      // Cloudinary returns file.path as the Cloud URL
      const secureUrl =
        file.path?.startsWith("http") ? file.path :
        file.secure_url || file.url || "";

      // Public ID might appear as filename or public_id depending on lib
      const publicId =
        file.filename ||
        file.public_id ||
        `edconnect_uploads/${base}`;

      // Infer resource type (Cloudinary auto-classifies, but we align)
      let resourceType = "raw";
      if (["jpg", "jpeg", "png", "gif", "webp", "bmp", "svg"].includes(ext)) resourceType = "image";
      else if (["mp4", "mov", "avi", "mkv", "webm"].includes(ext)) resourceType = "video";

      return {
        name: `${base}.${ext}`,
        url: secureUrl,
        public_id: publicId,
        resource_type: resourceType,
        format: ext,
        size: file.size || 0,
        date: new Date().toISOString(),
      };
    });

    console.log("✅ Uploaded to Cloudinary (verified response):");
    console.log(JSON.stringify(uploaded, null, 2));

    res.json(uploaded);

  } catch (err) {
    console.error("🔥 Upload error:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ==============================
   📂 List Files
   ============================== */
app.get("/api/files", async (_, res) => {
  try {
    const [images, rawFiles, videos] = await Promise.all([
      cloudinary.api.resources({ type: "upload", resource_type: "image", prefix: "edconnect_uploads/", max_results: 100 }),
      cloudinary.api.resources({ type: "upload", resource_type: "raw", prefix: "edconnect_uploads/", max_results: 100 }),
      cloudinary.api.resources({ type: "upload", resource_type: "video", prefix: "edconnect_uploads/", max_results: 100 }),
    ]);

    const all = [...images.resources, ...rawFiles.resources, ...videos.resources];

   const files = all.map(f => {
  // ✅ Preserve correct extension
  const filename = f.original_filename || f.public_id.split("/").pop();
  const ext = f.format ? `.${f.format}` : ""; // only add if format exists
  return {
    name: `${filename}${ext}`,
    url: f.secure_url,
    public_id: f.public_id,
    type: f.resource_type,
    size: f.bytes,
    date: f.created_at,
  };
});

    res.json({ files });
  } catch (err) {
    console.error("❌ Cloudinary list error:", err);
    res.status(500).json({ error: "Failed to list files from Cloudinary" });
  }
});

/* ==============================
   🗑️ VERIFIED DELETE (Final – Handles RAW Extensions)
   ============================== */
app.delete("/api/delete/:publicId", async (req, res) => {
  try {
    let pid = decodeURIComponent(req.params.publicId || "").trim();
    if (!pid) return res.status(400).json({ success: false, error: "Missing public_id" });

    // Clean incoming ID
    pid = pid
      .replace(/^https?:\/\/[^/]+\/upload\//, "")
      .replace(/^v\d+\//, "")
      .replace(/^\/+|\/+$/g, "");
    if (!pid.startsWith("edconnect_uploads/")) pid = "edconnect_uploads/" + pid;

    console.log(`🗑️ Attempting delete → ${pid}`);

    // Try deleting without extension first
    const resourceTypes = ["image", "video", "raw"];
    const possibleExts = ["", ".pdf", ".docx", ".doc", ".pptx", ".xlsx", ".txt", ".zip"];
    let deletedType = null;
    let deletedId = null;

    for (const type of resourceTypes) {
      for (const ext of possibleExts) {
        const fullId = pid.endsWith(ext) ? pid : pid + ext;
        try {
          const result = await cloudinary.api.delete_resources([fullId], {
            type: "upload",
            resource_type: type,
            invalidate: true,
          });

          console.log(`🔍 Tried ${type} → ${fullId}:`, result);

          if (result.deleted && result.deleted[fullId] === "deleted") {
            console.log(`✅ Deleted from Cloudinary (${type}): ${fullId}`);
            deletedType = type;
            deletedId = fullId;
            break;
          }
        } catch (err) {
          console.warn(`⚠️ Error deleting as ${type} (${fullId}): ${err.message}`);
        }
      }
      if (deletedType) break;
    }

    if (!deletedType) {
      console.warn(`❌ File not found or cannot delete: ${pid}`);
      return res.status(404).json({
        success: false,
        error: "File not found in Cloudinary",
        pid,
      });
    }

    res.json({
      success: true,
      message: `✅ File deleted successfully (${deletedType})`,
      deletedId,
    });
  } catch (err) {
    console.error("🔥 Delete error:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});


/* ==============================
   🧩 Exams + Submissions + SPA fallback (unchanged)
   ============================== */
app.get("/api/exams", (_, res) => res.json(readJSON("exams.json")));
app.post("/api/exams", (req, res) => {
  const exams = readJSON("exams.json");
  exams.push(req.body);
  writeJSON("exams.json", exams);
  res.json(req.body);
});

// ✅ Update existing exam (Save Changes)
app.put("/api/exams/:id", (req, res) => {
  try {
    const exams = readJSON("exams.json");
    const idParam = req.params.id.trim();

    // 🧠 Find matching exam by string or number ID
    const idx = exams.findIndex((x) => String(x.id) === idParam);

    if (idx === -1) {
      console.warn(`❌ Exam not found for ID: ${idParam}`);
      return res.status(404).json({ error: "Exam not found" });
    }

    // ✅ Update record
    exams[idx] = req.body;
    writeJSON("exams.json", exams);

    console.log(`✅ Exam updated successfully: ${idParam}`);
    res.json({ success: true, exam: req.body });
  } catch (err) {
    console.error("🔥 PUT /api/exams error:", err);
    res.status(500).json({ error: "Failed to update exam" });
  }
});
// ✅ Delete exam by ID
app.delete("/api/exams/:id", (req, res) => {
  try {
    const id = String(req.params.id);
    const exams = readJSON("exams.json");
    const updated = exams.filter((e) => String(e.id) !== id);

    if (exams.length === updated.length) {
      console.warn(`❌ Exam not found for delete: ${id}`);
      return res.status(404).json({ success: false, error: "Exam not found" });
    }

    writeJSON("exams.json", updated);
    console.log(`🗑️ Exam deleted successfully: ${id}`);
    res.json({ success: true });
  } catch (err) {
    console.error("🔥 Delete exam error:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});


app.get("/api/submissions", (_, res) => res.json(readJSON("submissions.json")));
app.post("/api/submissions", (req, res) => {
  const subs = readJSON("submissions.json");
  subs.push(req.body);
  writeJSON("submissions.json", subs);
  res.json(req.body);
});

// ✅ Delete student submission by ID
app.delete("/api/submissions/:id", (req, res) => {
  try {
    const id = String(req.params.id);
    const subs = readJSON("submissions.json");
    const updated = subs.filter((s) => String(s.id) !== id);

    if (subs.length === updated.length) {
      console.warn(`❌ Submission not found for delete: ${id}`);
      return res.status(404).json({ success: false, error: "Submission not found" });
    }

    writeJSON("submissions.json", updated);
    console.log(`🗑️ Submission deleted successfully: ${id}`);
    res.json({ success: true });
  } catch (err) {
    console.error("🔥 Delete submission error:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});


app.get("*", (_, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

app.listen(PORT, () => console.log(`✅ Ed Connect backend v9.6 running on port ${PORT}`));
