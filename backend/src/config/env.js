export const validateEnv = () => {
  const required = ["MONGODB_URI", "JWT_SECRET", "CLIENT_URL"];

  const missing = required.filter((name) => !process.env[name]?.trim());

  if (missing.length > 0) {
    throw new Error(
      `Faltan variables de entorno requeridas: ${missing.join(", ")}`
    );
  }

  if (process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET debe tener al menos 32 caracteres");
  }

  const clientOrigins = process.env.CLIENT_URL.split(",").map((origin) =>
    origin.trim()
  );
  for (const origin of clientOrigins) {
    let parsedOrigin;
    try {
      parsedOrigin = new URL(origin);
    } catch {
      throw new Error("CLIENT_URL debe contener URL absolutas válidas");
    }

    if (!["http:", "https:"].includes(parsedOrigin.protocol)) {
      throw new Error("CLIENT_URL debe usar HTTP o HTTPS");
    }
  }
};
