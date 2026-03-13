const jwt = require('jsonwebtoken')
const User = require('../models/User')
const OTP = require('../models/OTP')
const nodemailer = require('nodemailer')


const generateToken = (id) => {
	return jwt.sign({ id }, process.env.JWT_SECRET, {
		expiresIn: process.env.JWT_EXPIRE,
	})
}

// @desc    Send OTP for verification
// @route   POST /api/auth/send-otp
// @access  Public
const sendOTP = async (ctx) => {
	try {
		const { email } = ctx.request.body

		if (!email) {
			ctx.status = 400
			ctx.body = {
				success: false,
				message: 'Please provide an email address',
			}
			return
		}

		// Check if user already exists
		const existingUser = await User.findOne({ email })
		if (existingUser) {
			ctx.status = 400
			ctx.body = {
				success: false,
				message: 'User with this email already exists',
			}
			return
		}

		// Generate 6-digit OTP
		const otp = Math.floor(100000 + Math.random() * 900000).toString()

		// Save OTP to DB (upsert)
		await OTP.findOneAndDelete({ email })
		await OTP.create({ email, otp })

		// Send email
		const transporter = nodemailer.createTransport({
			host: process.env.SMTP_HOST,
			port: process.env.SMTP_PORT,
			secure: false, // true for 465, false for other ports
			auth: {
				user: process.env.SMTP_EMAIL,
				pass: process.env.SMTP_PASSWORD,
			},
		})

		const mailOptions = {
			from: process.env.SMTP_EMAIL,
			to: email,
			subject: 'Your Verification Code',
			text: `Your verification code is ${otp}. It is valid for 5 minutes.`,
			html: `<p>Your verification code is <b>${otp}</b>. It is valid for 5 minutes.</p>`,
		}

		await transporter.sendMail(mailOptions)

		ctx.status = 200
		ctx.body = {
			success: true,
			message: 'OTP sent successfully to your email',
		}
	} catch (error) {
		console.error('Send OTP Error:', error)
		ctx.status = 500
		ctx.body = {
			success: false,
			message: 'Error sending OTP',
			error: error.message,
		}
	}
}

// @desc    Register a new user
// @route   POST /api/auth/signup
// @access  Public
const signup = async (ctx) => {
	try {
		const { email, password, phone, otp } = ctx.request.body

		// Validation
		if (!email || !password || !phone || !otp) {
			ctx.status = 400
			ctx.body = {
				success: false,
				message:
					'Please provide all required fields: email, password, phone number, and OTP',
			}
			return
		}

		// Verify OTP
		const validOTP = await OTP.findOne({ email, otp })
		if (!validOTP) {
			ctx.status = 400
			ctx.body = {
				success: false,
				message: 'Invalid or expired OTP',
			}
			return
		}

		// Check if user already exists (double check)
		const existingUser = await User.findOne({ email })
		if (existingUser) {
			ctx.status = 400
			ctx.body = {
				success: false,
				message: 'User with this email already exists',
			}
			return
		}

		// Create user (name defaults to 'User' via schema)
		const user = await User.create({
			email,
			password,
			phone,
		})

		// Delete OTP after successful signup
		await OTP.deleteOne({ _id: validOTP._id })

		const token = generateToken(user._id)
		ctx.status = 201
		ctx.body = {
			success: true,
			message: 'User signed up successfully',
			data: {
				user: {
					id: user._id,
					name: user.name,
					email: user.email,
					role: user.role,
					phone: user.phone,
					addresses: user.addresses,
					defaultAddress: user.defaultAddress,
					orders: user.orders,
					createdAt: user.createdAt,
				},
				token,
			},
		}
	} catch (error) {
		console.error('Signup Error:', error); // Added logging
		ctx.status = 500
		ctx.body = {
			success: false,
			message: 'Error creating user',
			error: error.message,
		}
	}
}

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
const login = async (ctx) => {
	try {
		const { email, password } = ctx.request.body

		// Validation
		if (!email || !password) {
			ctx.status = 400
			ctx.body = {
				success: false,
				message: 'Please provide email and password',
			}
			return
		}

		// Check if user exists (include password for comparison)
		const user = await User.findOne({ email }).select('+password')
		if (!user) {
			ctx.status = 401
			ctx.body = {
				success: false,
				message: 'Invalid credentials',
			}
			return
		}

		// Check if password matches
		const isPasswordMatch = await user.comparePassword(password)
		if (!isPasswordMatch) {
			ctx.status = 401
			ctx.body = {
				success: false,
				message: 'Invalid credentials! Incorrect password',
			}
			return
		}

		// Check if user is active
		if (!user.isActive) {
			ctx.status = 403
			ctx.body = {
				success: false,
				message: 'Account is deactivated. Please contact support.',
			}
			return
		}
		// Generate token
		const token = generateToken(user._id)
		ctx.status = 200
		ctx.body = {
			success: true,
			message: 'Login successful',
			data: {
				user: {
					id: user._id,
					name: user.name,
					email: user.email,
					role: user.role,
					phone: user.phone,
					addresses: user.addresses,
					defaultAddress: user.defaultAddress,
					orders: user.orders,
				},
				token,
			},
		}
	} catch (error) {
		console.error('Login Error:', error); // Added logging
		ctx.status = 500
		ctx.body = {
			success: false,
			message: 'Error during login',
			error: error.message,
		}
	}
}

