const mongoose = require('mongoose')
const bcrypt = require('bcryptjs')

const userSchema = new mongoose.Schema(
	{
		name: {
			type: String,
			default: 'User',
			trim: true,
			maxlength: [50, 'Name cannot be more than 50 characters'],
		},
		email: {
			type: String,
			required: [true, 'Please provide an email'],
			unique: true,
			lowercase: true,
			trim: true,
			match: [
				/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/,
				'Please provide a valid email',
			],
		},
		password: {
			type: String,
			required: [true, 'Please provide a password'],
			minlength: [6, 'Password must be at least 6 characters'],
			select: false, // Don't return password by default in queries
		},
		role: {
			type: String,
			enum: ['user', 'admin'],
			default: 'user',
		},
		isActive: {
			type: Boolean,
			default: true,
		},
		phone: {
			type: String,
			trim: true,
		},
		addresses: [{
			name: String,
			phone: {
				type: String,
				match: [/^\d{10}$/, 'Please provide a valid 10-digit phone number'],
			},
			address: String,
			city: String,
			state: String,
			pincode: {
				type: String,
				match: [/^\d{6}$/, 'Please provide a valid 6-digit pincode'],
			},
			landmark: String,
			isDefault: { type: Boolean, default: false }
		}],
		defaultAddress: {
			type: mongoose.Schema.Types.ObjectId,
		},
		orders: [{
			type: mongoose.Schema.Types.ObjectId,
			ref: 'Order'
		}]
	},
	{
		timestamps: true, // Adds createdAt and updatedAt
	}
)

// Hash password before saving
userSchema.pre('save', async function () {
	if (!this.isModified('password')) {
		return
	}

	const salt = await bcrypt.genSalt(10)
	this.password = await bcrypt.hash(this.password, salt)
})

// Method to compare passwords
userSchema.methods.comparePassword = async function (candidatePassword) {
	return await bcrypt.compare(candidatePassword, this.password)
}

module.exports = mongoose.model('User', userSchema)
