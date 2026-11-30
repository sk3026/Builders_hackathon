import {Router} from "express";
const router=Router();
const session=new Map();
const  validroles=new Set(["CUSTOMER","REVIEWER"])
router.post("/login", (req, res, next) => {
  try {
    const email =
      typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";
    const role = req.body?.role;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: "A valid email is required" });
    }

    if (!validroles.has(role)) {
      return res.status(400).json({
        error: 'Role must be "CUSTOMER" or "REVIEWER"'
      });
    }

    const token = `sim-jwt-${Date.now()}`;
    const user = { email, role };

    session.set(token, user);

    return res.json({ token, user });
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
        return res.status(401).json({ error: "Invalid or expired demo token" });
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