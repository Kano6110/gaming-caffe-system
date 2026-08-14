import express from "express";
import authRoutes from "./routes/auth.routes";
import computerRoutes from "./routes/computer.routes";
import sessionRoutes from "./routes/session.routes";
import playtime from "./routes/playtime.routes";
const app= express();


app.use(express.json());
app.use("/auth", authRoutes);

app.use("/comp",computerRoutes);
app.use("/sessions", sessionRoutes);

app.use("/playtime",playtime)

app.get("/", (req, res) => {
  res.send("Hello World!");
});


export default app;