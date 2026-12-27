
const express = require('express')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const crypto = require('crypto')
const nodemailer = require('nodemailer')
const User = require('../models/User')

const router = express.Router()

// Email configuration
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_APP_PASSWORD
  }
})

// SHOP OWNER REGISTRATION
router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body

    if (!name || !email || !password) {
      return res.status(400).json({
        message: 'Name, email and password are required'
      })
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: 'Password must be at least 8 characters'
      })
    }

    const normalizedEmail = email.trim().toLowerCase()

    const existingUser = await User.findOne({
      email: normalizedEmail
    })

    if (existingUser) {
      return res.status(409).json({
        message: 'Email already registered'
      })
    }

    const hashedPassword = await bcrypt.hash(password, 12)

    const newUser = new User({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: 'shopOwner'
    })

    await newUser.save()

    res.status(201).json({
      message: 'Shop owner registered successfully'
    })
  } catch (error) {
    console.error('Registration error:', error.message)
    res.status(500).json({
      message: 'Registration failed'
    })
  }
})

// SHOP OWNER LOGIN
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body

    if (!email || !password) {
      return res.status(400).json({
        message: 'Email and password are required'
      })
    }

    const normalizedEmail = email.trim().toLowerCase()

    const user = await User.findOne({
      email: normalizedEmail
    })

    if (!user) {
      return res.status(401).json({
        message: 'Invalid email or password'
      })
    }

    const passwordMatch = await bcrypt.compare(
      password,
      user.password
    )

    if (!passwordMatch) {
      return res.status(401).json({
        message: 'Invalid email or password'
      })
    }

    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET is not configured')
    }

    const token = jwt.sign(
      {
        userId: user._id,
        role: user.role
      },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    )

    res.status(200).json({
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    })
  } catch (error) {
    console.error('Login error:', error.message)
    res.status(500).json({
      message: 'Login failed'
    })
  }
})

// FORGOT PASSWORD - SEND OTP
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body

    if (!email || typeof email !== 'string') {
      return res.status(400).json({
        message: 'Please enter your registered email'
      })
    }

    const normalizedEmail = email.trim().toLowerCase()

    const user = await User.findOne({
      email: normalizedEmail
    }).select(
      '+resetOtpHash +resetOtpExpiresAt +resetOtpAttempts +resetOtpRequestedAt'
    )

    // Generic response avoids revealing whether an account exists.
    if (!user) {
      return res.status(200).json({
        message: 'If the email is registered, an OTP will be sent.'
      })
    }

    // Allow one OTP request per 60 seconds.
    if (
      user.resetOtpRequestedAt &&
      Date.now() - user.resetOtpRequestedAt.getTime() < 60000
    ) {
      return res.status(429).json({
        message: 'Please wait 60 seconds before requesting another OTP.'
      })
    }

    const otp = crypto.randomInt(100000, 1000000).toString()

    user.resetOtpHash = crypto
      .createHash('sha256')
      .update(otp)
      .digest('hex')

    user.resetOtpExpiresAt = new Date(Date.now() + 10 * 60 * 1000)
    user.resetOtpAttempts = 0
    user.resetOtpRequestedAt = new Date()

    await user.save()

    try {
      await transporter.sendMail({
        from: `"Smart Retail AI" <${process.env.EMAIL_USER}>`,
        to: user.email,
        subject: 'Your Smart Retail AI password reset OTP',
        text: `Your password reset OTP is ${otp}. It expires in 10 minutes. If you did not request this, please ignore this email.`,
        html: `
          <div style="font-family:Arial,sans-serif;max-width:500px;margin:auto;padding:25px;color:#222">
            <h2 style="color:#2563eb">Smart Retail AI</h2>
            <h3>Password Reset Request</h3>
            <p>Use the following OTP to reset your password:</p>
            <div style="font-size:32px;font-weight:bold;letter-spacing:8px;padding:18px;background:#f1f5f9;text-align:center">
              ${otp}
            </div>
            <p>This OTP expires in <b>10 minutes</b>.</p>
            <p>If you did not request this, you can ignore this email.</p>
            <hr/>
            <p style="font-size:12px;color:#777">Smart Retail AI Support</p>
          </div>
        `
      })
    } catch (mailError) {
      user.resetOtpHash = undefined
      user.resetOtpExpiresAt = undefined
      user.resetOtpAttempts = 0
      user.resetOtpRequestedAt = undefined
      await user.save()

      console.error('OTP email error:', mailError.message)

      return res.status(500).json({
        message: 'Unable to send OTP email. Please try again later.'
      })
    }

    return res.status(200).json({
      message: 'If the email is registered, an OTP will be sent.'
    })
  } catch (error) {
    console.error('Forgot password error:', error.message)
    return res.status(500).json({
      message: 'Unable to process your request.'
    })
  }
})

// RESET PASSWORD - VERIFY OTP
router.post('/reset-password', async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body

    if (!email || !otp || !newPassword) {
      return res.status(400).json({
        message: 'Email, OTP and new password are required'
      })
    }

    if (!/^\d{6}$/.test(String(otp))) {
      return res.status(400).json({
        message: 'Please enter a valid 6-digit OTP'
      })
    }

    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      return res.status(400).json({
        message: 'Password must be at least 8 characters'
      })
    }

    const normalizedEmail = email.trim().toLowerCase()

    const user = await User.findOne({
      email: normalizedEmail
    }).select(
      '+resetOtpHash +resetOtpExpiresAt +resetOtpAttempts'
    )

    if (!user || !user.resetOtpHash) {
      return res.status(400).json({
        message: 'Invalid or expired OTP. Request a new OTP.'
      })
    }

    if (user.resetOtpExpiresAt < new Date()) {
      user.resetOtpHash = undefined
      user.resetOtpExpiresAt = undefined
      user.resetOtpAttempts = 0
      await user.save()

      return res.status(400).json({
        message: 'OTP expired. Please request a new OTP.'
      })
    }

    if (user.resetOtpAttempts >= 5) {
      user.resetOtpHash = undefined
      user.resetOtpExpiresAt = undefined
      user.resetOtpAttempts = 0
      await user.save()

      return res.status(429).json({
        message: 'Too many attempts. Please request a new OTP.'
      })
    }

    const submittedHash = crypto
      .createHash('sha256')
      .update(String(otp))
      .digest('hex')

    const validOtp = crypto.timingSafeEqual(
      Buffer.from(user.resetOtpHash, 'hex'),
      Buffer.from(submittedHash, 'hex')
    )

    if (!validOtp) {
      user.resetOtpAttempts += 1
      await user.save()

      return res.status(400).json({
        message: 'Incorrect OTP. Please try again.'
      })
    }

    user.password = await bcrypt.hash(newPassword, 12)
    user.resetOtpHash = undefined
    user.resetOtpExpiresAt = undefined
    user.resetOtpAttempts = 0
    user.resetOtpRequestedAt = undefined

    await user.save()

    return res.status(200).json({
      message: 'Password reset successful. Please log in with your new password.'
    })
  } catch (error) {
    console.error('Reset password error:', error.message)
    return res.status(500).json({
      message: 'Unable to reset password.'
    })
  }
})

module.exports = router
