const mongoose = require('mongoose')

const cartItemSchema = new mongoose.Schema({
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
    image: {
        type: String,
        required: true,
    },
    quantity: {
        type: Number,
        required: true,
        min: 1,
        default: 1,
    },
    stock: {
        type: Number,
        required: true,
        min: 0,
    },
})

const cartSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            unique: true, // One cart per user
        },
        items: [cartItemSchema],
        totalItems: {
            type: Number,
            default: 0,
        },
        totalPrice: {
            type: Number,
            default: 0,
        },
    },
    {
        timestamps: true,
    }
)

// Calculate totals before saving
cartSchema.pre('save', function () {
    // Calculate total items
    this.totalItems = this.items.reduce((sum, item) => sum + item.quantity, 0)

    // Calculate total price
    this.totalPrice = this.items.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
    )
})

// Index for faster queries
cartSchema.index({ userId: 1 })

module.exports = mongoose.model('Cart', cartSchema)
