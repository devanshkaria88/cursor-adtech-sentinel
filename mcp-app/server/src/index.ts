import cors from "cors";
import express from "express";
import { widgetsDevServer } from "skybridge/server";
import { mcp } from "./middleware.js";
import server from "./server.js";

const app = express();

app.use(express.json());

const nodeEnv = process.env.NODE_ENV || "development";

if (nodeEnv !== "production") {
  const { devtoolsStaticServer } = await import("@skybridge/devtools");
  app.use(await devtoolsStaticServer());
  app.use(await widgetsDevServer());
}

if (nodeEnv === "production") {
  app.use("/assets", cors());
  app.use("/assets", express.static("dist/assets"));
}

app.use(cors());
app.use(mcp(server));

// Skybridge (dev/start) injects __PORT; Alpic injects PORT. Default to 3000.
const PORT = parseInt(
  process.env.__PORT || process.env.PORT || "3000",
  10,
);

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
