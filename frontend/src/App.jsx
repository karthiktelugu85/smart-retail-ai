import { useState, useEffect } from 'react'
import './App.css'
import {
  getOffers,
  getMyOffers,
  getNearbyOffers,
  addOffer,
  updateOffer,
  deleteOffer
} from './api/offerApi'

const emptyForm = {
  shopName: '',
  title: '',
  description: '',
  category: 'Fashion',
  discount: '',
  location: '',
  coordinates: null
}

function App() {
  const [offers, setOffers] = useState([])
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [view, setView] = useState('customer')
  const [selectedOffer, setSelectedOffer] = useState(null)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const [gpsLoading, setGpsLoading] = useState(false)
  const [gpsMessage, setGpsMessage] = useState('')
  const [nearbyMode, setNearbyMode] = useState(false)

  // Customer personalization is saved in this browser.
  const [customerLocation, setCustomerLocation] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('smartRetailCustomerLocation')) || null
    } catch {
      return null
    }
  })
  const [preferredCategories, setPreferredCategories] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('smartRetailPreferredCategories')) || []
    } catch {
      return []
    }
  })
  const [interestedOfferIds, setInterestedOfferIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('smartRetailInterestedOffers')) || []
    } catch {
      return []
    }
  })

  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm)

  // Authentication state
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('smartRetailUser')) || null
    } catch {
      return null
    }
  })

  const [token, setToken] = useState(
    () => localStorage.getItem('smartRetailToken') || ''
  )

  const [authMode, setAuthMode] = useState('login')
  const [authName, setAuthName] = useState('')
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState('')
  const [authMessage, setAuthMessage] = useState('')
  const [authStep, setAuthStep] = useState('login')
  const [resetOtp, setResetOtp] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')

  const categories = [
    { name: 'Fashion', image: '👕' },
    { name: 'Electronics', image: '📱' },
    { name: 'Groceries', image: '🛒' },
    { name: 'Food', image: '🍔' },
    { name: 'Beauty', image: '💄' }
  ]

  // Fetch public offers or the logged-in owner's offers
  const fetchOffers = async (targetView = view) => {
    try {
      setLoading(true)

      let data

      if (targetView === 'owner') {
        if (!user || !token) {
          setOffers([])
          return
        }

        data = await getMyOffers()
      } else {
        data = await getOffers()
      }

      setOffers(data)
      setError('')
    } catch (err) {
      console.error(err)
      setError(
        err.response?.data?.message ||
        'Unable to load offers. Check your backend connection.'
      )
    } finally {
      setLoading(false)
    }
  }

  // Load the correct offers whenever the page or login changes
  useEffect(() => {
    fetchOffers(view)
  }, [view, user, token])

  // Register and login
  const handleAuthSubmit = async (e) => {
    e.preventDefault()

    setAuthError('')
    setAuthMessage('')

    if (!authEmail.trim() || !authPassword) {
      setAuthError('Please enter your email and password.')
      return
    }

    if (authMode === 'register' && !authName.trim()) {
      setAuthError('Please enter your name.')
      return
    }

    try {
      setAuthLoading(true)

      const endpoint =
        authMode === 'register' ? 'register' : 'login'

      const body =
        authMode === 'register'
          ? {
              name: authName.trim(),
              email: authEmail.trim().toLowerCase(),
              password: authPassword
            }
          : {
              email: authEmail.trim().toLowerCase(),
              password: authPassword
            }

      const response = await fetch(
        `https://smart-retail-ai-bbgv.onrender.com/api/auth/${endpoint}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(body)
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Authentication failed.')
      }

      if (authMode === 'register') {
        setAuthMode('login')
        setAuthPassword('')
        setAuthMessage(
          'Registration successful! Please log in with your account.'
        )
        return
      }

      localStorage.setItem('smartRetailToken', data.token)
      localStorage.setItem(
        'smartRetailUser',
        JSON.stringify(data.user)
      )

      setToken(data.token)
      setUser(data.user)
      setAuthPassword('')
      setAuthError('')
      setAuthMessage('')
      setView('owner')
    } catch (err) {
      console.error(err)
      setAuthError(err.message || 'Unable to connect to the server.')
    } finally {
      setAuthLoading(false)
    }
  }


  // Request a password reset OTP by email
  const handleForgotPassword = async (e) => {
    e.preventDefault()
    setAuthError('')
    setAuthMessage('')

    if (!authEmail.trim()) {
      setAuthError('Please enter your registered email address.')
      return
    }

    try {
      setAuthLoading(true)
      const response = await fetch(
        'https://smart-retail-ai-bbgv.onrender.com/api/auth/forgot-password',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: authEmail.trim().toLowerCase()
          })
        }
      )

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.message || 'Unable to send OTP.')
      }

      setAuthStep('reset')
      setAuthMessage(data.message || 'If an account exists for this email, an OTP has been sent.')
    } catch (err) {
      setAuthError(err.message || 'Unable to send OTP. Please try again.')
    } finally {
      setAuthLoading(false)
    }
  }

  // Verify the OTP and save the new password
  const handleResetPassword = async (e) => {
    e.preventDefault()
    setAuthError('')
    setAuthMessage('')

    if (!/^\d{6}$/.test(resetOtp)) {
      setAuthError('Please enter the 6-digit OTP.')
      return
    }

    if (newPassword.length < 8) {
      setAuthError('Your new password must contain at least 8 characters.')
      return
    }

    if (newPassword !== confirmNewPassword) {
      setAuthError('The passwords do not match.')
      return
    }

    try {
      setAuthLoading(true)
      const response = await fetch(
        'https://smart-retail-ai-bbgv.onrender.com/api/auth/reset-password',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: authEmail.trim().toLowerCase(),
            otp: resetOtp,
            newPassword
          })
        }
      )

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.message || 'Unable to reset password.')
      }

      setAuthStep('login')
      setAuthMode('login')
      setResetOtp('')
      setNewPassword('')
      setConfirmNewPassword('')
      setAuthPassword('')
      setAuthMessage('Password reset successful. Please log in with your new password.')
    } catch (err) {
      setAuthError(err.message || 'Unable to reset password. Please try again.')
    } finally {
      setAuthLoading(false)
    }
  }

  // Logout
  const handleLogout = () => {
    localStorage.removeItem('smartRetailToken')
    localStorage.removeItem('smartRetailUser')

    setToken('')
    setUser(null)
    setView('customer')
    setFormOpen(false)
    setEditingId(null)
    setForm(emptyForm)
    setMessage('You have logged out successfully.')
  }

  const handleAdd = () => {
    if (!user || !token) {
      setView('owner')
      setAuthError('Please log in to manage offers.')
      return
    }

    setEditingId(null)
    setForm(emptyForm)
    setMessage('')
    setError('')
    setGpsMessage('')
    setFormOpen(true)
  }

  const handleEdit = (offer) => {
    setEditingId(offer._id)

    setForm({
      shopName: offer.shopName,
      title: offer.title,
      description: offer.description,
      category: offer.category,
      discount: offer.discount,
      location: offer.location,
      coordinates: offer.coordinates?.coordinates || null
    })

    setMessage('')
    setError('')
    setGpsMessage('')
    setFormOpen(true)
  }

  const handleChange = (e) => {
    const { name, value } = e.target

    setForm((previousForm) => ({
      ...previousForm,
      [name]: value
    }))
  }

  // Get shop GPS location
  const handleShopLocation = () => {
    setGpsMessage('')

    if (!navigator.geolocation) {
      setGpsMessage('Geolocation is not supported by this browser.')
      return
    }

    setGpsLoading(true)

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setForm((previousForm) => ({
          ...previousForm,
          coordinates: [
            position.coords.longitude,
            position.coords.latitude
          ]
        }))

        setGpsMessage('Shop GPS location saved for this offer.')
        setGpsLoading(false)
      },
      (error) => {
        setGpsMessage(
          error.code === 1
            ? 'Location permission was denied. Please allow location access.'
            : 'Unable to get your location. Please try again.'
        )
        setGpsLoading(false)
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000
      }
    )
  }

  // Find offers within 5 km of customer location
  const handleFindNearby = () => {
    setGpsMessage('')

    if (!navigator.geolocation) {
      setGpsMessage('Geolocation is not supported by this browser.')
      return
    }

    setGpsLoading(true)

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const location = {
            longitude: position.coords.longitude,
            latitude: position.coords.latitude
          }

          localStorage.setItem('smartRetailCustomerLocation', JSON.stringify(location))
          setCustomerLocation(location)

          const nearby = await getNearbyOffers(
            location.longitude,
            location.latitude,
            5000
          )

          setOffers(nearby)
          setNearbyMode(true)
          setSelectedCategory('All')
          setSearch('')
          setError('')

          setGpsMessage(
            nearby.length
              ? `Found ${nearby.length} nearby offer(s) within 5 km.`
              : 'No nearby offers found. Shop owners need to add their shop GPS location.'
          )
        } catch (err) {
          console.error(err)
          setGpsMessage(
            err.response?.data?.message ||
            'Unable to find nearby offers.'
          )
        } finally {
          setGpsLoading(false)
        }
      },
      (error) => {
        setGpsMessage(
          error.code === 1
            ? 'Location permission was denied. Please allow location access.'
            : 'Unable to get your location. Please try again.'
        )
        setGpsLoading(false)
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000
      }
    )
  }

  // Add or update an offer
  const handleSubmit = async (e) => {
    e.preventDefault()
    setMessage('')
    setError('')

    const discount = Number(form.discount)

    if (!Number.isFinite(discount) || discount < 0 || discount > 100) {
      setError('Discount must be between 0 and 100.')
      return
    }

    const offerData = {
      ...form,
      discount
    }

    try {
      setSaving(true)

      if (editingId) {
        await updateOffer(editingId, offerData)
        setMessage('Offer updated successfully!')
      } else {
        await addOffer(offerData)
        setMessage('Offer added successfully!')
      }

      setFormOpen(false)
      setForm(emptyForm)
      setEditingId(null)

      await fetchOffers('owner')
    } catch (err) {
      console.error(err)
      setError(err.response?.data?.message || 'Unable to save offer.')
    } finally {
      setSaving(false)
    }
  }

  // Delete an offer
  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this offer?'
    )

    if (!confirmed) return

    setMessage('')
    setError('')

    try {
      await deleteOffer(id)
      setMessage('Offer deleted successfully!')

      if (editingId === id) {
        setFormOpen(false)
        setEditingId(null)
      }

      await fetchOffers('owner')
    } catch (err) {
      console.error(err)
      setError(err.response?.data?.message || 'Unable to delete offer.')
    }
  }

  // Open the details page for a selected offer.
  const openOfferDetails = (offer) => {
    setSelectedOffer(offer)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const closeOfferDetails = () => {
    setSelectedOffer(null)
  }

  // Toggle a customer's favourite category.
  const togglePreferredCategory = (categoryName) => {
    setPreferredCategories((current) => {
      const updated = current.includes(categoryName)
        ? current.filter((item) => item !== categoryName)
        : [...current, categoryName]

      localStorage.setItem(
        'smartRetailPreferredCategories',
        JSON.stringify(updated)
      )
      return updated
    })
  }

  // Save the customer's interest in an offer and its category.
  const handleInterested = (offer) => {
    setInterestedOfferIds((current) => {
      const updated = [offer._id, ...current.filter((id) => id !== offer._id)].slice(0, 30)
      localStorage.setItem('smartRetailInterestedOffers', JSON.stringify(updated))
      return updated
    })

    if (offer.category && !preferredCategories.includes(offer.category)) {
      togglePreferredCategory(offer.category)
    }

    setMessage(`We'll use your interest in ${offer.title} to improve recommendations.`)
  }

  // Calculate distance between the customer and a shop using GPS coordinates.
  const getDistanceKm = (customer, offer) => {
    const shopCoordinates = offer.coordinates?.coordinates

    if (
      !customer ||
      !Array.isArray(shopCoordinates) ||
      shopCoordinates.length !== 2
    ) {
      return null
    }

    const [shopLongitude, shopLatitude] = shopCoordinates
    const toRadians = (degrees) => (degrees * Math.PI) / 180
    const earthRadiusKm = 6371

    const latitudeDifference = toRadians(shopLatitude - customer.latitude)
    const longitudeDifference = toRadians(shopLongitude - customer.longitude)

    const a =
      Math.sin(latitudeDifference / 2) ** 2 +
      Math.cos(toRadians(customer.latitude)) *
        Math.cos(toRadians(shopLatitude)) *
        Math.sin(longitudeDifference / 2) ** 2

    return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  }

  // Rank offers using category preferences, saved interests, discount and GPS distance.
  const personalizedOffers = [...offers]
    .map((offer) => {
      let score = 0
      const distanceKm = getDistanceKm(customerLocation, offer)

      if (preferredCategories.includes(offer.category)) score += 50
      if (interestedOfferIds.includes(offer._id)) score += 35
      score += Number(offer.discount || 0) * 0.5

      // Nearby shops receive up to 30 extra points (within 50 km).
      if (distanceKm !== null && distanceKm <= 50) {
        score += 30 * (1 - distanceKm / 50)
      }

      return {
        ...offer,
        distanceKm,
        personalizationScore: Math.round(score)
      }
    })
    .sort((a, b) => b.personalizationScore - a.personalizationScore)
    .slice(0, 6)

  const filteredOffers = offers.filter((offer) => {
    const searchText = search.toLowerCase()

    const matchesSearch =
      (offer.shopName || '').toLowerCase().includes(searchText) ||
      (offer.title || '').toLowerCase().includes(searchText) ||
      (offer.description || '').toLowerCase().includes(searchText) ||
      (offer.category || '').toLowerCase().includes(searchText)

    const matchesCategory =
      selectedCategory === 'All' ||
      offer.category === selectedCategory

    return matchesSearch && matchesCategory
  })

  const totalOffers = offers.length

  const activeOffers = offers.filter(
    (offer) => Number(offer.discount) > 0
  ).length

  const averageDiscount = totalOffers
    ? Math.round(
        offers.reduce(
          (total, offer) => total + Number(offer.discount || 0),
          0
        ) / totalOffers
      )
    : 0

  const uniqueShops = new Set(
    offers.map((offer) => offer.shopName)
  ).size

  return (
    <div className="app">

      {/* Navigation */}
      <nav className="navbar">
        <h2 className="logo">
          Smart<span>Retail</span> AI
        </h2>

        <div className="nav-links">
          <button
            className={view === 'customer' ? 'nav-tab active' : 'nav-tab'}
            onClick={() => {
              setSelectedOffer(null)
              setView('customer')
            }}
          >
            Customer Home
          </button>

          <button
            className={view === 'owner' ? 'nav-tab active' : 'nav-tab'}
            onClick={() => {
              setSelectedOffer(null)
              setView('owner')
              setAuthError('')
              setAuthMessage('')
            }}
          >
            Shop Owner
          </button>

          <a href="#about">About</a>
        </div>

        <div className="nav-buttons">
          {user && token ? (
            <>
              <span className="owner-welcome">
                Hi, {user.name}
              </span>

              <button className="signup-btn" onClick={handleLogout}>
                Logout
              </button>
            </>
          ) : (
            view === 'owner' && (
              <button
                className="signup-btn"
                onClick={() => {
                  setAuthMode('login')
                  setAuthError('')
                  setAuthMessage('')
                }}
              >
                Shop Owner Login
              </button>
            )
          )}
        </div>
      </nav>

      {view === 'owner' && (!user || !token) ? (

        /* SHOP OWNER AUTHENTICATION */
        <section className="owner-dashboard auth-section">
          <div className="auth-card">
            <h1>
              {authMode === 'login'
                ? 'Shop Owner Login'
                : 'Create Shop Owner Account'}
            </h1>

            <p>
              {authMode === 'login'
                ? 'Log in to manage your shop offers.'
                : 'Register your account to get started.'}
            </p>

            {authMessage && (
              <p className="success-message">{authMessage}</p>
            )}

            {authError && (
              <p className="error-message">{authError}</p>
            )}

            {authStep === 'forgot' ? (
              <>
                <form className="edit-form auth-form" onSubmit={handleForgotPassword}>
                  <input
                    type="email"
                    placeholder="Registered email address"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    required
                  />
                  <button type="submit" disabled={authLoading}>
                    {authLoading ? 'Sending OTP...' : 'Send OTP'}
                  </button>
                </form>
                <p className="auth-switch">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthStep('login')
                      setAuthError('')
                      setAuthMessage('')
                    }}
                  >
                    Back to Login
                  </button>
                </p>
              </>
            ) : authStep === 'reset' ? (
              <>
                <form className="edit-form auth-form" onSubmit={handleResetPassword}>
                  <input
                    type="email"
                    value={authEmail}
                    readOnly
                    aria-label="Registered email address"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="Enter 6-digit OTP"
                    value={resetOtp}
                    onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    maxLength="6"
                    required
                  />
                  <input
                    type="password"
                    placeholder="New password (minimum 8 characters)"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    minLength="8"
                    required
                  />
                  <input
                    type="password"
                    placeholder="Confirm new password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    minLength="8"
                    required
                  />
                  <button type="submit" disabled={authLoading}>
                    {authLoading ? 'Updating password...' : 'Reset Password'}
                  </button>
                </form>
                <p className="auth-switch">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthStep('forgot')
                      setResetOtp('')
                      setAuthError('')
                      setAuthMessage('')
                    }}
                  >
                    Request a new OTP
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthStep('login')
                      setResetOtp('')
                      setNewPassword('')
                      setConfirmNewPassword('')
                      setAuthError('')
                      setAuthMessage('')
                    }}
                  >
                    Back to Login
                  </button>
                </p>
              </>
            ) : (
              <>
                <form
                  className="edit-form auth-form"
                  onSubmit={handleAuthSubmit}
                >
                  {authMode === 'register' && (
                    <input
                      type="text"
                      placeholder="Full Name"
                      value={authName}
                      onChange={(e) => setAuthName(e.target.value)}
                      required
                    />
                  )}

                  <input
                    type="email"
                    placeholder="Email Address"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    required
                  />

                  <input
                    type="password"
                    placeholder="Password (minimum 8 characters)"
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    minLength="8"
                    required
                  />

                  <button type="submit" disabled={authLoading}>
                    {authLoading
                      ? 'Please wait...'
                      : authMode === 'login'
                        ? 'Login'
                        : 'Register'}
                  </button>
                </form>

                {authMode === 'login' && (
                  <p className="forgot-password-link">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthStep('forgot')
                        setAuthError('')
                        setAuthMessage('')
                      }}
                    >
                      Forgot Password?
                    </button>
                  </p>
                )}

                <p className="auth-switch">
                  {authMode === 'login'
                    ? "Don't have an account?"
                    : 'Already have an account?'}

                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode(authMode === 'login' ? 'register' : 'login')
                      setAuthError('')
                      setAuthMessage('')
                    }}
                  >
                    {authMode === 'login' ? ' Register' : ' Login'}
                  </button>
                </p>
              </>
            )}
          </div>
        </section>

      ) : view === 'owner' ? (

        /* SHOP OWNER DASHBOARD */
        <section className="owner-dashboard">
          <h1>Shop Owner Dashboard</h1>

          <p>
            Manage your shop offers and monitor your listings.
          </p>

          <div className="dashboard-stats">
            <div className="dashboard-card">
              <h3>Total Offers</h3>
              <h1>{totalOffers}</h1>
              <p>Your offers</p>
            </div>

            <div className="dashboard-card">
              <h3>Active Offers</h3>
              <h1>{activeOffers}</h1>
              <p>Offers with a discount</p>
            </div>

            <div className="dashboard-card">
              <h3>Average Discount</h3>
              <h1>{averageDiscount}%</h1>
              <p>Average across your offers</p>
            </div>

            <div className="dashboard-card">
              <h3>Listed Shops</h3>
              <h1>{uniqueShops}</h1>
              <p>Your unique shop names</p>
            </div>
          </div>

          <div className="dashboard-management">
            <div className="dashboard-heading">
              <h2>Manage Your Offers</h2>

              <button className="signup-btn" onClick={handleAdd}>
                + Create New Offer
              </button>
            </div>

            {message && (
              <p className="success-message">{message}</p>
            )}

            {error && (
              <p className="error-message">{error}</p>
            )}

            {formOpen && (
              <form className="edit-form" onSubmit={handleSubmit}>
                <h2>
                  {editingId ? 'Edit Offer' : 'Create New Offer'}
                </h2>

                <input
                  name="shopName"
                  placeholder="Shop Name"
                  value={form.shopName}
                  onChange={handleChange}
                  required
                />

                <input
                  name="title"
                  placeholder="Offer Title"
                  value={form.title}
                  onChange={handleChange}
                  required
                />

                <textarea
                  name="description"
                  placeholder="Offer Description"
                  value={form.description}
                  onChange={handleChange}
                  required
                />

                <select
                  name="category"
                  value={form.category}
                  onChange={handleChange}
                  required
                >
                  {categories.map((category) => (
                    <option key={category.name} value={category.name}>
                      {category.name}
                    </option>
                  ))}
                </select>

                <input
                  name="discount"
                  type="number"
                  min="0"
                  max="100"
                  placeholder="Discount percentage"
                  value={form.discount}
                  onChange={handleChange}
                  required
                />

                <input
                  name="location"
                  placeholder="Shop Location"
                  value={form.location}
                  onChange={handleChange}
                  required
                />

                <button
                  type="button"
                  onClick={handleShopLocation}
                  disabled={gpsLoading}
                >
                  {gpsLoading
                    ? 'Getting location...'
                    : '📍 Use My Current Shop Location'}
                </button>

                {gpsMessage && (
                  <p className="location-text">{gpsMessage}</p>
                )}

                <button type="submit" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Offer'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFormOpen(false)
                    setEditingId(null)
                    setForm(emptyForm)
                    setGpsMessage('')
                  }}
                >
                  Cancel
                </button>
              </form>
            )}

            {loading ? (
              <p>Loading your offers...</p>
            ) : offers.length === 0 ? (
              <p>No offers available. Create your first offer!</p>
            ) : (
              <div className="dashboard-table-wrapper">
                <table className="dashboard-table">
                  <thead>
                    <tr>
                      <th>Shop</th>
                      <th>Offer</th>
                      <th>Category</th>
                      <th>Discount</th>
                      <th>Location</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {offers.map((offer) => (
                      <tr key={offer._id}>
                        <td>{offer.shopName}</td>
                        <td>{offer.title}</td>
                        <td>{offer.category}</td>
                        <td>{offer.discount}% OFF</td>
                        <td>{offer.location}</td>
                        <td>
                          <button
                            className="edit-btn"
                            onClick={() => handleEdit(offer)}
                          >
                            Edit
                          </button>

                          <button
                            className="delete-btn"
                            onClick={() => handleDelete(offer._id)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

      ) : selectedOffer ? (

        /* SELECTED OFFER DETAILS */
        <section className="offer-details-page">
          <button
            type="button"
            className="signup-btn"
            onClick={closeOfferDetails}
            style={{ marginBottom: '24px' }}
          >
            ← Back to Offers
          </button>

          <div
            className="offer-details-card"
            style={{
              maxWidth: '850px',
              margin: '0 auto',
              padding: 'clamp(24px, 5vw, 48px)',
              background: '#ffffff',
              borderRadius: '24px',
              boxShadow: '0 16px 45px rgba(20, 40, 80, 0.10)'
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '16px',
                flexWrap: 'wrap'
              }}
            >
              <span className="offer-category">{selectedOffer.category}</span>
              <strong style={{ color: '#d92352', fontSize: 'clamp(22px, 4vw, 32px)' }}>
                {selectedOffer.discount}% OFF
              </strong>
            </div>

            <p
              className="section-kicker"
              style={{ marginTop: '28px', color: '#2563eb', fontWeight: 800 }}
            >
              SPECIAL OFFER
            </p>

            <h1
              style={{
                margin: '8px 0 12px',
                color: '#172033',
                fontSize: 'clamp(28px, 4vw, 40px)',
                lineHeight: 1.2
              }}
            >
              {selectedOffer.title}
            </h1>

            <h2
              style={{
                margin: '0 0 20px',
                color: '#172033',
                fontSize: 'clamp(22px, 3vw, 30px)',
                fontWeight: 700
              }}
            >
              {selectedOffer.shopName}
            </h2>

            <p style={{ lineHeight: 1.8, marginTop: '24px', color: '#475569' }}>
              {selectedOffer.description || 'No description provided.'}
            </p>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: '16px',
                margin: '28px 0'
              }}
            >
              <div><strong>Category</strong><p>{selectedOffer.category}</p></div>
              <div><strong>Discount</strong><p>{selectedOffer.discount}% OFF</p></div>
              <div>
                <strong>Shop Location</strong>
                <p style={{ color: '#475569' }}>📍 {selectedOffer.location}</p>
                <a
                  href={
                    Array.isArray(selectedOffer.coordinates?.coordinates) &&
                    selectedOffer.coordinates.coordinates.length === 2
                      ? `https://www.google.com/maps/search/?api=1&query=${selectedOffer.coordinates.coordinates[1]},${selectedOffer.coordinates.coordinates[0]}`
                      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                          `${selectedOffer.shopName}, ${selectedOffer.location}`
                        )}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    marginTop: '8px',
                    color: '#2563eb',
                    fontWeight: 700,
                    textDecoration: 'none'
                  }}
                >
                  📍 Open in Google Maps
                </a>
              </div>
              <div>
                <strong>Distance</strong>
                <p>
                  {(() => {
                    const distance = getDistanceKm(customerLocation, selectedOffer)
                    if (distance === null) return 'Find nearby offers to calculate distance.'
                    return distance < 1
                      ? `${Math.round(distance * 1000)} m away`
                      : `${distance.toFixed(1)} km away`
                  })()}
                </p>
              </div>
            </div>

            <button
              type="button"
              className="interest-btn"
              onClick={() => handleInterested(selectedOffer)}
              style={{ width: '100%', maxWidth: '320px' }}
            >
              {interestedOfferIds.includes(selectedOffer._id) ? '✓ Interested' : "I'm interested"}
            </button>
          </div>
        </section>

      ) : (

        /* CUSTOMER HOME PAGE */
        <>
          <section className="hero-section">
            <div className="hero-content">
              <div className="hero-copy">
                <p className="tagline">
                  SMART SHOPPING STARTS HERE
                </p>

                <p className="hero-eyebrow">
                  LOCAL FINDS. BIG SAVINGS.
                </p>

                <h1>
                  Discover the best
                  <span> deals near you.</span>
                </h1>

                <p className="hero-description">
                  Find nearby shops, explore exclusive offers
                  and save more with Smart Retail AI.
                </p>

                <div className="search-box">
                  <input
                    type="text"
                    placeholder="Search shops, products or offers..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />

                  <button
                    onClick={() =>
                      document.getElementById('offers').scrollIntoView({
                        behavior: 'smooth'
                      })
                    }
                  >
                    Search
                  </button>
                </div>

                <button
                  className="signup-btn"
                  type="button"
                  onClick={handleFindNearby}
                  disabled={gpsLoading}
                >
                  {gpsLoading
                    ? 'Finding nearby offers...'
                    : '📍 Find Nearby Offers (5 km)'}
                </button>

                {gpsMessage && (
                  <p className="location-text">{gpsMessage}</p>
                )}
              </div>

              <div className="hero-visual" aria-hidden="true">
                <div className="hero-orbit orbit-one"></div>
                <div className="hero-orbit orbit-two"></div>

                <div className="hero-glow-card">
                  <span className="hero-bag">🛍️</span>
                  <span className="hero-deal-label">TODAY'S DEAL</span>
                  <strong>UP TO 50% OFF</strong>
                  <small>Discover more. Spend less.</small>
                </div>

                <span className="floating-tag tag-left">
                  ✨ Fresh deals
                </span>

                <span className="floating-tag tag-right">
                  📍 Near you
                </span>
              </div>
            </div>
          </section>

          <section className="categories">
            <div className="section-heading">
              <div>
                <p className="section-kicker">BROWSE YOUR WAY</p>
                <h2>Explore Categories</h2>
              </div>

              <span className="section-note">
                Find something you'll love
              </span>
            </div>

            <div className="category-list">
              {categories.map((category) => (
                <button
                  key={category.name}
                  className="category-card"
                  onClick={() => {
                    setSelectedCategory(category.name)
                    document.getElementById('offers').scrollIntoView({
                      behavior: 'smooth'
                    })
                  }}
                >
                  <span className="category-icon" aria-hidden="true">
                    {category.image}
                  </span>
                  <p>{category.name}</p>
                </button>
              ))}
            </div>
          </section>

          <section className="customer-preferences-section">
            <div className="section-heading">
              <div>
                <p className="section-kicker">MAKE IT PERSONAL</p>
                <h2>Your Shopping Interests</h2>
                <p>Choose categories you like. We'll use them to rank offers for you.</p>
              </div>
            </div>

            <div className="preference-list">
              {categories.map((category) => (
                <button
                  type="button"
                  key={category.name}
                  className={
                    preferredCategories.includes(category.name)
                      ? 'preference-chip selected'
                      : 'preference-chip'
                  }
                  onClick={() => togglePreferredCategory(category.name)}
                  aria-pressed={preferredCategories.includes(category.name)}
                >
                  {category.image} {category.name}
                </button>
              ))}
            </div>

            <p className="preference-help">
              {preferredCategories.length
                ? `Your favourite categories: ${preferredCategories.join(', ')}`
                : 'Select one or more categories to personalize your offers.'}
              {customerLocation ? ' Your customer location is saved on this device.' : ''}
            </p>
          </section>

          <section className="recommendations-section">
            <div className="section-heading">
              <div>
                <p className="section-kicker">PERSONALIZED FOR YOU</p>
                <h2>Recommended Offers</h2>
                <p>
                  {nearbyMode
                    ? 'Ranked from offers found within 5 km of your location.'
                    : 'Ranked using your favourite categories, interests and discounts.'}
                </p>
              </div>
              <span className="offer-count">{personalizedOffers.length} PICKS</span>
            </div>

            {personalizedOffers.length ? (
              <div className="recommendation-grid">
                {personalizedOffers.map((offer) => (
                  <article
                    className="recommendation-card"
                    key={offer._id}
                    role="button"
                    tabIndex={0}
                    aria-label={`View details for ${offer.title} at ${offer.shopName}`}
                    style={{ cursor: 'pointer' }}
                    onClick={() => openOfferDetails(offer)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        openOfferDetails(offer)
                      }
                    }}
                  >
                    <div className="recommendation-card-top">
                      <span>{offer.category}</span>
                      <strong>{offer.discount}% OFF</strong>
                    </div>
                    <h3>{offer.shopName}</h3>
                    <p className="recommendation-title">{offer.title}</p>
                    <p>{offer.location}</p>
                    {offer.distanceKm !== null && (
                      <p>
                        📍 {offer.distanceKm < 1
                          ? `${Math.round(offer.distanceKm * 1000)} m away`
                          : `${offer.distanceKm.toFixed(1)} km away`}
                      </p>
                    )}
                    <button
                      type="button"
                      className="interest-btn"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleInterested(offer)
                      }}
                    >
                      {interestedOfferIds.includes(offer._id)
                        ? '✓ Interested'
                        : "I'm interested"}
                    </button>
                  </article>
                ))}
              </div>
            ) : (
              <p>No offers to recommend yet. Check back when shops add offers.</p>
            )}
          </section>

          <section className="offers-section" id="offers">
            <div className="section-heading offers-heading">
              <div>
                <p className="section-kicker">HANDPICKED FOR YOU</p>

                <h2>
                  {nearbyMode
                    ? 'Offers Near You'
                    : selectedCategory === 'All'
                      ? 'Popular Offers'
                      : `${selectedCategory} Offers`}
                </h2>

                <p>
                  Discover exciting deals from nearby stores.
                </p>
              </div>

              <span className="offer-count">
                {filteredOffers.length} DEALS
              </span>
            </div>

            <button
              className="signup-btn"
              onClick={async () => {
                setSelectedCategory('All')
                setSearch('')
                setNearbyMode(false)
                setGpsMessage('')
                await fetchOffers('customer')
              }}
            >
              Show All Offers
            </button>

            {loading ? (
              <p>Loading offers...</p>
            ) : filteredOffers.length > 0 ? (
              <div className="offers-list">
                {filteredOffers.map((offer) => (
                  <div
                    className="offer-card"
                    key={offer._id}
                    role="button"
                    tabIndex={0}
                    aria-label={`View details for ${offer.title} at ${offer.shopName}`}
                    style={{ cursor: 'pointer' }}
                    onClick={() => openOfferDetails(offer)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        openOfferDetails(offer)
                      }
                    }}
                  >
                    <div className="offer-image">
                      <span>
                        {categories.find(
                          (item) => item.name === offer.category
                        )?.image || '🛍️'}
                      </span>

                      <strong>{offer.discount}% OFF</strong>
                    </div>

                    <div className="offer-card-content">
                      <span className="offer-category">
                        {offer.category}
                      </span>

                      <h3>{offer.shopName}</h3>
                      <p>{offer.title}</p>
                      <p>{offer.description}</p>

                      <button
                        type="button"
                        className="interest-btn"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleInterested(offer)
                        }}
                      >
                        {interestedOfferIds.includes(offer._id)
                          ? '✓ Interested'
                          : "I'm interested"}
                      </button>

                      <div className="offer-card-bottom">
                        <h3 className="discount">
                          {offer.discount}% OFF
                        </h3>

                        <span className="offer-location">
                          📍 {offer.location}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p>No matching offers found.</p>
            )}
          </section>
        </>
      )}

      <footer id="about">
        <h2>Smart Retail AI</h2>
        <p>
          Discover nearby shops. Find better deals. Save more.
        </p>
        <p>© 2026 Smart Retail AI. All rights reserved.</p>
      </footer>

    </div>
  )
}

export default App