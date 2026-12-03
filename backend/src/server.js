import dotenv from "dotenv";
dotenv.config();

import app from "./app.js";
import { connectDB } from "./config/database.js";
import { validateEnv } from "./config/env.js";
import mongoose from "mongoose";

const PORT = process.env.PORT || 3000;

const startServer = async () => {
  try {
    validateEnv();
    await connectDB();

    const server = app.listen(PORT, "0.0.0.0", () => {
      console.log(`Servidor ejecutándose en el puerto ${PORT}`);
    });

    const shutdown = async (signal) => {
      console.log(`Recibida ${signal}; cerrando servidor`);
      server.close(async () => {
        await mongoose.disconnect();
        process.exit(0);
      });
    };

    process.once("SIGTERM", () => shutdown("SIGTERM"));
    process.once("SIGINT", () => shutdown("SIGINT"));
  } catch (error) {
    console.error("Error al iniciar el servidor:", error.message);
    process.exit(1);
  }
};

startServer();
