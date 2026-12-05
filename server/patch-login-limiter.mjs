import fs from "node:fs";

const file = "./index.js";
const source = fs.readFileSync(file, "utf8");

const start = source.indexOf("const loginLimiter = rateLimit({");
const end = source.indexOf("const changePasswordLimiter = rateLimit({");

if (start < 0 || end < 0 || end <= start) {
  throw new Error("Could not locate login limiter safely. No changes made.");
}

const routeMarker = "'/api/auth/login',";
const routeIndex = source.indexOf(routeMarker);

if (routeIndex < 0) {
  throw new Error("Login route not found. No changes made.");
}

const routeSection = source.slice(routeIndex, routeIndex + 180);

if (!routeSection.includes("loginLimiter,")) {
  throw new Error("Expected login middleware not found. No changes made.");
}

const backup = "./index.js.pre-login-limiter-fix.bak";

if (fs.existsSync(backup)) {
  throw new Error(`Backup already exists: ${backup}. No changes made.`);
}

const replacement = `const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  keyGenerator: (req) => {
    const email = typeof req.body?.email === "string"
      ? req.body.email.trim().toLowerCase()
      : "invalid-email";
    return \`\${ipKeyGenerator(req.ip)}:\${email}\`;
  },
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many login attempts for this account from this IP. Please try again in 15 minutes.",
  },
});

const loginIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many login attempts from this IP. Please try again in 15 minutes.",
  },
});

`;

let updated = source.slice(0, start) + replacement + source.slice(end);

const oldRoute = "'/api/auth/login',\n\n  loginLimiter,";
const newRoute = "'/api/auth/login',\n\n  loginIpLimiter,\n\n  loginLimiter,";

if (!updated.includes(oldRoute)) {
  throw new Error("Login route formatting differs from expected. No changes made.");
}

updated = updated.replace(oldRoute, newRoute);

fs.copyFileSync(file, backup);
fs.writeFileSync(file, updated, "utf8");

console.log("SUCCESS: Login rate limiter updated.");
console.log("Backup:", backup);
console.log("Account + IP limit: 10 attempts / 15 minutes.");
console.log("IP-wide limit: 50 attempts / 15 minutes.");
console.log("Successful requests are excluded.");
