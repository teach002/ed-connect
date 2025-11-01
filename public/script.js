/* =========================
   Ed Connect — Frontend v8.4 (fixed)
   Fully Functional Teacher + Student + Accessibility
   ========================= */

/* -------------------------
   Constants & Elements
   ------------------------- */
const FILES_KEY = 'ed:files',
  EXAMS_KEY = 'ed:exams',
  SUBS_KEY = 'ed:submissions',
  SETTINGS_KEY = 'ed:settings',
  TEACHER_AUTH_KEY = 'ed:teacherAuth';

const edChannel = new BroadcastChannel('edconnect-sync');

/* -------------------------
   Page Bindings
   ------------------------- */
const pages = {
  home: document.getElementById('homePage'),
  teacherLogin: document.getElementById('teacherLoginPage'),
  teacher: document.getElementById('teacherPage'),
  student: document.getElementById('studentPage'),
  about: document.getElementById('aboutPage'),
  contact: document.getElementById('contactPage'),
};

const navButtons = {
  home: document.getElementById('navHome'),
  teacher: document.getElementById('navTeacher'),
  student: document.getElementById('navStudent'),
  about: document.getElementById('navAbout'),
  contact: document.getElementById('navContact'),
};

/* -------------------------
   🧭 Navigation Control
   ------------------------- */
function setActiveNav(name) {
  Object.values(navButtons).forEach((b) => b?.classList.remove('active'));
  navButtons[name]?.classList.add('active');
}

