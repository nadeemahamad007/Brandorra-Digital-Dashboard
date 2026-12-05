const fs = require("fs");
const file = "./index.js";
let source = fs.readFileSync(file, "utf8");

if (!source.includes("import rateLimit, { ipKeyGenerator } from 'express-rate-limit';")) {
  if (!source.includes("import rateLimit from 'express-rate-limit';")) {
    console.error("STOP: Rate-limit import not found.");
    process.exit(1);
  }
  source = source.replace(
    "import rateLimit from 'express-rate-limit';",
    "import rateLimit, { ipKeyGenerator } from 'express-rate-limit';"
  );
}

const limiterPattern = /const employeePasswordResetLimiter\s*=\s*rateLimit\(\{[\s\S]*?\}\);/;
const matches = source.match(limiterPattern);

if (!matches || matches.length !== 1) {
  console.error("STOP: Expected exactly one employee reset limiter. No file saved.");
  process.exit(1);
}

const replacement = `const employeePasswordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  keyGenerator: (req) => \`\${ipKeyGenerator(req.ip)}:\${req.params.id}\`,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many reset attempts for this employee from this IP. Please try again in 15 minutes.',
  },
});

const employeePasswordResetIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many employee password reset requests from this IP. Please try again in 15 minutes.',
  },
});`;

source = source.replace(limiterPattern, replacement);

const routePattern = /(\s+requireOwner,\s*\r?\n)(\s+employeePasswordResetLimiter,)/;
if (!routePattern.test(source)) {
  console.error("STOP: Expected password-reset route sequence not found. No file saved.");
  process.exit(1);
}

source = source.replace(
  routePattern,
  "$1  employeePasswordResetIpLimiter,\n$2"
);

fs.writeFileSync(file, source, "utf8");
console.log("PATCH APPLIED: Per-employee and per-IP reset limits configured.");
