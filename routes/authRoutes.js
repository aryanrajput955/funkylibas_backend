const Router = require('@koa/router')
const {
	signup,
	login,
	getMe,
	getAllUsers,
	updateUserRole,
	updateProfile,
	sendOTP,
	addAddress,
	updateAddress,
	removeAddress,
	setDefaultAddress,
} = require('../controllers/authController')
const { auth, isAdmin } = require('../middleware/auth')

const router = new Router({
	prefix: '/api/auth',
})

// Public routes
router.post('/send-otp', sendOTP)
router.post('/signup', signup)
router.post('/login', login)

// Protected routes
router.get('/me', auth, getMe)

// Admin routes
router.get('/users', auth, isAdmin, getAllUsers)
router.patch('/users/:id/role', auth, isAdmin, updateUserRole)
router.post('/profile/addresses', auth, addAddress)
router.put('/profile/addresses/:addressId', auth, updateAddress)
router.delete('/profile/addresses/:addressId', auth, removeAddress)
router.patch('/profile/addresses/:addressId/default', auth, setDefaultAddress)
router.put('/profile', auth, updateProfile)

module.exports = router