function showPage(name) {
  // Hide all pages first
  Object.values(pages).forEach((p) => p?.classList.remove('active'));
  setActiveNav(name);

  // 🧑‍🏫 Teacher Page
  if (name === 'teacher') {
    if (localStorage.getItem(TEACHER_AUTH_KEY) === 'true') {
      pages.teacherLogin?.classList.remove('active');
      pages.teacher?.classList.add('active');

      // ✅ Render everything for teacher
      renderExamsList();
      renderSubmissions();
      renderTeacherFiles();
    } else {
      pages.teacherLogin?.classList.add('active');
    }
    return;
  }

  // 🎓 Student Page — ensure dropdown loads AFTER visible
  if (name === 'student') {
    pages.student?.classList.add('active');
    setTimeout(() => {
      renderAvailableExams();
      renderStudentFiles();
    }, 300); // wait a bit for DOM
    return;
  }

  // 🏠 Other Pages
  pages[name]?.classList.add('active');

  // Reset scroll position
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* -------------------------
   🔗 Navigation Buttons
   ------------------------- */
document.getElementById('goTeacher')?.addEventListener('click', () => showPage('teacher'));
document.getElementById('goStudent')?.addEventListener('click', () => showPage('student'));
navButtons.home?.addEventListener('click', () => showPage('home'));
navButtons.teacher?.addEventListener('click', () => showPage('teacher'));
navButtons.student?.addEventListener('click', () => showPage('student'));
navButtons.about?.addEventListener('click', () => showPage('about'));
navButtons.contact?.addEventListener('click', () => showPage('contact'));

/* -------------------------
   🧠 Confirm Modal
   ------------------------- */
function showConfirm(message, title = "Please Confirm") {
  return new Promise((resolve) => {
    const modal = document.getElementById("confirmModal");
    if (!modal) return resolve(confirm(message)); // fallback
    const titleEl = document.getElementById("confirmTitle");
    const msgEl = document.getElementById("confirmMessage");
    const yesBtn = document.getElementById("confirmYes");
    const noBtn = document.getElementById("confirmNo");

    titleEl.textContent = title;
    msgEl.textContent = message;
    modal.classList.add("show");

    const cleanup = () => modal.classList.remove("show");

    yesBtn.onclick = () => { cleanup(); resolve(true); };
    noBtn.onclick = () => { cleanup(); resolve(false); };

    modal.onclick = (e) => { if (e.target === modal) { cleanup(); resolve(false); } };
  });
}

/* -------------------------
   ✅ Notification Helper (single, robust)
   ------------------------- */
function showBanner(message, ok = true) {
  let banner = document.getElementById('uploadBanner');

  // if no banner exists, create one inside the upload area (or body fallback)
  if (!banner) {
    const uploadSection = document.querySelector('.upload-area') || document.body;
    banner = document.createElement('div');
    banner.id = 'uploadBanner';
    banner.style.marginTop = '10px';
    banner.style.padding = '10px 15px';
    banner.style.borderRadius = '6px';
    banner.style.fontSize = '15px';
    banner.style.fontWeight = '500';
    banner.style.textAlign = 'center';
    banner.style.boxShadow = '0 1px 4px rgba(0,0,0,0.1)';
    uploadSection.appendChild(banner);
  }

  banner.style.display = 'block';
  banner.style.background = ok ? '#c8e6c9' : '#ffcdd2';
  banner.style.color = ok ? '#1b5e20' : '#b71c1c';
  banner.textContent = message;

  // auto-hide after 3 seconds
  clearTimeout(banner._hideTimeout);
  banner._hideTimeout = setTimeout(() => {
    banner.style.display = 'none';
  }, 3000);
}

/* -------------------------
   🧾 Teacher Login
   ------------------------- */
const VALID_USERNAME = 'teacher';
const VALID_PASSWORD = 'THS2025DMC';

const teacherLoginForm = document.getElementById('teacherLoginForm');
const loginFeedback = document.getElementById('loginFeedback');
const logoutBtn = document.getElementById('logoutBtn');

teacherLoginForm?.addEventListener('submit', (e) => {
  e.preventDefault();
  const user = document.getElementById('teacherUsername').value.trim();
  const pass = document.getElementById('teacherPassword').value.trim();

  if (user === VALID_USERNAME && pass === VALID_PASSWORD) {
    localStorage.setItem(TEACHER_AUTH_KEY, 'true');
    loginFeedback.textContent = '✅ Login successful!';
    setTimeout(() => showPage('teacher'), 600);
  } else {
    loginFeedback.textContent = '❌ Invalid credentials';
  }
});

logoutBtn?.addEventListener('click', () => {
  if (confirm('Logout from Teacher Portal?')) {
    localStorage.removeItem(TEACHER_AUTH_KEY);
    showPage('teacher');
  }
});

/* -------------------------
   📁 Upload Learning Materials (with Moving Progress Bar)
   ------------------------- */
const fileInput = document.getElementById("fileInput");
const pickFiles = document.getElementById("pickFiles");
const startUpload = document.getElementById("startUpload");
const clearUploads = document.getElementById("clearUploads");
const demoProg = document.getElementById("demoProg");

// 🟢 File list display (safe append)
let fileListEl = document.getElementById("selectedFiles");
if (!fileListEl) {
  fileListEl = document.createElement("ul");
  fileListEl.id = "selectedFiles";
  fileListEl.style.marginTop = "10px";
  fileListEl.style.listStyle = "disc";
  fileListEl.style.paddingLeft = "25px";
  fileInput?.parentNode?.appendChild(fileListEl);
}

// Progress bar (safe insertion)
let progressBar = document.getElementById("uploadProgressBar");
if (!progressBar) {
  progressBar = document.createElement("div");
  progressBar.id = "uploadProgressBar";
  progressBar.style.height = "8px";
  progressBar.style.width = "0%";
  progressBar.style.background = "#1565c0";
  progressBar.style.borderRadius = "4px";
  progressBar.style.marginTop = "6px";
  progressBar.style.transition = "width 0.2s ease-in-out";
  if (demoProg?.parentNode) demoProg.parentNode.insertBefore(progressBar, demoProg.nextSibling);
}

// 🟡 Choose Files
pickFiles?.addEventListener("click", () => fileInput?.click());

// 🟢 Display file names after import
fileInput?.addEventListener("change", () => {
  fileListEl.innerHTML = "";
  if (!fileInput.files || fileInput.files.length === 0) {
    fileListEl.innerHTML = "<li style='color:#999'>No files selected.</li>";
    return;
  }
  [...fileInput.files].forEach((f) => {
    const li = document.createElement("li");
    li.textContent = `${f.name} (${(f.size / 1024).toFixed(1)} KB)`;
    li.style.fontSize = "14px";
    fileListEl.appendChild(li);
  });
  showBanner("📂 Files ready for upload.", true);
});

// 🟢 Upload Files (XHR with progress)
startUpload?.addEventListener("click", () => {
  if (!fileInput?.files || fileInput.files.length === 0) {
    alert("Please select at least one file.");
    return;
  }

  const formData = new FormData();
  for (const file of fileInput.files) formData.append("files", file);

  const xhr = new XMLHttpRequest();
  xhr.open("POST", "/api/upload", true);

  if (demoProg) demoProg.textContent = "⏳ Uploading...";
  progressBar.style.width = "0%";

  xhr.upload.onprogress = (event) => {
    if (event.lengthComputable) {
      const percent = Math.round((event.loaded / event.total) * 100);
      progressBar.style.width = percent + "%";
      if (demoProg) demoProg.textContent = `Uploading... ${percent}%`;
    }
  };

  xhr.onload = async () => {
    if (xhr.status >= 200 && xhr.status < 300) {
      showBanner("✅ Upload complete!", true);
      if (demoProg) demoProg.textContent = "✅ Done";
      progressBar.style.width = "100%";

      setTimeout(async () => {
        // Reset after upload
        fileInput.value = "";
        fileListEl.innerHTML = "";
        progressBar.style.width = "0%";
        if (demoProg) demoProg.textContent = "";
        // refresh lists
        await renderTeacherFiles();
      }, 900);
    } else {
      showBanner("❌ Upload failed. Try again.", false);
      if (demoProg) demoProg.textContent = "❌ Upload failed.";
      progressBar.style.width = "0%";
      console.error('Upload response:', xhr.status, xhr.responseText);
    }
  };

  xhr.onerror = () => {
    showBanner("⚠️ Network error during upload.", false);
    if (demoProg) demoProg.textContent = "⚠️ Error.";
    progressBar.style.width = "0%";
  };

  xhr.send(formData);
});

// 🔴 Clear all
clearUploads?.addEventListener("click", () => {
  if (fileInput) fileInput.value = "";
  if (fileListEl) fileListEl.innerHTML = "";
  progressBar.style.width = "0%";
  if (demoProg) demoProg.textContent = "";
  showBanner("🗑️ Cleared file selection.", true);
});

/* -------------------------
   Helper: display-friendly file name
   Prefer fields in this order (if present):
     - file.name (from backend)
     - file.original_filename
     - file.filename
     - last segment of public_id + extension extracted from url
*/
function getDisplayName(file) {
  if (!file) return 'Unnamed File';
  // prefer file.name (maybe set by backend)
  if (file.name && String(file.name).trim()) return decodeURIComponent(String(file.name));
  if (file.original_filename && String(file.original_filename).trim()) return decodeURIComponent(String(file.original_filename));
  if (file.filename && String(file.filename).trim()) return decodeURIComponent(String(file.filename));

  // fallback: use last segment of public_id
  if (file.public_id) {
    const seg = String(file.public_id).split('/').pop();
    if (seg) {
      // try to get extension from url if present
      if (file.url) {
        const m = String(file.url).match(/\.([0-9a-zA-Z]+)(?:\?|$)/);
        return m ? `${seg}.${m[1]}` : seg;
      }
      return seg;
    }
  }

  // final fallback: try parse from url
  if (file.url) {
    try {
      const u = new URL(file.url);
      const parts = u.pathname.split('/');
      const last = parts.pop() || parts.pop();
      return last || 'Unnamed File';
    } catch {
      return String(file.url).split('/').pop() || 'Unnamed File';
    }
  }

  return 'Unnamed File';
}

/* -------------------------
   📂 Display Uploaded Files (Teacher + Sync to Student)
   - robustly handles responses that are either:
     a) an array of file objects (server returns JSON array)
     b) { files: [...] } (server wraps)
*/
async function renderTeacherFiles() {
  const container = document.getElementById("teacherCards");
  if (!container) return;
  container.innerHTML = "<p>Loading files...</p>";

  try {
    const res = await fetch("/api/files");
    const data = await res.json();

    // server might return [] or { files: [...] } - handle both
    const files = Array.isArray(data) ? data : (Array.isArray(data.files) ? data.files : []);

    if (!files.length) {
      container.innerHTML = "<p>No uploaded files yet.</p>";
      localStorage.setItem(FILES_KEY, JSON.stringify([]));
      renderStudentFiles();
      return;
    }

    // save for student view
    localStorage.setItem(FILES_KEY, JSON.stringify(files));
    container.innerHTML = "";

    files.forEach((file) => {
      const fileName = getDisplayName(file);
      const fileSize = (Number(file.size || file.bytes || 0) / 1024).toFixed(1);
      const fileDate = file.date ? new Date(file.date).toLocaleString() : (file.created_at ? new Date(file.created_at).toLocaleString() : '');

      const card = document.createElement("div");
      card.className = "card";
      card.dataset.type = (file.resource_type || file.format || file.type || "other");

      card.innerHTML = `
        <div>
          <strong>${fileName}</strong><br>
          <small>${fileSize} KB</small><br>
          <small>${fileDate}</small>
        </div>
        <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;">
          <a href="${file.url || file.secure_url || file.path || '#'}" target="_blank" class="btn">📂 View</a>
          <a href="${(file.url || file.secure_url || file.path || '#').replace('/upload/', '/upload/fl_attachment/')}" download class="btn">⬇️ Download</a>
          <button class="btn del" data-id="${file.public_id || ''}">🗑️ Delete</button>
        </div>
      `;

const delBtn = card.querySelector(".del");
delBtn.onclick = async () => {
  if (!confirm(`🗑️ Delete ${fileName}?`)) return;

  // ✅ Find correct Cloudinary public_id
  let pid = file.public_id || file.publicId || "";
  if (!pid && file.url) {
    try {
      // Extract the part after /upload/ and before the extension
      const parts = file.url.split("/upload/");
      if (parts[1]) {
        pid = parts[1].split(".")[0];
      }
    } catch (e) {
      console.warn("⚠️ Could not parse public_id from URL:", file.url);
    }
  }

  if (!pid) {
    showBanner("⚠️ Could not determine file ID for deletion.", false);
    return;
  }

  try {
    console.log("🗑️ Requesting delete:", pid);
    const res = await fetch(`/api/delete/${encodeURIComponent(pid)}`, { method: "DELETE" });
    const data = await res.json();

    if (!res.ok || !data.success) {
      console.error("❌ Delete failed:", data.error);
      showBanner("⚠️ Failed to delete file. Check server logs.", false);
      return;
    }

    showBanner("✅ File deleted successfully.", true);

    // 🧹 Remove card instantly without reload
    card.remove();

    // Sync with student view
    renderStudentFiles();

  } catch (err) {
    console.error("🔥 Delete error:", err);
    showBanner("⚠️ Network or server error during delete.", false);
  }
};

      container.appendChild(card);
    });

     // refresh student side after update
    renderStudentFiles();

    // ✅ Enable search & category filtering
    setupFileFilters();

  } catch (err) {
    console.error("❌ Failed to load files:", err);
    container.innerHTML = "<p>Error loading files.</p>";
  }
}


/* -------------------------
   🎓 Display Files for Students
   ------------------------- */
async function renderStudentFiles() {
  const container = document.getElementById("studentCards");
  if (!container) return;
  container.innerHTML = "<p>Loading materials...</p>";

  try {
    // load from cache first
    const cached = JSON.parse(localStorage.getItem(FILES_KEY) || "[]");
    let files = Array.isArray(cached) ? cached : [];

    // fetch fresh if cache empty
    if (!files.length) {
      const res = await fetch("/api/files");
      const data = await res.json();
      files = Array.isArray(data) ? data : (Array.isArray(data.files) ? data.files : []);
      localStorage.setItem(FILES_KEY, JSON.stringify(files));
    }

    if (!files.length) {
      container.innerHTML = "<p>No materials available yet.</p>";
      return;
    }

    container.innerHTML = "";

    files.forEach((file) => {
      const fileName = getDisplayName(file);
      const fileSize = (Number(file.size || file.bytes || 0) / 1024).toFixed(1);
      const fileDate = file.date ? new Date(file.date).toLocaleString() : (file.created_at ? new Date(file.created_at).toLocaleString() : '');

      const card = document.createElement("div");
      card.className = "card";
      card.dataset.type = (file.resource_type || file.format || file.type || "other");

      card.innerHTML = `
        <div>
          <strong>${fileName}</strong><br>
          <small>${fileSize} KB</small><br>
          <small>${fileDate}</small>
        </div>
        <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;">
          <a href="${file.url || file.secure_url || file.path || '#'}" target="_blank" class="btn">📂 View</a>
          <a href="${(file.url || file.secure_url || file.path || '#').replace('/upload/', '/upload/fl_attachment/')}" download class="btn">⬇️ Download</a>
        </div>
      `;

      container.appendChild(card);
    });

// ✅ Enable search & category filtering
    setupFileFilters();

  } catch (err) {
    console.error("❌ Failed to load student materials:", err);
    container.innerHTML = "<p>Error loading files.</p>";
  }
}

/* -------------------------
   🧩 Question Builder (Fixed + Editable + Synced)
   ------------------------- */
const examTitle = document.getElementById('examTitle');
const examTimer = document.getElementById('examTimer');
const questionsList = document.getElementById('questionsList');
const addMCQ = document.getElementById('addMCQ');
const addTF = document.getElementById('addTF');
const addID = document.getElementById('addID');
const addEssay = document.getElementById('addEssay');
const addMath = document.getElementById('addMath');
const saveExamBtn = document.getElementById('saveExam');

function addQuestionRow(type, existing = null) {
  const row = document.createElement('div');
  row.className = 'q-row';
  row.dataset.qtype = type;

  // header + remove
  row.innerHTML = `<strong>${type}</strong> <button class="btn remove">Remove</button>`;
  row.querySelector('.remove').onclick = () => row.remove();

  // question prompt
  const ta = document.createElement('textarea');
  ta.placeholder = 'Question';
  ta.value = existing?.prompt || '';
  row.appendChild(ta);

  /* Multiple Choice */
  if (type === 'Multiple Choice') {
    const inputs = [];
    ['A', 'B', 'C', 'D'].forEach((l, idx) => {
      const i = document.createElement('input');
      i.placeholder = `Option ${l}`;
      i.value = existing?.options?.[idx] || '';
      row.appendChild(i);
      inputs.push(i);
    });

    // dropdown
    const s = document.createElement('select');
    s.className = 'answer-select';
    ['A', 'B', 'C', 'D'].forEach((l, idx) => {
      const o = document.createElement('option');
      o.value = existing?.options?.[idx] || '';
      o.textContent = existing?.options?.[idx]
        ? `Answer: ${l} — ${existing.options[idx]}`
        : `Answer: ${l}`;
      if (existing?.answer && existing.answer === existing.options?.[idx]) {
        o.selected = true;
      }
      s.appendChild(o);
    });

    // auto-sync options ↔ dropdown
    row.addEventListener('input', () => {
      const opts = inputs.map((i) => i.value.trim());
      const optionsEls = s.querySelectorAll('option');
      optionsEls.forEach((optEl, k) => {
        optEl.value = opts[k] || '';
        optEl.textContent = opts[k]
          ? `Answer: ${['A','B','C','D'][k]} — ${opts[k]}`
          : `Answer: ${['A','B','C','D'][k]}`;
      });
    });

    row.appendChild(s);
  }

  /* True/False */
  else if (type === 'True/False') {
    const s = document.createElement('select');
    s.innerHTML = `
      <option value="true">True</option>
      <option value="false">False</option>`;
    s.value = existing?.answer?.toLowerCase() || 'true';
    row.appendChild(s);
  }

  /* Identification / Math */
  else if (type === 'Identification' || type === 'Math Problem') {
    const i = document.createElement('input');
    i.placeholder = 'Answer';
    i.value = existing?.answer || '';
    row.appendChild(i);
  }

  /* Essay */
  else if (type === 'Essay') {
    const t = document.createElement('textarea');
    t.placeholder = 'Essay (to be graded manually)';
    t.value = existing?.answer || '';
    row.appendChild(t);
  }

  questionsList.appendChild(row);
}

/* Add question buttons */
addMCQ?.addEventListener('click', () => addQuestionRow('Multiple Choice'));
addTF?.addEventListener('click', () => addQuestionRow('True/False'));
addID?.addEventListener('click', () => addQuestionRow('Identification'));
addEssay?.addEventListener('click', () => addQuestionRow('Essay'));
addMath?.addEventListener('click', () => addQuestionRow('Math Problem'));

/* -------------------------
   💾 Save Exam (bug-free, synced)
   ------------------------- */
saveExamBtn?.addEventListener('click', async function () {
  const title = examTitle.value.trim();
  if (!title) return alert('Enter exam title');
  const timer = parseInt(examTimer.value) || 60;

  const qs = [...questionsList.children]
    .filter((r) => r.classList.contains('q-row'))
    .map((r) => {
      const type = r.dataset.qtype;
      const prompt = r.querySelector('textarea')?.value?.trim() || '';
      const inputs = [...r.querySelectorAll('input')];
      let options = [];
      let answer = '';

      if (type === 'Multiple Choice') {
        options = inputs.map((i) => i.value.trim());
        answer = r.querySelector('select')?.value || '';
      } else if (type === 'True/False') {
        answer = r.querySelector('select')?.value || '';
      } else if (type === 'Identification' || type === 'Math Problem') {
        answer = inputs[0]?.value?.trim() || '';
      } else if (type === 'Essay') {
        answer = '';
      }

      return { type, prompt, options, answer };
    });

  const exam = {
    id: Date.now(),
    title,
    timerSeconds: timer,
    created: new Date().toISOString(),
    questions: qs,
  };

  try {
    await fetch('/api/exams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(exam),
    });

    alert('✅ Exam saved successfully!');
    examTitle.value = '';
    examTimer.value = '';
    questionsList.innerHTML = '';
    renderExamsList();
    edChannel.postMessage({ type: 'exam-updated' });
  } catch (err) {
    console.error('🔥 Save exam error:', err);
    alert('❌ Failed to save exam. Check console.');
  }
});

