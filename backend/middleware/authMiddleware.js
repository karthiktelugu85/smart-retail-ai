const jwt = require('jsonwebtoken')

const protect = (req, res, next) => {
  const authHeader = req.headers.authorization

  const token =
    authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.split(' ')[1]
      : null

  if (!token) {
    return res.status(401).json({
      message: 'Access denied. Please log in.'
    })
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET)

    const userId = decoded.id || decoded._id || decoded.userId

    if (!userId) {
      return res.status(401).json({
        message: 'Login token does not contain a user ID. Please log in again.'
      })
    }

    req.user = {
      ...decoded,
      id: userId
    }

    next()
  } catch (error) {
    return res.status(401).json({
      message: 'Invalid or expired token. Please log in again.'
    })
  }
}

module.exports = { protect }