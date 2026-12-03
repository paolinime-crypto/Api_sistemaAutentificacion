import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    // Información personal
    name: {
      type: String,
      required: [true, "El nombre es obligatorio"],
      trim: true,
      minlength: 3,
      maxlength: 100,
    },

    // Correo electrónico
    email: {
      type: String,
      required: [true, "El correo es obligatorio"],
      unique: true,
      lowercase: true,
      trim: true,
    },

    // Contraseña protegida
    password: {
      type: String,
      required: true,
      select: false,
    },

    // Roles del sistema
    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },

    // Verificación del correo
    isEmailVerified: {
      type: Boolean,
      default: false,
    },

    avatarUrl: {
      type: String,
      default: null,
      maxlength: 2048,
    },

    // Estado de la cuenta
    isActive: {
      type: Boolean,
      default: true,
    },

    // Seguridad de inicio de sesión
    failedLoginAttempts: {
      type: Number,
      default: 0,
    },

    // Fecha hasta la que permanece bloqueada
    lockUntil: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const User = mongoose.model("User", userSchema);

export default User;
