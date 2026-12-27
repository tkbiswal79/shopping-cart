const originalExit = process.exit;
process.exit = (code) => {
  console.trace(`process.exit(${code}) called from:`);
  originalExit(code);
};
// 1. Load environment variables first
require("dotenv").config();

// 2. Core & third-party imports
const fs = require("fs");
const path = require("path");
const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const morgan = require("morgan");
const swaggerUi = require("swagger-ui-express");
const pathToSwaggerUi = require("swagger-ui-dist").absolutePath();

// 3. Local module imports
const connectDB = require("./config/db");
const logger = require("./utils/logger");
const swaggerSpecs = require("./swaggerOptions");
const userRoutes = require("./routes/userRoutes");
const cartRoutes = require("./routes/cartRoutes");
const { notFound, errorHandler } = require("./middleware/errorHandler");

// 4. Initialize app & configuration
const app = express();
const PORT = process.env.PORT || 2060;

const corsOptions = {
  origin: "http://localhost:5173",
  credentials: true,
  methods: "GET,POST,PUT,DELETE,PATCH,OPTIONS",
};

const accessLogStream = fs.createWriteStream(
  path.join(__dirname, "access.log"),
  { flags: "a" }
);

// 5. Custom Morgan tokens
morgan.token("res-content-type", (req, res) => res.getHeader("Content-Type") || "none");
morgan.token("req-content-type", (req) => req.headers["content-type"] || "none");

// 6. Global middleware (CORS, body parsers, cookies)
app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// 7. Documentation & health check routes
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpecs));
app.get("/ping", (req, res) => {
  res.send("pong");
});

// 8. Route-specific logging & API routes
app.use(
  "/api/user/login",
  morgan(":method :url :status :res[content-length] - :response-time ms", {
    stream: {
      write: (message) => logger.info(message.trim()),
    },
  })
);

app.use("/api/user", userRoutes);
app.use("/api/cart", cartRoutes);

// 9. Error handling middleware (must come after all routes)
app.use(notFound);
app.use(errorHandler);

// 10. Connect to database and start server
const startServer = async () => {
  try {
    await connectDB();
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (err) {
    console.error("Failed to start server:", err.message);
    process.exit(1);
  }
};

startServer();
