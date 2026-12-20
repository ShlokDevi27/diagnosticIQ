import "dotenv/config";

import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";

import { connectDb } from "./db.js";
import { router } from "./routes.js";
import { runSeed } from "./seed.js";

const app = express();
const port = Number(process.env.PORT || 4000);

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
    credentials: true,
  }),
);
app.use(express.json());
app.use(cookieParser());
app.use("/api", router);

await connectDb();
if (!process.env.MONGODB_URI?.trim()) {
  await runSeed({ reset: false });
}
app.listen(port, () => {
  console.log(`DiagnosticIQ API listening on http://localhost:${port}`);
});
