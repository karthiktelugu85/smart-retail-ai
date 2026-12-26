import axios from 'axios'

const API_URL = 'https://smart-retail-ai-bbgv.onrender.com/api/offers'

const offerAPI = axios.create({
  baseURL: API_URL
})

// Automatically attach login token
offerAPI.interceptors.request.use((config) => {
  const token = localStorage.getItem('smartRetailToken')

  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  return config
})

// Get all offers
export const getOffers = async () => {
  const response = await offerAPI.get('/')
  return response.data
}

// Get logged-in owner's offers
export const getMyOffers = async () => {
  const response = await offerAPI.get('/my')
  return response.data
}

// Get nearby offers using GPS
export const getNearbyOffers = async (
  longitude,
  latitude,
  maxDistance = 5000
) => {
  const response = await offerAPI.get('/nearby', {
    params: {
      longitude,
      latitude,
      maxDistance
    }
  })

  return response.data
}

// Get recommended offers
export const getRecommendedOffers = async (category = '') => {
  const response = await offerAPI.get('/recommendations', {
    params: {
      category
    }
  })

  return response.data
}

// Add a new offer
export const addOffer = async (offerData) => {
  const response = await offerAPI.post('/', offerData)
  return response.data
}

// Update an offer
export const updateOffer = async (id, offerData) => {
  const response = await offerAPI.put(`/${id}`, offerData)
  return response.data
}

// Delete an offer
export const deleteOffer = async (id) => {
  const response = await offerAPI.delete(`/${id}`)
  return response.data
}