// @desc    Get current user profile
// @route   GET /api/auth/me
// @access  Private
const getMe = async (ctx) => {
	try {
		const user = ctx.state.user
		ctx.status = 200
		ctx.body = {
			success: true,
			data: {
				user: {
					id: user._id,
					name: user.name,
					email: user.email,
					role: user.role,
					isActive: user.isActive,
					phone: user.phone,
					addresses: user.addresses,
					defaultAddress: user.defaultAddress,
					orders: user.orders,
					createdAt: user.createdAt,
					updatedAt: user.updatedAt,
				},
			},
		}
	} catch (error) {
		ctx.status = 500
		ctx.body = {
			success: false,
			message: 'Error fetching user profile',
			error: error.message,
		}
	}
}

// @desc    Get all users (Admin only)
// @route   GET /api/auth/users
// @access  Private/Admin
const getAllUsers = async (ctx) => {
	try {
		const users = await User.find({}).select('-password').sort({ createdAt: -1 })

		ctx.status = 200
		ctx.body = {
			success: true,
			count: users.length,
			data: {
				users: users.map((user) => ({
					id: user._id,
					name: user.name,
					email: user.email,
					role: user.role,
					phone: user.phone,
					addresses: user.addresses,
					defaultAddress: user.defaultAddress,
					orders: user.orders,
					isActive: user.isActive,
					createdAt: user.createdAt,
					updatedAt: user.updatedAt,
				})),
			},
		}
	} catch (error) {
		ctx.status = 500
		ctx.body = {
			success: false,
			message: 'Error fetching users',
			error: error.message,
		}
	}
}

// @desc    Update user role (Admin only)
// @route   PATCH /api/auth/users/:id/role
// @access  Private/Admin
const updateUserRole = async (ctx) => {
	try {
		const { id } = ctx.params
		const { role } = ctx.request.body

		// Validation
		if (!role || !['user', 'admin'].includes(role)) {
			ctx.status = 400
			ctx.body = {
				success: false,
				message: 'Please provide a valid role (user or admin)',
			}
			return
		}

		// Check if user exists
		const user = await User.findById(id)
		if (!user) {
			ctx.status = 404
			ctx.body = {
				success: false,
				message: 'User not found',
			}
			return
		}

		// Update role
		user.role = role
		await user.save()

		ctx.status = 200
		ctx.body = {
			success: true,
			message: 'User role updated successfully',
			data: {
				user: {
					id: user._id,
					name: user.name,
					email: user.email,
					role: user.role,
				},
			},
		}
	} catch (error) {
		ctx.status = 500
		ctx.body = {
			success: false,
			message: 'Error updating user role',
			error: error.message,
		}
	}
}

// @desc    Update user profile (Name, Phone, Addresses)
// @route   PUT /api/auth/profile
// @access  Private
const updateProfile = async (ctx) => {
	try {
		const user = await User.findById(ctx.state.user._id).select('+password')

		if (!user) {
			ctx.status = 404
			ctx.body = { success: false, message: 'User not found' }
			return
		}

		const { name, phone, addresses, defaultAddressId, oldPassword, newPassword } = ctx.request.body

		if (name) user.name = name
		if (phone) user.phone = phone

		if (oldPassword && newPassword) {
			// Check old password
			const isMatch = await user.comparePassword(oldPassword)
			if (!isMatch) {
				ctx.status = 400
				ctx.body = { success: false, message: 'Incorrect old password' }
				return
			}
			user.password = newPassword
		}


		if (defaultAddressId) {
			// Verify address exists in user's addresses
			const exists = user.addresses.find(a => a._id.toString() === defaultAddressId)
			if (exists) {
				user.defaultAddress = defaultAddressId
				// Update isDefault flags
				user.addresses.forEach(a => {
					a.isDefault = a._id.toString() === defaultAddressId
				})
			}
		}

		await user.save()

		ctx.status = 200
		ctx.body = {
			success: true,
			message: 'Profile updated successfully',
			data: {
				user: {
					id: user._id,
					name: user.name,
					email: user.email,
					phone: user.phone,
					role: user.role,
					addresses: user.addresses,
					defaultAddress: user.defaultAddress,
					orders: user.orders,
					isActive: user.isActive,
					createdAt: user.createdAt,
					updatedAt: user.updatedAt,
				},
			},
		}
	} catch (error) {
		console.error('Update profile error:', error)
		ctx.status = 500
		ctx.body = {
			success: false,
			message: 'Error updating profile',
			error: error.message,
		}
	}
}