/* -------------------------
   📋 Render & Edit Exams
   ------------------------- */
async function renderExamsList() {
  try {
    const res = await fetch('/api/exams');
    const exams = await res.json();
    const list = document.getElementById('examsList');
    if (!list) return;
    list.innerHTML = '';

    (exams || []).slice().reverse().forEach((e) => {
      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = `
        <strong>${e.title}</strong><br>
        <small>${new Date(e.created).toLocaleString()}</small>
        <div style="margin-top:8px;">
          <button class="btn view">👁️ View</button>
          <button class="btn edit">✏️ Edit</button>
          <button class="btn del">🗑️ Delete</button>
        </div>`;

      /* 👁️ VIEW */
      card.querySelector('.view').onclick = () => {
        const html = `
        <html>
        <head>
          <title>${e.title} — Exam Overview</title>
          <script src="https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js"></script>
          <style>
            body { font-family: 'Segoe UI', Arial, sans-serif; padding: 60px; background: #fff; color: #222; line-height: 1.6; position: relative; }
            body::before { content: ""; background: url('assets/logo-deped.png') no-repeat center center; background-size: 400px; opacity: 0.08; position: fixed; inset: 0; z-index: 0; }
            .header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 25px; border-bottom: 3px solid #1565c0; padding-bottom: 10px; z-index: 2; position: relative; }
            .header img { height: 70px; }
            .school-info { text-align: center; flex-grow: 1; }
            .school-info h1 { margin: 0; font-size: 20px; color: #0d47a1; }
            .school-info h2 { margin: 3px 0; font-size: 18px; color: #1565c0; }
            .school-info small { color: #555; }
            .question { margin-bottom: 16px; z-index: 2; position: relative; }
            .options { margin-left: 25px; list-style: upper-alpha; }
            .options li { margin: 3px 0; }
            .correct { color: green; font-weight: bold; }
            .footer { text-align: center; margin-top: 40px; font-size: 13px; color: #555; border-top: 2px solid #ccc; padding-top: 8px; position: relative; z-index: 2; }
            button { display: inline-block; margin: 20px 10px; background: #1565c0; color: white; border: none; padding: 10px 18px; border-radius: 5px; font-size: 14px; cursor: pointer; position: relative; z-index: 2; }
            button:hover { background: #0d47a1; }
            @media print { button { display: none; } }
          </style>
        </head>
        <body>
          <div id="examContent">
            <div class="header">
              <img src="assets/logo-talipapa.png">
              <div class="school-info">
                <h1>Republic of the Philippines</h1>
                <h2>Department of Education — Talipapa High School</h2>
                <small>“A Bridge That Empowers Every Learner.”</small>
              </div>
              <img src="assets/logo.png">
            </div>

            <h3 style="text-align:center;">${e.title}</h3><hr>
            ${e.questions.map((q, i) => `
              <div class="question">
                <b>Q${i + 1} (${q.type}):</b> ${q.prompt}<br>
                ${q.type === 'Multiple Choice' && q.options?.length ?
                  `<ul class="options">${q.options.map(opt => `<li class="${opt.trim().toLowerCase() === q.answer?.trim().toLowerCase() ? 'correct' : ''}">${opt}</li>`).join('')}</ul>` : ''}
                <b>✅ Correct Answer:</b> ${q.answer || '<i>No answer provided</i>'}
              </div>
            `).join('')}
            <hr>
            <div class="footer">© ${new Date().getFullYear()} Department of Education — Talipapa High School | Ed Connect</div>
          </div>
          <div style="text-align:center;">
            <button onclick="window.print()">🖨️ Print / Save as PDF</button>
            <button id="downloadBtn">📥 Download PDF</button>
          </div>
          <script>
            document.getElementById('downloadBtn').addEventListener('click', () => {
              const element = document.getElementById('examContent');
              const opt = { margin: 0.5, filename: '${e.title.replace(/\s+/g, "_")}_Exam.pdf', image: { type: 'jpeg', quality: 0.98 }, html2canvas: { scale: 2 }, jsPDF: { unit: 'in', format: 'a4', orientation: 'portrait' } };
              html2pdf().set(opt).from(element).save();
            });
          </script>
        </body></html>`;
        const w = window.open('', '_blank');
        w.document.write(html);
        w.document.close();
      };

      /* ✏️ EDIT */
      card.querySelector('.edit').onclick = async () => {
        examTitle.value = e.title;
        examTimer.value = e.timerSeconds;
        questionsList.innerHTML = '';
        e.questions.forEach((q) => {
          const row = document.createElement('div');
          row.className = 'q-row';
          row.dataset.qtype = q.type;
          row.innerHTML = `<strong>${q.type}</strong> <button class="btn remove">Remove</button>`;
          row.querySelector('.remove').onclick = () => row.remove();

          const ta = document.createElement('textarea');
          ta.value = q.prompt;
          row.appendChild(ta);

          if (q.type === 'Multiple Choice') {
            q.options.forEach((opt) => {
              const input = document.createElement('input');
              input.value = opt;
              row.appendChild(input);
            });
            const select = document.createElement('select');
            q.options.forEach((opt) => {
              const optEl = document.createElement('option');
              optEl.value = opt;
              optEl.textContent = 'Answer: ' + opt;
              if (opt === q.answer) optEl.selected = true;
              select.appendChild(optEl);
            });
            row.appendChild(select);
          } else if (q.type === 'True/False') {
            const select = document.createElement('select');
            select.innerHTML = `
              <option value="true" ${q.answer === 'true' ? 'selected' : ''}>True</option>
              <option value="false" ${q.answer === 'false' ? 'selected' : ''}>False</option>`;
            row.appendChild(select);
          } else if (q.type === 'Identification' || q.type === 'Math Problem') {
            const input = document.createElement('input');
            input.value = q.answer || '';
            row.appendChild(input);
          } else if (q.type === 'Essay') {
            const t = document.createElement('textarea');
            t.value = q.answer || '';
            row.appendChild(t);
          }

          questionsList.appendChild(row);
        });

        const saveChangesBtn = document.createElement('button');
        saveChangesBtn.textContent = '💾 Save Changes';
        saveChangesBtn.className = 'btn';
        saveChangesBtn.style.marginTop = '12px';
        questionsList.appendChild(saveChangesBtn);

        saveChangesBtn.onclick = async () => {
          const updated = {
            ...e,
            id: e.id,
            title: examTitle.value.trim(),
            timerSeconds: parseInt(examTimer.value) || 60,
            questions: [...questionsList.children]
              .filter((r) => r.classList.contains('q-row'))
              .map((r) => {
                const type = r.dataset.qtype;
                const prompt = r.querySelector('textarea')?.value.trim() || '';
                const inputs = [...r.querySelectorAll('input')];
                let options = [];
                let answer = '';

                if (type === 'Multiple Choice') {
                  options = inputs.map((i) => i.value.trim());
                  answer = r.querySelector('select')?.value || '';
                } else if (type === 'True/False') {
                  answer = r.querySelector('select')?.value || '';
                } else if (type === 'Identification' || type === 'Math Problem') {
                  answer = inputs[0]?.value?.trim() || '';
                }

                return { type, prompt, options, answer };
              }),
            created: e.created || new Date().toISOString(),
          };

          try {
            const res = await fetch(`/api/exams/${e.id}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(updated),
            });
            const data = await res.json();
            if (!data.success) throw new Error('Server error');
            showBanner('✅ Exam updated successfully!');
            examTitle.value = '';
            examTimer.value = '';
            questionsList.innerHTML = '';
            await renderExamsList();
            edChannel.postMessage({ type: 'exam-updated' });
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } catch (err) {
            console.error('🔥 Save Changes Error:', err);
            alert('❌ Failed to save changes. Check console.');
          }
        };
      };

      /* 🗑️ DELETE */
      card.querySelector('.del').onclick = async () => {
        if (await showConfirm('Delete this exam?', 'Confirm Delete')) {
          await fetch('/api/exams/' + e.id, { method: 'DELETE' });
          renderExamsList();
          edChannel.postMessage({ type: 'exam-updated' });
        }
      };

      list.appendChild(card);
    });
  } catch (err) {
    console.error('⚠️ Failed to render exams:', err);
  }
}

/* -------------------------
   🎓 Student: Available Exams
   ------------------------- */
async function renderAvailableExams() {
  try {
    const res = await fetch('/api/exams');
    const exams = await res.json();
    const dropdown = document.getElementById('availableExams');
    if (!dropdown) return;
    dropdown.innerHTML = '<option value="">Select Exam</option>';
    if (!exams || !exams.length) {
      const opt = document.createElement('option');
      opt.textContent = '⚠️ No exams available yet.';
      opt.disabled = true;
      dropdown.appendChild(opt);
      return;
    }
    exams.forEach((exam) => {
      const opt = document.createElement('option');
      opt.value = exam.id;
      opt.textContent = exam.title;
      dropdown.appendChild(opt);
    });
    console.log('✅ Exams fetched for student:', exams);
  } catch (err) {
    console.error('⚠️ Failed to load exams:', err);
  }
}

/* -------------------------
   🧠 Student: Take Exam + Timer + Submit
   ------------------------- */
document.getElementById('startExam')?.addEventListener('click', async () => {
  const studentName = document.getElementById('studentName')?.value.trim();
  const examId = document.getElementById('availableExams')?.value;

  if (!studentName) return alert('⚠️ Please enter your name.');
  if (!examId) return alert('⚠️ Please select an exam.');

  try {
    const res = await fetch('/api/exams');
    const exams = await res.json();
    const exam = (exams || []).find((e) => String(e.id) === String(examId));

    if (!exam) return alert('⚠️ Exam not found.');

    const area = document.getElementById('examArea');
    const timerDisplay = document.getElementById('examTimerDisplay');
    if (!area) return alert('❌ Missing #examArea element.');

    area.style.display = 'block';
    area.innerHTML = `
      <h3>🧩 ${exam.title}</h3>
      <p><b>Student:</b> ${studentName}</p>
      <hr>
      <form id="examForm"></form>
      <button id="submitExam" class="btn">Submit Answers</button>
    `;

    const form = document.getElementById('examForm');

    // 🧩 Build questions
    exam.questions.forEach((q, i) => {
      const block = document.createElement('div');
      block.className = 'q-block';
      block.style.marginBottom = '12px';
      let inputHTML = '';

      if (q.type === 'Multiple Choice') {
        inputHTML = q.options
          .map((opt) => `<label><input type="radio" name="q${i}" value="${opt}"> ${opt}</label><br>`)
          .join('');
      } else if (q.type === 'True/False') {
        inputHTML = `
          <label><input type="radio" name="q${i}" value="true"> True</label><br>
          <label><input type="radio" name="q${i}" value="false"> False</label>`;
      } else if (q.type === 'Identification' || q.type === 'Math Problem') {
        inputHTML = `<input type="text" name="q${i}" placeholder="Your answer" style="width:100%;padding:6px;">`;
      } else if (q.type === 'Essay') {
        inputHTML = `<textarea name="q${i}" placeholder="Write your essay answer..." style="width:100%;height:80px;"></textarea>`;
      }

      block.innerHTML = `<b>Q${i + 1} (${q.type}):</b> ${q.prompt}<br>${inputHTML}`;
      form.appendChild(block);
    });

    // 🕒 Start timer
    let remaining = parseInt(exam.timerSeconds) || 60;
    if (timerDisplay) timerDisplay.textContent = `⏳ Time left: ${remaining}s`;

    const timer = setInterval(() => {
      remaining--;
      if (timerDisplay) timerDisplay.textContent = `⏳ Time left: ${remaining}s`;
      if (remaining <= 0) {
        clearInterval(timer);
        alert('⏰ Time is up! Auto-submitting your answers.');
        submitExam();
      }
    }, 1000);

    // 💾 Handle submission
    const submitExam = async () => {
      clearInterval(timer);

      const answers = exam.questions.map((q, i) => {
        const el = form.querySelector(`[name="q${i}"]:checked`) || form.querySelector(`[name="q${i}"]`);
        return { question: q.prompt, answer: el?.value?.trim() || '' };
      });

      const submission = {
        id: Date.now(),
        student: studentName,
        examId: exam.id,
        title: exam.title,
        date: new Date().toISOString(),
        answers,
      };

      try {
        await fetch('/api/submissions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(submission),
        });

        area.innerHTML = `<h3>🎉 Thank you, ${studentName}!</h3><p>Your exam has been submitted successfully.</p>`;
        if (timerDisplay) timerDisplay.textContent = '';
        edChannel.postMessage({ type: 'submission-updated' });
      } catch (err) {
        console.error('🔥 Submission error:', err);
        alert('❌ Failed to submit exam.');
      }
    };

    document.getElementById('submitExam').onclick = submitExam;
  } catch (err) {
    console.error('⚠️ Start Exam Error:', err);
    alert('❌ Failed to start exam. See console for details.');
  }
});

/* -------------------------
   🧾 Render Student Submissions (Teacher)
   ------------------------- */
async function renderSubmissions() {
  const submissionsList = document.getElementById('submissionsList');
  if (!submissionsList) return;

  submissionsList.innerHTML = '<div>Loading submissions...</div>';

  try {
    const [subsRes, examsRes] = await Promise.all([fetch('/api/submissions'), fetch('/api/exams')]);
    const subs = await subsRes.json();
    const exams = await examsRes.json();

    if (!subs || !subs.length) {
      submissionsList.innerHTML = '<div>No submissions yet.</div>';
      return;
    }

    submissionsList.innerHTML = '';
    subs.sort((a, b) => new Date(b.date) - new Date(a.date));

    subs.forEach((sub) => {
      const exam = (exams || []).find((e) => String(e.id) === String(sub.examId));
      const total = exam ? exam.questions.length : 0;
      let correctCount = 0;

      if (exam) {
        correctCount = sub.answers.reduce((acc, a, i) => {
          const q = exam.questions[i];
          if (!q) return acc;
          if (['Multiple Choice', 'True/False', 'Identification', 'Math Problem'].includes(q.type) &&
            q.answer?.trim().toLowerCase() === a.answer?.trim().toLowerCase()) return acc + 1;
          return acc;
        }, 0);
      }

      const percent = exam ? Math.round((correctCount / total) * 100) : 0;
      const scoreText = exam ? `${correctCount}/${total} (${percent}%)` : 'N/A';

      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div>
            <strong>${sub.student}</strong><br>
            <small>${sub.title}</small><br>
            <small>${new Date(sub.date).toLocaleString()}</small>
          </div>
          <div style="text-align:right;">
            <b style="color:${percent >= 75 ? 'green' : 'crimson'}">${scoreText}</b>
          </div>
        </div>
        <hr>
        <button class="btn view">👁️ View Answers</button>
        <button class="btn del">🗑️ Delete</button>
      `;

// 👁️ View full answers
card.querySelector('.view').onclick = () => {
  if (!exam) return alert('Exam data not found.');

  // 🧮 Compute score
  const total = exam.questions.length;
  let correctCount = 0;
  sub.answers.forEach((a, i) => {
    const q = exam.questions[i];
    if (!q) return;
    if (
      ['Multiple Choice', 'True/False', 'Identification', 'Math Problem'].includes(q.type) &&
      q.answer?.trim()?.toLowerCase() === a.answer?.trim()?.toLowerCase()
    ) {
      correctCount++;
    }
  });
  const wrongCount = total - correctCount;
  const percent = Math.round((correctCount / total) * 100);

  const html = `
    <html>
    <head>
      <title>${sub.student} — ${sub.title} Answers</title>
      <script src="https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js"></script>
      <style>
        body { font-family: 'Segoe UI', Arial, sans-serif; padding: 60px; background: #fff; color: #222; line-height: 1.6; position: relative; }
        body::before { content: ""; background: url('assets/logo-deped.png') no-repeat center center; background-size: 400px; opacity: 0.08; position: fixed; inset: 0; z-index: 0; }
        .header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 25px; border-bottom: 3px solid #1565c0; padding-bottom: 10px; z-index: 2; position: relative; }
        .header img { height: 70px; }
        .school-info { text-align: center; flex-grow: 1; }
        .school-info h1 { margin: 0; font-size: 20px; color: #0d47a1; }
        .school-info h2 { margin: 3px 0; font-size: 18px; color: #1565c0; }
        .school-info small { color: #555; }
        .question { margin-bottom: 16px; z-index: 2; position: relative; }
        .options { margin-left: 25px; list-style: upper-alpha; }
        .options li { margin: 3px 0; }
        .correct { color: green; font-weight: bold; }
        .wrong { color: crimson; font-weight: bold; }
        .footer { text-align: center; margin-top: 40px; font-size: 13px; color: #555; border-top: 2px solid #ccc; padding-top: 8px; position: relative; z-index: 2; }
        .score-summary { background: #e3f2fd; border-left: 6px solid #1565c0; padding: 12px 18px; margin: 15px 0; border-radius: 4px; font-weight: 600; color: #0d47a1; }
        .score-summary.good { background: #c8e6c9; border-left-color: #2e7d32; color: #1b5e20; }
        .score-summary.bad { background: #ffcdd2; border-left-color: #c62828; color: #b71c1c; }
        table.summary-table { width: 100%; border-collapse: collapse; margin-top: 10px; }
        table.summary-table th, table.summary-table td { border: 1px solid #ccc; padding: 8px; text-align: center; }
        table.summary-table th { background: #1565c0; color: white; }
        table.summary-table td { background: #f9f9f9; }
        button { display: inline-block; margin: 20px 10px; background: #1565c0; color: white; border: none; padding: 10px 18px; border-radius: 5px; font-size: 14px; cursor: pointer; position: relative; z-index: 2; }
        button:hover { background: #0d47a1; }
        @media print { button { display: none; } }
      </style>
    </head>
    <body>
      <div id="submissionContent">
        <div class="header">
          <img src="assets/logo-talipapa.png">
          <div class="school-info">
            <h1>Republic of the Philippines</h1>
            <h2>Department of Education — Talipapa High School</h2>
            <small>“A Bridge That Empowers Every Learner.”</small>
          </div>
          <img src="assets/logo.png">
        </div>

        <h3 style="text-align:center;">${sub.title} — Student Answers</h3>
        <p><b>Student:</b> ${sub.student}<br><b>Date:</b> ${new Date(sub.date).toLocaleString()}</p>

        <div class="score-summary ${percent >= 75 ? 'good' : 'bad'}">
          🧮 Score: ${correctCount} / ${total} (${percent}%)
        </div>

        <table class="summary-table">
          <tr>
            <th>Total Questions</th>
            <th>Correct Answers</th>
            <th>Wrong Answers</th>
            <th>Percentage</th>
          </tr>
          <tr>
            <td>${total}</td>
            <td style="color:green;font-weight:bold;">${correctCount}</td>
            <td style="color:crimson;font-weight:bold;">${wrongCount}</td>
            <td><b>${percent}%</b></td>
          </tr>
        </table>

        <hr>
        ${exam.questions.map((q, i) => {
          const ans = sub.answers[i]?.answer?.trim() || "(No answer)";
          const correct = q.answer?.trim()?.toLowerCase() === ans.toLowerCase();
          return `
            <div class="question">
              <b>Q${i + 1} (${q.type}):</b> ${q.prompt}<br>
              ${q.type === 'Multiple Choice' && q.options?.length ?
                `<ul class="options">${q.options.map(opt =>
                  `<li class="${opt.trim().toLowerCase() === q.answer?.trim().toLowerCase() ? 'correct' : ''}">${opt}</li>`
                ).join('')}</ul>` : ''}
              <b>✅ Correct Answer:</b> ${q.answer || '<i>None</i>'}<br>
              <b>📝 Student Answer:</b> <span class="${correct ? 'correct' : 'wrong'}">${ans}</span>
            </div>
          `;
        }).join('')}
        <hr>
        <div class="footer">© ${new Date().getFullYear()} Department of Education — Talipapa High School | Ed Connect</div>
      </div>

      <div style="text-align:center;">
        <button onclick="window.print()">🖨️ Print / Save as PDF</button>
        <button id="downloadBtn">📥 Download PDF</button>
      </div>

      <script>
        document.getElementById('downloadBtn').addEventListener('click', () => {
          const element = document.getElementById('submissionContent');
          const opt = {
            margin: 0.5,
            filename: '${sub.student.replace(/\s+/g,"_")}_${sub.title.replace(/\s+/g,"_")}_Answers.pdf',
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: { scale: 2 },
            jsPDF: { unit: 'in', format: 'a4', orientation: 'portrait' }
          };
          html2pdf().set(opt).from(element).save();
        });
      </script>
    </body>
    </html>
  `;

  const w = window.open('', '_blank');
  w.document.write(html);
  w.document.close();
};

      // 🗑️ delete submission
      card.querySelector('.del').addEventListener('click', async () => {
        if (confirm(`Delete submission by ${sub.student}?`)) {
          await fetch('/api/submissions/' + sub.id, { method: 'DELETE' });
          showBanner('🗑️ Submission deleted', true);
          renderSubmissions();
        }
      });

      submissionsList.appendChild(card);
    });
    // ✅ Enable search/date/sort filters after rendering
    setupSubmissionFilters();
  
} catch (err) {
    console.error('🔥 Error loading submissions:', err);
    submissionsList.innerHTML = '<div>⚠️ Failed to load submissions.</div>';
  }
}

/* -------------------------
   🎓 Student Submissions Filter
   ------------------------- */
function setupSubmissionFilters() {
  const nameInput = document.querySelector("#submissionSearch");
  const dateInput = document.querySelector("#submissionDate");
  const sortSelect = document.querySelector("#submissionSort");
  const clearBtn = document.querySelector("#clearFilters");

  if (!nameInput || !dateInput || !sortSelect || !clearBtn) return;

  // Trigger filtering when user types, changes date, or changes sort
  nameInput.addEventListener("input", filterSubmissions);
  dateInput.addEventListener("change", filterSubmissions);
  sortSelect.addEventListener("change", filterSubmissions);
  clearBtn.addEventListener("click", () => {
    nameInput.value = "";
    dateInput.value = "";
    sortSelect.value = "newest";
    filterSubmissions();
  });
}

function filterSubmissions() {
  const nameQuery = document.querySelector("#submissionSearch")?.value.toLowerCase() || "";
  const dateQuery = document.querySelector("#submissionDate")?.value;
  const sortOrder = document.querySelector("#submissionSort")?.value;

  const cards = document.querySelectorAll("#submissionsList .card");
  const submissions = Array.from(cards);

  submissions.forEach((card) => {
    const name = card.querySelector("strong")?.innerText.toLowerCase() || "";
    const date = card.querySelector("small:last-of-type")?.innerText || "";
    const matchName = name.includes(nameQuery);
    const matchDate = !dateQuery || date.includes(dateQuery);

    card.style.display = matchName && matchDate ? "block" : "none";
  });

  // ✅ Sorting logic
  const container = document.getElementById("submissionsList");
  if (sortOrder && container) {
    const sorted = submissions.sort((a, b) => {
      const dateA = new Date(a.querySelector("small:last-of-type")?.innerText || 0);
      const dateB = new Date(b.querySelector("small:last-of-type")?.innerText || 0);

      // 🔍 Extract score values (e.g. "8/10 (80%)")
      const scoreTextA = a.querySelector("b")?.innerText || "";
      const scoreTextB = b.querySelector("b")?.innerText || "";

      const percentA = parseInt(scoreTextA.match(/\((\d+)%\)/)?.[1] || "0");
      const percentB = parseInt(scoreTextB.match(/\((\d+)%\)/)?.[1] || "0");

      if (sortOrder === "newest") return dateB - dateA;
      if (sortOrder === "oldest") return dateA - dateB;
      if (sortOrder === "highest") return percentB - percentA; // 🧩 sort descending
      if (sortOrder === "lowest") return percentA - percentB;  // 🧩 sort ascending
      return 0;
    });

    container.innerHTML = "";
    sorted.forEach((c) => container.appendChild(c));
  }
}

// ✅ Initialize once at page load too
setupSubmissionFilters();

/* -------------------------
   🚀 Initialize
   ------------------------- */
window.addEventListener('DOMContentLoaded', () => {
  Object.values(pages).forEach((p) => p?.classList.remove('active'));
  pages.home?.classList.add('active');
  setActiveNav('home');
  renderExamsList();
  renderAvailableExams();
});

/* -------------------------
   ♿ Accessibility Panel — ULTRA FINAL (Adaptive + Smooth Transitions)
   (kept intact, only minor guards added)
   ------------------------- */
const accessToggle = document.getElementById('accessToggle');
const accessPanel = document.getElementById('accessPanel');
const hidePanel = document.getElementById('hidePanel');

const textSize = document.getElementById('textSize');
const highContrast = document.getElementById('highContrast');
const themeMode = document.getElementById('themeMode');
const zoomControl = document.getElementById('zoomControl');

// Load saved settings or defaults
let accessibilitySettings = JSON.parse(localStorage.getItem('ed:access') || '{}') || {
  textSize: 16,
  highContrast: false,
  theme: 'bright',
  zoom: 100
};

function applyAccessibility() {
  // Smooth transitions
  try {
    document.body.style.transition = 'background 0.8s ease, color 0.6s ease';
    document.querySelectorAll('.card, .upload-area, section, input, select, textarea, .btn, #accessPanel')
      .forEach(el => (el.style.transition = 'background 0.6s ease, color 0.6s ease, border-color 0.6s ease'));
  } catch {}

  document.body.style.fontSize = accessibilitySettings.textSize + 'px';
  document.body.style.filter = accessibilitySettings.highContrast ? 'contrast(1.3) brightness(1.1)' : 'none';
  document.body.style.zoom = accessibilitySettings.zoom / 100;

  if (accessibilitySettings.theme === 'dark') {
    document.body.style.background = 'linear-gradient(135deg, #0f172a, #1e293b)';
    document.body.style.color = '#e2e8f0';
    try {
      document.querySelectorAll('header, footer, .page, .card, .upload-area, section, input, select, textarea').forEach(el => {
        el.style.background = '#1e293b';
        el.style.color = '#e2e8f0';
        el.style.borderColor = '#334155';
      });
    } catch {}
    if (accessPanel) {
      accessPanel.style.background = '#1e293b';
      accessPanel.style.color = '#e2e8f0';
      accessPanel.style.border = '1px solid #334155';
      accessPanel.style.boxShadow = '0 4px 10px rgba(0,0,0,0.6)';
    }
  } else if (accessibilitySettings.theme === 'warm') {
    document.body.style.background = 'linear-gradient(135deg, #fff3e0, #ffe0b2)';
    document.body.style.color = '#4e342e';
    try {
      document.querySelectorAll('header, footer, .page, .card, .upload-area, section, input, select, textarea').forEach(el => {
        el.style.background = '#fff8e1';
        el.style.borderColor = '#f7ca9f';
        el.style.color = '#4e342e';
      });
    } catch {}
    if (accessPanel) {
      accessPanel.style.background = '#fff8e1';
      accessPanel.style.color = '#4e342e';
      accessPanel.style.border = '1px solid #f7ca9f';
      accessPanel.style.boxShadow = '0 4px 10px rgba(200,140,40,0.3)';
    }
  } else {
    document.body.style.background = 'linear-gradient(135deg, #ecf5ff 0%, #f8faff 100%)';
    document.body.style.color = '#1a1a1a';
    try {
      document.querySelectorAll('header, footer, .page, .card, .upload-area, section, input, select, textarea').forEach(el => {
        el.style.background = '#ffffff';
        el.style.color = '#1a1a1a';
        el.style.borderColor = '#ccc';
      });
    } catch {}
    if (accessPanel) {
      accessPanel.style.background = '#ffffff';
      accessPanel.style.color = '#1a1a1a';
      accessPanel.style.border = '1px solid #ccc';
      accessPanel.style.boxShadow = '0 4px 10px rgba(0,0,0,0.1)';
    }
  }

  localStorage.setItem('ed:access', JSON.stringify(accessibilitySettings));
}

/* -------------------------
   🎚️ UI Control Binding
   ------------------------- */
if (textSize) textSize.value = accessibilitySettings.textSize;
if (highContrast) highContrast.checked = accessibilitySettings.highContrast;
if (themeMode) themeMode.value = accessibilitySettings.theme;
if (zoomControl) zoomControl.value = accessibilitySettings.zoom;

textSize?.addEventListener('input', (e) => {
  accessibilitySettings.textSize = parseInt(e.target.value);
  applyAccessibility();
});

highContrast?.addEventListener('change', (e) => {
  accessibilitySettings.highContrast = e.target.checked;
  applyAccessibility();
});

themeMode?.addEventListener('change', (e) => {
  accessibilitySettings.theme = e.target.value;
  applyAccessibility();
});

zoomControl?.addEventListener('input', (e) => {
  accessibilitySettings.zoom = parseInt(e.target.value);
  applyAccessibility();
});

/* -------------------------
   🪟 Floating Accessibility Panel Behavior
   ------------------------- */
if (accessToggle && accessPanel) {
  accessToggle.addEventListener('click', () => {
    const isOpen = accessPanel.classList.toggle('open');
    accessToggle.setAttribute('aria-expanded', isOpen);
    accessPanel.setAttribute('aria-hidden', !isOpen);
  });
}

hidePanel?.addEventListener('click', () => {
  accessPanel?.classList.remove('open');
});

/* -------------------------
   🖱️ Draggable Floating Button
   ------------------------- */
let isDragging = false;
let offsetX, offsetY;

function startDrag(e) {
  if (!accessToggle) return;
  isDragging = true;
  const rect = accessToggle.getBoundingClientRect();
  offsetX = e.clientX - rect.left;
  offsetY = e.clientY - rect.top;
  document.body.style.userSelect = 'none';
}

function stopDrag() {
  isDragging = false;
  document.body.style.userSelect = '';
}

function onDrag(e) {
  if (!isDragging || !accessToggle || !accessPanel) return;
  const x = e.clientX - offsetX;
  const y = e.clientY - offsetY;
  accessToggle.style.left = `${x}px`;
  accessToggle.style.top = `${y}px`;
  accessPanel.style.left = `${x}px`;
  accessPanel.style.top = `${y + 50}px`;
}

accessToggle?.addEventListener('mousedown', startDrag);
window.addEventListener('mouseup', stopDrag);
window.addEventListener('mousemove', onDrag);

// Double-click to reset position
accessToggle?.addEventListener('dblclick', () => {
  if (!accessToggle || !accessPanel) return;
  accessToggle.style.left = '18px';
  accessToggle.style.top = '18px';
  accessPanel.style.left = '18px';
  accessPanel.style.top = '70px';
  alert('♿ Accessibility panel reset to default position.');
});


/* -------------------------
   🔍 File Search & Category Filter (Fixed + Smart)
   ------------------------- */
function setupFileFilters() {
  // Teacher filters
  const teacherSearch = document.getElementById("teacherSearch");
  const teacherFilter = document.getElementById("filterCat");
  if (teacherSearch && teacherFilter) {
    teacherSearch.addEventListener("input", () => filterFiles("teacher"));
    teacherFilter.addEventListener("change", () => filterFiles("teacher"));
  }

  // Student filters
  const studentSearch = document.getElementById("studentSearch");
  const studentFilter = document.getElementById("studentFilter");
  if (studentSearch && studentFilter) {
    studentSearch.addEventListener("input", () => filterFiles("student"));
    studentFilter.addEventListener("change", () => filterFiles("student"));
  }
}

function filterFiles(mode = "teacher") {
  const searchInput =
    mode === "teacher"
      ? document.getElementById("teacherSearch")
      : document.getElementById("studentSearch");

  const categorySelect =
    mode === "teacher"
      ? document.getElementById("filterCat")
      : document.getElementById("studentFilter");

  const container =
    mode === "teacher"
      ? document.getElementById("teacherCards")
      : document.getElementById("studentCards");

  if (!searchInput || !categorySelect || !container) return;

  const query = searchInput.value.toLowerCase();
  const category = categorySelect.value.toLowerCase();
  const cards = container.querySelectorAll(".card");

  cards.forEach((card) => {
    const title = card.querySelector("strong")?.innerText.toLowerCase() || "";
    const ext = (card.dataset.ext || "").toLowerCase();
    const type = (card.dataset.type || "").toLowerCase();

    const matchQuery = !query || title.includes(query);
    let matchCategory = false;

    switch (category) {
      case "documents":
        matchCategory =
          ["pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx", "txt"].includes(ext);
        break;

      case "videos":
        matchCategory =
          ["mp4", "mov", "avi", "mkv", "webm"].includes(ext) ||
          type === "video";
        break;

      case "photos":
        matchCategory =
          ["jpg", "jpeg", "png", "gif", "webp", "svg"].includes(ext) ||
          type === "image";
        break;

      case "audio":
        matchCategory = ["mp3", "wav", "ogg", "m4a"].includes(ext);
        break;

      case "results":
        // ✅ only match these keywords
        matchCategory = /\b(result|results|score|report|ranking)\b/i.test(title);
        break;

      case "all":
      default:
        matchCategory = true;
        break;
    }

    // ✅ Show or hide
    card.style.display = matchQuery && matchCategory ? "block" : "none";
  });
}


// Apply on load
applyAccessibility();
