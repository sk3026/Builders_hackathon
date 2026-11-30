import { randomUUID, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { Router } from "express";
import db from "../db.js";
const router=Router();
const session=new Map();
const  validroles=new Set(["CUSTOMER","REVIEWER"])
const findAccount = db.prepare("SELECT * FROM accounts WHERE email = ?");
const insertAccount = db.prepare(`
  INSERT INTO accounts (
    id, full_name, email, role, password_salt, password_hash, created_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?)
`);

function hashPassword(password, salt) {
  return scryptSync(password, salt, 64).toString("hex");
}

function passwordsMatch(password, salt, storedHash) {
  const actual = Buffer.from(hashPassword(password, salt), "hex");
  const expected = Buffer.from(storedHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function secretsMatch(provided, expected) {
  const actual = Buffer.from(provided);
  const stored = Buffer.from(expected);
  return actual.length === stored.length && timingSafeEqual(actual, stored);
}

router.post("/register", (req, res, next) => {
  try {
    const fullName =
      typeof req.body?.fullName === "string" ? req.body.fullName.trim() : "";
    const email =
      typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";
    const role = req.body?.role;
    const password =
      typeof req.body?.password === "string" ? req.body.password : "";
    const reviewerRegistrationCode =
      typeof req.body?.reviewerRegistrationCode === "string"
        ? req.body.reviewerRegistrationCode
        : "";

    if (!fullName) {
      return res.status(400).json({ error: "Full name is required" });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: "A valid email is required" });
    }
    if (!validroles.has(role)) {
      return res.status(400).json({
        error: 'Role must be "CUSTOMER" or "REVIEWER"',
      });
    }
    if (password.length < 8) {
      return res.status(400).json({
        error: "Password must be at least 8 characters",
      });
    }
    if (role === "REVIEWER") {
      const expectedCode = process.env.REVIEWER_REGISTRATION_CODE ?? "";
      if (
        !expectedCode ||
        !secretsMatch(reviewerRegistrationCode, expectedCode)
      ) {
        return res.status(403).json({
          error: "A valid reviewer registration code is required",
        });
      }
    }
    if (findAccount.get(email)) {
      return res.status(409).json({
        error: "An account already exists for this email",
      });
    }

    const salt = randomBytes(16).toString("hex");
    const accountId = randomUUID();
    insertAccount.run(
      accountId,
      fullName,
      email,
      role,
      salt,
      hashPassword(password, salt),
      new Date().toISOString(),
    );

    const token = `sim-jwt-${randomUUID()}`;
    const user = { id: accountId, fullName, email, role };
    session.set(token, user);

    return res.status(201).json({ token, user });
  } catch (error) {
    return next(error);
  }
});

router.post("/login", (req, res, next) => {
  try {
    const email =
      typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";
    const role = req.body?.role;
    const password =
      typeof req.body?.password === "string" ? req.body.password : "";

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: "A valid email is required" });
    }

    if (!validroles.has(role)) {
      return res.status(400).json({
        error: 'Role must be "CUSTOMER" or "REVIEWER"'
      });
    }

    const account = findAccount.get(email);
    if (
      account &&
      account.role === role &&
      passwordsMatch(password, account.password_salt, account.password_hash)
    ) {
      const token = `sim-jwt-${randomUUID()}`;
      const user = {
        id: account.id,
        fullName: account.full_name,
        email: account.email,
        role: account.role,
      };
      session.set(token, user);
      return res.json({ token, user });
    }

    return res.status(401).json({
      error: "Email, password, or role is incorrect",
    });
  } catch (error) {
    return next(error);
  }
});
export function requireRole(...allowedRoles){
    return (req,res,next)=>{    
        try{
            const auth = req.get("authorization") ?? "";
            const [scheme, token] = auth.split(" ");

      if (scheme !== "Bearer" || !token) {
        return res.status(401).json({ error: "Bearer token is required" });
      }

      const user = session.get(token);

      if (!user) {
        return res.status(401).json({ error: "Invalid or expired token" });
      }

      if (!allowedRoles.includes(user.role)) {
        return res.status(403).json({ error: "Insufficient role" });
      }

      req.user = user;
      return next();
        }catch(error){
            return next(error);
        }

    }
}
export default router;