// @desc    Add a new address
// @route   POST /api/auth/profile/addresses
// @access  Private
const addAddress = async (ctx) => {
	try {
		const user = await User.findById(ctx.state.user._id)
		if (!user) {
			ctx.status = 404
			ctx.body = { success: false, message: 'User not found' }
			return
		}

		const { name, phone, address, city, state, pincode, landmark } = ctx.request.body

		if (!name || !phone || !address || !city || !state || !pincode) {
			ctx.status = 400
			ctx.body = { success: false, message: 'name, phone, address, city, state, and pincode are required' }
			return
		}

		user.addresses.push({ name, phone, address, city, state, pincode, landmark })
		await user.save()

		ctx.status = 201
		ctx.body = {
			success: true,
			message: 'Address added successfully',
			data: { addresses: user.addresses, defaultAddress: user.defaultAddress },
		}
	} catch (error) {
		console.error('Add address error:', error)
		ctx.status = 500
		ctx.body = { success: false, message: error.message || 'Error adding address' }
	}
}

// @desc    Update an existing address
// @route   PUT /api/auth/profile/addresses/:addressId
// @access  Private
const updateAddress = async (ctx) => {
	try {
		const user = await User.findById(ctx.state.user._id)
		if (!user) {
			ctx.status = 404
			ctx.body = { success: false, message: 'User not found' }
			return
		}

		const { addressId } = ctx.params
		const addr = user.addresses.id(addressId)

		if (!addr) {
			ctx.status = 404
			ctx.body = { success: false, message: 'Address not found' }
			return
		}

		const { name, phone, address, city, state, pincode, landmark } = ctx.request.body

		if (name !== undefined) addr.name = name
		if (phone !== undefined) addr.phone = phone
		if (address !== undefined) addr.address = address
		if (city !== undefined) addr.city = city
		if (state !== undefined) addr.state = state
		if (pincode !== undefined) addr.pincode = pincode
		if (landmark !== undefined) addr.landmark = landmark

		await user.save()

		ctx.status = 200
		ctx.body = {
			success: true,
			message: 'Address updated successfully',
			data: { addresses: user.addresses, defaultAddress: user.defaultAddress },
		}
	} catch (error) {
		console.error('Update address error:', error)
		ctx.status = 500
		ctx.body = { success: false, message: error.message || 'Error updating address' }
	}
}

// @desc    Remove an address
// @route   DELETE /api/auth/profile/addresses/:addressId
// @access  Private
const removeAddress = async (ctx) => {
	try {
		const user = await User.findById(ctx.state.user._id)
		if (!user) {
			ctx.status = 404
			ctx.body = { success: false, message: 'User not found' }
			return
		}

		const { addressId } = ctx.params
		const index = user.addresses.findIndex(a => a._id.toString() === addressId)

		if (index === -1) {
			ctx.status = 404
			ctx.body = { success: false, message: 'Address not found' }
			return
		}

		user.addresses.splice(index, 1)

		// Clear defaultAddress if it was the removed one
		if (user.defaultAddress && user.defaultAddress.toString() === addressId) {
			user.defaultAddress = undefined
		}

		await user.save()

		ctx.status = 200
		ctx.body = {
			success: true,
			message: 'Address removed successfully',
			data: { addresses: user.addresses, defaultAddress: user.defaultAddress },
		}
	} catch (error) {
		console.error('Remove address error:', error)
		ctx.status = 500
		ctx.body = { success: false, message: error.message || 'Error removing address' }
	}
}

// @desc    Set default address
// @route   PATCH /api/auth/profile/addresses/:addressId/default
// @access  Private
const setDefaultAddress = async (ctx) => {
	try {
		const user = await User.findById(ctx.state.user._id)
		if (!user) {
			ctx.status = 404
			ctx.body = { success: false, message: 'User not found' }
			return
		}

		const { addressId } = ctx.params
		const exists = user.addresses.find(a => a._id.toString() === addressId)

		if (!exists) {
			ctx.status = 404
			ctx.body = { success: false, message: 'Address not found' }
			return
		}

		user.defaultAddress = addressId
		user.addresses.forEach(a => {
			a.isDefault = a._id.toString() === addressId
		})

		await user.save()

		ctx.status = 200
		ctx.body = {
			success: true,
			message: 'Default address updated',
			data: { addresses: user.addresses, defaultAddress: user.defaultAddress },
		}
	} catch (error) {
		console.error('Set default address error:', error)
		ctx.status = 500
		ctx.body = { success: false, message: error.message || 'Error setting default address' }
	}
}

module.exports = {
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
}
