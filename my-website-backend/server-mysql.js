const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
require("dotenv").config();
const db = require("./mysql-db");

const app = express();
app.use((req, res, next) => {
  const limit = req.path === "/api/profile/photo" ? "2mb" : "32kb";
  express.json({ limit })(req, res, next);
});
app.use((req, res, next) => {
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) req.body = {};
  next();
});

// =================================
// CORS CONFIGURATION
// =================================

const allowedOrigins = [
  "http://127.0.0.1:5500",
  "http://localhost:5500",
  "https://akhtarwasim4504.github.io",
  process.env.FRONTEND_ORIGIN
].filter(Boolean);

app.use(cors({
  origin: allowedOrigins,
  credentials: true
}));

// =================================
// BACKEND HEALTH CHECK
// =================================

app.get("/api/health", async (req, res) => {
  try {
    await db.execute("SELECT 1");

    res.status(200).json({
      status: "ok",
      server: "running",
      database: "connected"
    });
  } catch (error) {
    console.error("Health check failed:", error.message);

    res.status(503).json({
      status: "error",
      server: "running",
      database: "disconnected"
    });
  }
});

const SESSION_DAYS = 7;
const SESSION_COOKIE = "wtech_session";
const COOKIE_SECURE = process.env.NODE_ENV === "production";
const readSessionToken = (req) => {
  const cookies = String(req.headers.cookie || "").split(";");
  const entry = cookies.find((part) => part.trim().startsWith(`${SESSION_COOKIE}=`));
  if (!entry) return "";
  try { return decodeURIComponent(entry.trim().slice(SESSION_COOKIE.length + 1)); }
  catch (_) { return ""; }
};
const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");
const setSessionCookie = (res, token, maxAge) => {
  const secure = COOKIE_SECURE ? "; Secure" : "";
  const sameSite = COOKIE_SECURE ? "None" : "Lax";

  res.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=${sameSite}; Path=/; Max-Age=${maxAge}${secure}`
  );
};
const publicUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  qualification: user.qualification,
  course: user.course,
  phone: user.phone,
  gender: user.gender,
  date_of_birth: user.date_of_birth,
  profile_photo: user.profile_photo || "",
});
const currentUser = async (req) => {
  const token = readSessionToken(req);
  if (!token) return null;
  const [rows] = await db.execute(`
    SELECT users.id, users.name, users.email, users.qualification, users.course,
           users.phone, users.gender, users.date_of_birth, users.profile_photo
    FROM sessions JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = ? AND sessions.expires_at > ?
  `, [hashToken(token), new Date().toISOString()]);
  return rows[0] || null;
};
const createSession = async (userId, res) => {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000).toISOString();
  await db.execute("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)", [hashToken(token), userId, expiresAt]);
  setSessionCookie(res, token, SESSION_DAYS * 86400);
};

// Small per-process guard against rapid repeated login/registration/compiler requests.
const requestBuckets = new Map();
function limitRequests(max, windowMs) {
  return (req, res, next) => {
    const key = `${req.path}:${req.ip || req.socket.remoteAddress || "unknown"}`;
    const now = Date.now();
    const bucket = requestBuckets.get(key);
    if (!bucket || now - bucket.startedAt >= windowMs) {
      requestBuckets.set(key, { startedAt: now, count: 1 });
      return next();
    }
    bucket.count += 1;
    if (bucket.count > max) return res.status(429).json({ message: "Bahut zyada koshish hui. Thodi der baad dobara kijiye." });
    next();
  };
}

const onlineCompilerByCourse = {
  python: { compiler: "cpython-3.15.2", language: "Python" },
  django: { compiler: "cpython-3.15.2", language: "Python" },
  java: { compiler: "openjdk-jdk-22+36", language: "Java" },
  php: { compiler: "php-8.3.12", language: "PHP" },
  c: { compiler: "gcc-head-c", language: "C" },
  cpp: { compiler: "gcc-head", language: "C++" },
  csharp: { compiler: "mono-6.12.0.199", language: "C#" },
  "advanced-web": { compiler: "nodejs-20.17.0", language: "JavaScript / Node.js" },
  backend: { compiler: "nodejs-20.17.0", language: "JavaScript / Node.js" },
};

app.post("/api/run-code", limitRequests(20, 60_000), async (req, res) => {

  const course = String(req.body.course || "").toLowerCase();
  const language = String(req.body.language || "").toLowerCase();
  const code = typeof req.body.code === "string" ? req.body.code : "";
  const languageAliases = {
    python: "python", py: "python", django: "django",
    java: "java", php: "php", c: "c", cpp: "cpp", "c++": "cpp",
    csharp: "csharp", "c#": "csharp", "advanced-web": "advanced-web",
    backend: "backend", javascript: "advanced-web", js: "advanced-web", node: "advanced-web"
  };
  const runtimeKey = onlineCompilerByCourse[course] ? course : (languageAliases[language] || "");
  const runtime = onlineCompilerByCourse[runtimeKey];

  if (!runtime) {
    return res.status(400).json({ message: "Is course ke liye online runtime set nahi hai." });
  }
  if (!code.trim()) {
    return res.status(400).json({ message: "Run karne se pehle editor mein code likhiye." });
  }
  if (code.length > 12000) {
    return res.status(413).json({ message: "Code 12,000 characters se chhota rakhiye." });
  }

  let codeToRun = code;
  if (course === "java" || runtimeKey === "java") {
    if (!/\b(?:public\s+)?class\s+\w+|\binterface\s+\w+/.test(code)) {
      codeToRun = `class WTechMain {\n  public static void main(String[] args) {\n${code.split("\n").map(line => `    ${line}`).join("\n")}\n  }\n}`;
    } else if (/\bpublic\s+class\s+Main\b/.test(code)) {
      codeToRun = code.replace(/\bpublic\s+class\s+Main\b/, "class Main");
    } else if (!/\b(?:public\s+)?(?:static\s+)?(?:void|public\s+static\s+void)\s+main\s*\(/.test(code) && /\bclass\s+\w+/.test(code)) {
      codeToRun = code;
    }
  }
  if (course === "c" || runtimeKey === "c") {
    if (!/\b(?:int|void)\s+main\s*\s*\(/.test(code)) {
      codeToRun = `#include <stdio.h>\n#include <stdlib.h>\nint main(void) {\n${code.split("\n").map(line => `  ${line}`).join("\n")}\n  return 0;\n}`;
    }
  }
  if (course === "cpp" || runtimeKey === "cpp") {
    if (!/\b(?:int|void)\s+main\s*\s*\(/.test(code)) {
      codeToRun = `#include <iostream>\n#include <string>\nusing namespace std;\nint main() {\n${code.split("\n").map(line => `  ${line}`).join("\n")}\n  return 0;\n}`;
    }
  }
  if ((course === "csharp" || runtimeKey === "csharp") && !/\bstatic\s+(?:async\s+)?(?:void|int|Task(?:<[^>]+>)?)\s+Main\s*\(/.test(code)) {
    const imports = "using System;\nusing System.Linq;\nusing System.Collections.Generic;\n";
    const hasTypeDeclaration = /\b(class|record|struct|interface|enum)\s+\w+/.test(code);
    const looksLikeMethod = /^\s*(?:(?:public|private|protected|internal|static|async|virtual|override|sealed)\s+)*(?:[\w<>\[\]?]+)\s+\w+\s*\([^;]*\)\s*(?:=>|\{)/m.test(code);
    if (hasTypeDeclaration || looksLikeMethod) {
      codeToRun = `${imports}${code}\npublic static class WTechRunner { public static void Main() {} }`;
    } else {
      codeToRun = `${imports}public static class WTechRunner { public static void Main() {\n${code}\n} }`;
    }
  }

  const transientContainerFailure = /(?:OCI runtime error:\s*)?crun:\s*clone:\s*Resource temporarily unavailable|(?:fork|vfork):\s*Resource temporarily unavailable/i;
  try {
    let result;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 30000);
      let response;
      try {
        response = await fetch("https://wandbox.org/api/compile.json", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ compiler: runtime.compiler, code: codeToRun }),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeout);
      }
      if (!response.ok) {
        return res.status(502).json({ message: "Online compiler abhi jawab nahi de raha. Thodi der baad phir Run kijiye." });
      }
      result = await response.json();
      const runnerOutput = [result.compiler_output, result.compiler_error, result.program_output, result.program_error].join("\n");
      if (!transientContainerFailure.test(runnerOutput) || attempt === 2) break;
      await new Promise(resolve => setTimeout(resolve, 400 * (attempt + 1)));
    }
    const runnerOutput = [result.compiler_output, result.compiler_error, result.program_output, result.program_error].join("\n");
    const containerBusy = transientContainerFailure.test(runnerOutput);
    return res.json({
      language: runtime.language,
      compiler: runtime.compiler,
      status: containerBusy ? "1" : String(result.status || ""),
      compilerOutput: containerBusy
        ? "The online compiler is temporarily busy starting its execution container. Please wait a few seconds and run again."
        : String(result.compiler_output || result.compiler_error || "").slice(0, 12000),
      programOutput: containerBusy ? "" : String(result.program_output || result.program_error || "").slice(0, 12000),
    });
  } catch (error) {
    console.error("Online code runner error:", error.message);
    const message = error.name === "AbortError"
      ? "Code chalane mein 30 seconds se zyada lage. Chhota code karke dobara koshish kijiye."
      : "Online compiler se connection nahi ho saka. Internet connection check karke dobara Run kijiye.";
    return res.status(502).json({ message });
  }
});

