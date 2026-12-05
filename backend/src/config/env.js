export const validateEnv = () => {
  const required = ["MONGODB_URI", "JWT_SECRET", "CLIENT_URL"];

  if (process.env.NODE_ENV === "production") {
    required.push("FRONTEND_URL");
    if (!process.env.SMTP_HOST && (!process.env.EMAIL_USER || !process.env.EMAIL_APP_PASSWORD)) {
      throw new Error(
        "Configura SMTP_HOST o EMAIL_USER junto con EMAIL_APP_PASSWORD"
      );
    }
  }

  const missing = required.filter((name) => !process.env[name]?.trim());

  if (missing.length > 0) {
    throw new Error(
      `Faltan variables de entorno requeridas: ${missing.join(", ")}`
    );
  }

  if (process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET debe tener al menos 32 caracteres");
  }

  const frontendUrl = process.env.FRONTEND_URL || process.env.CLIENT_URL;
  let parsedFrontendUrl;
  try {
    parsedFrontendUrl = new URL(frontendUrl);
  } catch {
    throw new Error("FRONTEND_URL debe ser una URL absoluta válida");
  }

  if (!["http:", "https:"].includes(parsedFrontendUrl.protocol)) {
    throw new Error("FRONTEND_URL debe usar HTTP o HTTPS");
  }
};
