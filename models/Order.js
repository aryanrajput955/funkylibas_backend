const mongoose = require('mongoose')
const crypto = require('crypto')


const orderItemSchema = new mongoose.Schema({
    productId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Product',
        required: true,
    },
    title: {
        type: String,
        required: true,
    },
    price: {
        type: Number,
        required: true,
        min: 0,
    },
    quantity: {
        type: Number,
        required: true,
        min: 1,
    },
    image: {
        type: String,
        required: true,
    },
})

const shippingAddressSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Name is required'],
        trim: true,
    },
    phone: {
        type: String,
        required: [true, 'Phone number is required'],
        trim: true,
        match: [/^\d{10}$/, 'Please provide a valid 10-digit phone number'],
    },
    address: {
        type: String,
        required: [true, 'Address is required'],
        trim: true,
    },
    city: {
        type: String,
        required: [true, 'City is required'],
        trim: true,
    },
    state: {
        type: String,
        required: [true, 'State is required'],
        trim: true,
    },
    pincode: {
        type: String,
        required: [true, 'Pincode is required'],
        trim: true,
        match: [/^\d{6}$/, 'Please provide a valid 6-digit pincode'],
    },
})

const paymentSchema = new mongoose.Schema({
    razorpayOrderId: {
        type: String,
        required: true,
    },
    razorpayPaymentId: {
        type: String,
    },
    razorpaySignature: {
        type: String,
    },
    paymentMethod: {
        type: String,
        enum: ['UPI', 'Card', 'Wallet', 'Other', 'Razorpay', 'Online'],
    },
    status: {
        type: String,
        enum: ['pending', 'completed', 'failed'],
        default: 'pending',
    },
})

const orderSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        orderNumber: {
            type: String,
            unique: true,
            required: true,
        },
        items: [orderItemSchema],
        shippingAddress: {
            type: shippingAddressSchema,
            required: true,
        },
        payment: {
            type: paymentSchema,
            required: true,
        },
        totalAmount: {
            type: Number,
            required: true,
            min: 0,
        },
        orderStatus: {
            type: String,
            enum: ['processing', 'shipped', 'delivered', 'cancelled'],
            default: 'processing',
        },
    },
    {
        timestamps: true,
    }
)

// Add status history field
orderSchema.add({
    statusHistory: [
        {
            status: { type: String, required: true },
            changedBy: { type: String, required: true }, // Username or ID
            changedAt: { type: Date, default: Date.now },
        },
    ],
})

// Generate unique order number before validation
orderSchema.pre('validate', function () {
    if (!this.orderNumber) {
        // Hash prefix (4 random hex characters) + Database ID
        const hash = crypto.randomBytes(2).toString('hex').toUpperCase()
        this.orderNumber = `ORD-${hash}-${this._id}`
    }
})

// Indexes for faster queries
orderSchema.index({ userId: 1 })
orderSchema.index({ orderNumber: 1 })
orderSchema.index({ 'payment.razorpayOrderId': 1 })

module.exports = mongoose.model('Order', orderSchema)
