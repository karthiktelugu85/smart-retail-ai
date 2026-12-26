const express = require('express')
const mongoose = require('mongoose')
const router = express.Router()

const Offer = require('../models/Offer')
const { protect } = require('../middleware/authMiddleware')
// Validate GPS coordinates
const validateCoordinates = (coordinates) => {
  if (coordinates === undefined || coordinates === null) {
    return true
  }

  if (!Array.isArray(coordinates) || coordinates.length !== 2) {
    return false
  }

  const [longitude, latitude] = coordinates

  return (
    typeof longitude === 'number' &&
    typeof latitude === 'number' &&
    longitude >= -180 &&
    longitude <= 180 &&
    latitude >= -90 &&
    latitude <= 90
  )
}

// Convert coordinates into GeoJSON format
const formatCoordinates = (coordinates) => {
  if (!coordinates) return undefined

  return {
    type: 'Point',
    coordinates
  }
}

// POST - Add a new offer
router.post('/', protect, async (req, res) => {
  try {
    const {
      shopName,
      title,
      description,
      category,
      discount,
      location,
      coordinates
    } = req.body

    if (
      !shopName ||
      !title ||
      !description ||
      !category ||
      discount === undefined ||
      !location
    ) {
      return res.status(400).json({
        message: 'Please provide all required offer details'
      })
    }

    if (
      !Number.isFinite(Number(discount)) ||
      Number(discount) < 0 ||
      Number(discount) > 100
    ) {
      return res.status(400).json({
        message: 'Discount must be between 0 and 100'
      })
    }

    if (!validateCoordinates(coordinates)) {
      return res.status(400).json({
        message: 'Invalid GPS coordinates'
      })
    }

    const offer = await Offer.create({
      shopName,
      title,
      description,
      category,
      discount: Number(discount),
      location,
      coordinates: formatCoordinates(coordinates),
      owner: req.user.id
    })

    return res.status(201).json({
      message: 'Offer created successfully',
      offer
    })
  } catch (error) {
    console.error('ADD OFFER ERROR:', error)

    return res.status(500).json({
      message: 'Failed to create offer',
      error: error.message
    })
  }
})

// GET - Nearby offers using GPS
router.get('/nearby', async (req, res) => {
  try {
    const longitude = Number(req.query.longitude)
    const latitude = Number(req.query.latitude)
    const maxDistance = Number(req.query.maxDistance || 5000)

    if (
      !Number.isFinite(longitude) ||
      !Number.isFinite(latitude) ||
      longitude < -180 ||
      longitude > 180 ||
      latitude < -90 ||
      latitude > 90 ||
      !Number.isFinite(maxDistance) ||
      maxDistance <= 0
    ) {
      return res.status(400).json({
        message: 'Valid longitude, latitude and maxDistance are required'
      })
    }

    const offers = await Offer.find({
      coordinates: {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [longitude, latitude]
          },
          $maxDistance: Math.min(maxDistance, 50000)
        }
      }
    })

    return res.status(200).json(offers)
  } catch (error) {
    console.error('NEARBY OFFERS ERROR:', error)

    return res.status(500).json({
      message: 'Failed to get nearby offers',
      error: error.message
    })
  }
})

// GET - Recommended offers
router.get('/recommendations', async (req, res) => {
  try {
    const preferredCategory = req.query.category

    const offers = await Offer.find()

    const recommendations = offers
      .map((offer) => {
        let score = 0

        // Give 50 points if category matches
        if (
          preferredCategory &&
          offer.category.toLowerCase() ===
          preferredCategory.toLowerCase()
        ) {
          score += 50
        }

        // Give points based on discount
        score += Number(offer.discount) * 0.5

        return {
          ...offer.toObject(),
          recommendationScore: Math.round(score)
        }
      })
      .sort((a, b) =>
        b.recommendationScore - a.recommendationScore
      )

    return res.status(200).json(recommendations)
  } catch (error) {
    console.error('RECOMMENDATION ERROR:', error)

    return res.status(500).json({
      message: 'Failed to get recommendations',
      error: error.message
    })
  }
})

// GET - All offers
router.get('/', async (req, res) => {
  try {
    const offers = await Offer.find().sort({ createdAt: -1 })

    return res.status(200).json(offers)
  } catch (error) {
    console.error('GET OFFERS ERROR:', error)

    return res.status(500).json({
      message: 'Failed to get offers',
      error: error.message
    })
  }
})

// GET - Offers created by logged-in owner
router.get('/my', protect, async (req, res) => {
  try {
    const offers = await Offer.find({
      owner: req.user.id
    }).sort({ createdAt: -1 })

    return res.status(200).json(offers)
  } catch (error) {
    console.error('MY OFFERS ERROR:', error)

    return res.status(500).json({
      message: 'Failed to get your offers',
      error: error.message
    })
  }
})

// PUT - Update an offer
router.put('/:id', protect, async (req, res) => {
  try {
    const { id } = req.params

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: 'Invalid offer ID'
      })
    }

    const offer = await Offer.findOne({
      _id: id,
      owner: req.user.id
    })

    if (!offer) {
      return res.status(404).json({
        message: 'Offer not found or you are not authorized'
      })
    }

    const {
      shopName,
      title,
      description,
      category,
      discount,
      location,
      coordinates
    } = req.body

    if (
      discount !== undefined &&
      (
        !Number.isFinite(Number(discount)) ||
        Number(discount) < 0 ||
        Number(discount) > 100
      )
    ) {
      return res.status(400).json({
        message: 'Discount must be between 0 and 100'
      })
    }

    if (
      coordinates !== undefined &&
      !validateCoordinates(coordinates)
    ) {
      return res.status(400).json({
        message: 'Invalid GPS coordinates'
      })
    }

    if (shopName !== undefined) offer.shopName = shopName
    if (title !== undefined) offer.title = title
    if (description !== undefined) offer.description = description
    if (category !== undefined) offer.category = category
    if (discount !== undefined) offer.discount = Number(discount)
    if (location !== undefined) offer.location = location

    if (coordinates !== undefined) {
      offer.coordinates = formatCoordinates(coordinates)
    }

    await offer.save()

    return res.status(200).json({
      message: 'Offer updated successfully',
      offer
    })
  } catch (error) {
    console.error('UPDATE OFFER ERROR:', error)

    return res.status(500).json({
      message: 'Failed to update offer',
      error: error.message
    })
  }
})

// DELETE - Delete an offer
router.delete('/:id', protect, async (req, res) => {
  try {
    const { id } = req.params

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: 'Invalid offer ID'
      })
    }

    const offer = await Offer.findOneAndDelete({
      _id: id,
      owner: req.user.id
    })

    if (!offer) {
      return res.status(404).json({
        message: 'Offer not found or you are not authorized'
      })
    }

    return res.status(200).json({
      message: 'Offer deleted successfully'
    })
  } catch (error) {
    console.error('DELETE OFFER ERROR:', error)

    return res.status(500).json({
      message: 'Failed to delete offer',
      error: error.message
    })
  }
})

module.exports = router
