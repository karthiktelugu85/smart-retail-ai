const mongoose = require('mongoose')

const offerSchema = new mongoose.Schema(
  {
    shopName: {
      type: String,
      required: true,
      trim: true
    },

    title: {
      type: String,
      required: true,
      trim: true
    },

    description: {
      type: String,
      required: true
    },

    category: {
      type: String,
      required: true
    },

    discount: {
      type: Number,
      required: true,
      min: 0,
      max: 100
    },

    location: {
      type: String,
      required: true
    },

    coordinates: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point'
      },

      coordinates: {
        type: [Number],
        default: undefined,
        validate: {
          validator: function (value) {
            return (
              value.length === 2 &&
              value[0] >= -180 &&
              value[0] <= 180 &&
              value[1] >= -90 &&
              value[1] <= 90
            )
          },
          message: 'Invalid GPS coordinates'
        }
      }
    },

    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    }
  },
  {
    timestamps: true
  }
)

// GPS location index for nearby searches
offerSchema.index({
  coordinates: '2dsphere'
})

module.exports = mongoose.model('Offer', offerSchema)