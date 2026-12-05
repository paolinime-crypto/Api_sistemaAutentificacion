export const validateEnv = () => {
  const required = ["MONGODB_URI", "JWT_SECRET", "CLIENT_URL"];
  const gmailOAuthVariables = [
    "GMAIL_OAUTH_CLIENT_ID",
    "GMAIL_OAUTH_CLIENT_SECRET",
    "GMAIL_OAUTH_REFRESH_TOKEN",
  ];
  const hasGmailOAuth = gmailOAuthVariables.every((name) =>
    process.env[name]?.trim()
  );
  const hasPartialGmailOAuth =
    gmailOAuthVariables.some((name) => process.env[name]?.trim()) &&
    !hasGmailOAuth;

  if (process.env.NODE_ENV === "production") {
    required.push("FRONTEND_URL");
    required.push("EMAIL_USER");

    if (hasPartialGmailOAuth) {
      throw new Error(
        "Configura GMAIL_OAUTH_CLIENT_ID, GMAIL_OAUTH_CLIENT_SECRET y GMAIL_OAUTH_REFRESH_TOKEN"
      );
    }

    if (
      !hasGmailOAuth &&
      !process.env.SMTP_HOST &&
      !process.env.EMAIL_APP_PASSWORD
    ) {
      throw new Error(
        "Configura Gmail API OAuth o SMTP_HOST/EMAIL_APP_PASSWORD para enviar correo"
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
