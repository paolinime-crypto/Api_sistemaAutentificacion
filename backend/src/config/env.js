export const validateEnv = () => {
  const required = ["MONGODB_URI", "JWT_SECRET", "CLIENT_URL"];

  if (process.env.NODE_ENV === "production") {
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
};
