
const mongoose = require('mongoose')

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    password: {
      type: String,
      required: true
    },
    role: {
      type: String,
      enum: ['shopOwner'],
      default: 'shopOwner'
    },

    // Forgot password OTP details
    resetOtpHash: {
      type: String,
      select: false
    },
    resetOtpExpiresAt: {
      type: Date,
      select: false
    },
    resetOtpAttempts: {
      type: Number,
      default: 0,
      select: false
    },
    resetOtpRequestedAt: {
      type: Date,
      select: false
    }
  },
  { timestamps: true }
)

const User = mongoose.model('User', userSchema)

module.exports = User