app.post("/api/contact", async (req, res) => {
  const name = String(req.body.name || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const message = String(req.body.message || "").trim();

  if (!name || !email || !message) {
    return res.status(400).json({ message: "Naam, email aur message teeno bharna zaroori hai." });
  }
  if (name.length > 100 || email.length > 254 || message.length > 5000) {
    return res.status(400).json({ message: "Form ka koi field bahut lamba hai. Chhota karke dobara bhejiye." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ message: "Sahi email address likhiye." });
  }

  try {
    await db.execute(`
      INSERT INTO contact_messages (name, email, message)
      VALUES (?, ?, ?)
    `, [name, email, message]);
    return res.status(201).json({ message: "Aapka message save ho gaya. Shukriya!" });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Message save nahi ho saka. Thodi der baad dobara koshish kijiye." });
  }
});

app.post("/api/register", limitRequests(5, 60_000), async (req, res) => {
  const {
    name,
    email,
    password,
    qualification,
    course,
    phone,
    gender,
    date_of_birth,
  } = req.body;

  const cleanName = typeof name === "string" ? name.trim() : "";
  const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  const cleanPassword = typeof password === "string" ? password : "";
  const profileFields = [qualification, course, phone, gender, date_of_birth];
  if (!cleanName || !cleanEmail || !cleanPassword || profileFields.some((value) => typeof value !== "string" || !value.trim())) {
    return res.status(400).json({
      message: "Naam, email, password aur profile ki saari details bharna zaroori hai.",
    });
  }
  const dob = new Date(`${String(date_of_birth)}T00:00:00.000Z`);
  const validDob = /^\d{4}-\d{2}-\d{2}$/.test(String(date_of_birth)) && !Number.isNaN(dob.getTime()) && dob.toISOString().slice(0, 10) === String(date_of_birth);
  if (cleanName.length < 2 || cleanName.length > 100 || cleanEmail.length > 254 || cleanPassword.length < 8 || cleanPassword.length > 128 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || String(phone).length > 40 ||
    String(qualification).length > 120 || String(course).length > 120 || String(gender).length > 40 ||
    !validDob) {
    return res.status(400).json({ message: "Registration details check kijiye; password 8 se 128 characters ka hona chahiye." });
  }

  try {
    const passwordHash = await bcrypt.hash(cleanPassword, 12);

    const [insertResult] = await db.execute(`
      INSERT INTO users
      (name, email, password_hash, qualification, course, phone, gender, date_of_birth)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, [cleanName, cleanEmail, passwordHash, qualification || "", course || "", phone || "", gender || "", date_of_birth || ""]);

    const user = {
      id: insertResult.insertId,
      name: cleanName,
      email: cleanEmail,
      qualification: qualification.trim(),
      course: course.trim(),
      phone: phone.trim(),
      gender: gender.trim(),
      date_of_birth: date_of_birth.trim(),
      profile_photo: "",
    };
    await createSession(user.id, res);
    res.status(201).json({
      message: "Account ban gaya! Aap login ho gaye hain.",
      user: publicUser(user),
    });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        message: "Yeh email pehle se registered hai.",
      });
    }

    console.error(error);
    res.status(500).json({ message: "Account save nahi ho saka." });
  }
});

app.post("/api/login", limitRequests(10, 60_000), async (req, res) => {
  const { email, password, qualification } = req.body;

  if (typeof email !== "string" || typeof password !== "string" || typeof qualification !== "string" || !email.trim() || !password || !qualification.trim() || email.length > 254 || password.length > 128 || qualification.length > 120) {
    return res.status(400).json({
      message: "Email, password aur qualification bharna zaroori hai.",
    });
  }

  try {
    const [rows] = await db.execute(`
      SELECT id, name, email, password_hash, qualification, course,
             phone, gender, date_of_birth, profile_photo
      FROM users WHERE email = ?
    `, [email.trim().toLowerCase()]);
    const user = rows[0];

    const qualificationMatches = user && String(user.qualification || "").trim().toLocaleLowerCase() === qualification.trim().toLocaleLowerCase();
    if (!user || !qualificationMatches || typeof password !== "string" || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({
        message: "Email, password ya qualification sahi nahi hai.",
      });
    }

    await createSession(user.id, res);
    res.json({
      message: "Login safal hua.",
      user: publicUser(user),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Login nahi ho saka." });
  }
});

app.get("/api/me", async (req, res) => {
  const user = await currentUser(req);
  if (!user) {
    setSessionCookie(res, "", 0);
    return res.status(401).json({ message: "Login session nahi mila." });
  }
  res.json({ user: publicUser(user) });
});

app.post("/api/logout", async (req, res) => {
  const token = readSessionToken(req);
  if (token) await db.execute("DELETE FROM sessions WHERE token_hash = ?", [hashToken(token)]);
  setSessionCookie(res, "", 0);
  res.json({ message: "Aap sign out ho gaye." });
});

app.put("/api/profile", async (req, res) => {
  const user = await currentUser(req);
  if (!user) return res.status(401).json({ message: "Profile edit karne ke liye login kijiye." });

  const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
  const qualification = typeof req.body.qualification === "string" ? req.body.qualification.trim() : "";
  const course = typeof req.body.course === "string" ? req.body.course.trim() : "";
  const phone = typeof req.body.phone === "string" ? req.body.phone.trim() : "";
  const gender = typeof req.body.gender === "string" ? req.body.gender.trim() : "";
  const date_of_birth = typeof req.body.date_of_birth === "string" ? req.body.date_of_birth.trim() : "";
  const dob = new Date(`${date_of_birth}T00:00:00.000Z`);
  const validDob = /^\d{4}-\d{2}-\d{2}$/.test(date_of_birth) && !Number.isNaN(dob.getTime()) && dob.toISOString().slice(0, 10) === date_of_birth;

  if (name.length < 2 || name.length > 100 || !qualification || qualification.length > 120 || !course || course.length > 120 || phone.length > 40 || !gender || gender.length > 40 || !validDob) {
    return res.status(400).json({ message: "Naam, qualification, course, gender aur valid date of birth check kijiye." });
  }

  try {
    await db.execute(`UPDATE users SET name = ?, qualification = ?, course = ?, phone = ?, gender = ?, date_of_birth = ? WHERE id = ?`, [name, qualification, course, phone, gender, date_of_birth, user.id]);
    const [rows] = await db.execute(`SELECT id, name, email, qualification, course, phone, gender, date_of_birth, profile_photo FROM users WHERE id = ?`, [user.id]);
    return res.json({ message: "Profile update ho gayi.", user: publicUser(rows[0]) });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Profile update nahi ho saki." });
  }
});

app.put("/api/profile/photo", async (req, res) => {
  const user = await currentUser(req);
  if (!user) return res.status(401).json({ message: "Profile photo badalne ke liye login kijiye." });

  const photo = typeof req.body.photo === "string" ? req.body.photo : "";
  if (!photo) {
    await db.execute("UPDATE users SET profile_photo = NULL WHERE id = ?", [user.id]);
    return res.json({ profile_photo: "" });
  }

  const match = /^data:image\/(?:png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(photo);
  if (!match) return res.status(400).json({ message: "PNG, JPG ya WebP photo select kijiye." });
  if (match[1].length > 1_200_000 || Buffer.from(match[1], "base64").length > 900_000) {
    return res.status(413).json({ message: "Photo chhoti karke dobara try kijiye (maximum 900 KB)." });
  }

  await db.execute("UPDATE users SET profile_photo = ? WHERE id = ?", [photo, user.id]);
  res.json({ profile_photo: photo });
});

// Backend folder ko website ke public files se chhupata hai.
app.use((req, res, next) => {
  if (req.path.startsWith("/my-website-backend")) {
    return res.sendStatus(404);
  }
  next();
});

const liveReloadClients = new Set();
const stylesheetPath = path.join(__dirname, "..", "style.css");
const developmentMode = process.env.NODE_ENV === "development";
const liveReloadEnabled = developmentMode || process.env.NODE_ENV !== "production";

if (liveReloadEnabled) {
  app.get("/__dev/css-events", (req, res) => {
    res.set({
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "Content-Type": "text/event-stream",
    });
    res.flushHeaders();
    res.write("retry: 1000\n\n");
    liveReloadClients.add(res);
    res.on("close", () => liveReloadClients.delete(res));
  });

  fs.watchFile(stylesheetPath, { interval: 250 }, (current, previous) => {
    if (current.mtimeMs === previous.mtimeMs && current.size === previous.size) return;
    for (const client of liveReloadClients) {
      client.write(`event: change\ndata: ${current.mtimeMs}\n\n`);
    }
  });

  app.get(/.*/, (req, res, next) => {
    if (req.method !== "GET" || (req.path !== "/" && !req.path.toLowerCase().endsWith(".html"))) {
      return next();
    }

    let pathname;
    try {
      pathname = decodeURIComponent(new URL(req.originalUrl, "http://localhost").pathname);
    } catch (error) {
      return res.sendStatus(400);
    }
    const requestedPath = pathname === "/" ? "/index.html" : pathname;
    const htmlPath = path.resolve(path.join(__dirname, ".."), `.${requestedPath}`);
    const relativePath = path.relative(path.join(__dirname, ".."), htmlPath);
    if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) return res.sendStatus(404);

    fs.readFile(htmlPath, "utf8", (error, html) => {
      if (error) {
        if (error.code === "ENOENT") return next();
        return next(error);
      }

      const liveReloadScript = `<script>
(() => {
  const events = new EventSource("/__dev/css-events");
  events.addEventListener("change", () => {
    document.querySelectorAll('link[rel~="stylesheet"]').forEach((link) => {
      const url = new URL(link.href);
      if (url.origin !== location.origin) return;
      url.searchParams.set("__live", Date.now());
      link.href = url.href;
    });
  });
})();
</script>`;
      const page = /<\/body\s*>/i.test(html)
        ? html.replace(/<\/body\s*>/i, `${liveReloadScript}</body>`)
        : `${html}${liveReloadScript}`;
      res.set("Cache-Control", "no-store").type("html").send(page);
    });
  });
}

// Website ki files backend ke parent folder mein hain.
app.use(express.static(path.join(__dirname, "..")));

const port = Number(process.env.PORT) || (developmentMode ? 3001 : 3000);
let server;

async function start() {
  await db.initialize();
  console.log("MySQL connected; database tables are ready.");
  server = app.listen(port, () => {
    console.log(`Website aur MySQL backend taiyaar hain: http://localhost:${port}`);
  });
}

async function shutdown() {
  if (liveReloadEnabled) fs.unwatchFile(stylesheetPath);
  if (!server) {
    await db.end();
    return;
  }
  server.close(async () => {
    try { await db.end(); process.exit(0); }
    catch (error) { console.error("MySQL pool close error:", error.message); process.exit(1); }
  });
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

start().catch(async (error) => {
  const message = error instanceof Error && error.message
    ? error.message
    : String(error || "Unknown MySQL startup error");
  const code = error && typeof error === "object" && error.code
    ? ` [${error.code}]`
    : "";
  console.error(`MySQL connection or setup failed${code}: ${message}`);
  if (error && ["ECONNREFUSED", "ETIMEDOUT", "ENOTFOUND"].includes(error.code)) {
    console.error("Check MYSQL_HOST and MYSQL_PORT, and confirm the MySQL server is running and reachable.");
  } else if (error && error.code === "ER_ACCESS_DENIED_ERROR") {
    console.error("Check MYSQL_USER and MYSQL_PASSWORD in my-website-backend/.env.");
  } else if (error && error.code === "ER_BAD_DB_ERROR") {
    console.error("Create MYSQL_DATABASE in MySQL before starting the backend.");
  }
  try {
    await db.end();
  } catch (closeError) {
    console.error("MySQL pool close error:", closeError.message);
  }
  process.exitCode = 1;
});

