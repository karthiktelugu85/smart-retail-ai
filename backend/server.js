const express = require('express')
const cors = require('cors')
const mongoose = require('mongoose')
require('dotenv').config()

const app = express()

// Middleware
app.use(cors())
app.use(express.json())

// Import routes
const offerRoutes = require('./routes/offerRoutes')
const authRoutes = require('./routes/authRoutes')

// Connect routes
app.use('/api/offers', offerRoutes)
app.use('/api/auth', authRoutes)

// Test API
app.get('/', (req, res) => {
  res.send('Smart Retail AI Backend is Running!')
})

// Server configuration
const PORT = process.env.PORT || 5000

// MongoDB connection
mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log('MongoDB connected successfully')

    app.listen(PORT, () => {
      console.log(`Smart Retail AI Backend running on http://localhost:${PORT}`)
    })
  })
  .catch((error) => {
    console.error('MongoDB connection failed:')
    console.error(error.message)
  })