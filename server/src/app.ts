import express from "express";
import authRoutes from "./routes/auth.routes";
import computerRoutes from "./routes/computer.routes";
import customerRoutes from "./routes/customer.routes";
import sessionRoutes from "./routes/session.routes";
import playtime from "./routes/playtime.routes";
import adminRoutes from"./routes/ADroutes/admin.routes"
import cors from "cors";
const app= express();




app.use(cors({
  // Vite can move to the next port when another renderer is running.
  origin: [
    "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:5175",
  ],
  credentials: true,
}));

app.use(express.json());
app.use("/auth", authRoutes);

app.use("/comp",computerRoutes);
app.use("/customers", customerRoutes);
app.use("/sessions", sessionRoutes);

app.use("/playtime",playtime)

app.use("/admin", adminRoutes);

app.get("/", (req, res) => {
  res.send("Hello World!");
});


export default app;
