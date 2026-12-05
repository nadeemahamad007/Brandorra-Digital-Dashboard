import fs from "node:fs";

const file = "./index.js";
const source = fs.readFileSync(file, "utf8");

const start = source.indexOf("const loginLimiter = rateLimit({");
const end = source.indexOf("const changePasswordLimiter = rateLimit({");

if (start < 0 || end < 0 || end <= start) {
  throw new Error("Login limiter block not found. No changes made.");
}

const routeRegex = /(['"])\/api\/auth\/login\1,\s*loginLimiter,/g;
const matches = [...source.matchAll(routeRegex)];

if (matches.length !== 1) {
  throw new Error(`Expected exactly one login route match; found ${matches.length}. No changes made.`);
}

const backup = "./index.js.pre-login-limiter-fix.bak";

if (fs.existsSync(backup)) {
  throw new Error("Backup already exists. No changes made; preserve the existing backup.");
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
updated = updated.replace(
  routeRegex,
  (match, quote) => `${quote}/api/auth/login${quote},\n\n  loginIpLimiter,\n\n  loginLimiter,`
);

fs.copyFileSync(file, backup);
fs.writeFileSync(file, updated, "utf8");

console.log("SUCCESS: Login limiter patch applied.");
console.log("Backup created:", backup);
