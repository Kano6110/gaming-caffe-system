import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth.routes";
import computerRoutes from "./routes/computer.routes";
import sessionRoutes from "./routes/session.routes";
import playtime from "./routes/playtime.routes";    
const app = express();

app.use(cors({
  origin: "http://localhost:5173",
  credentials: true,
}));

app.use(express.json());
app.use("/auth", authRoutes);
app.use("/comp", computerRoutes);
app.use("/sessions", sessionRoutes);
app.use("/playtime", playtime);