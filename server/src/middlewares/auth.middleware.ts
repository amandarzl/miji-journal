import { Request, Response, NextFunction } from "express";
import { User } from "@supabase/supabase-js";
import { supabaseAdmin } from "../config/supabase";

declare global {
  namespace Express {
    interface Request {
      user?: User;
      token?: string;
    }
  }
}

export const requireAuth = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res
        .status(401)
        .json({ error: "Missing or malformed authorization header" });
      return;
    }

    const token = authHeader.split(" ")[1];
    const { data, error } = await supabaseAdmin.auth.getUser(token);

    if (error || !data.user) {
      res.status(401).json({ error: "Invalid or expired Supabase JWT" });
      return;
    }

    req.user = data.user;
    req.token = token;
    next();
  } catch (err) {
    console.error("Auth middleware error:", err);
    res
      .status(500)
      .json({ error: "Internal server error during authentication" });
  }
};
