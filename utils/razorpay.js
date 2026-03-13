const Razorpay = require('razorpay')
const crypto = require('crypto')

if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    throw new Error('RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET is missing. Please check .env file.')
}

const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
})

// Create Razorpay order
const createRazorpayOrder = async (amount, receipt) => {
    try {
        const options = {
            amount: Math.round(amount * 100), // Amount in paise
            currency: 'INR',
            receipt: receipt,
        }
        const order = await razorpay.orders.create(options)
        return order
    } catch (error) {
        throw error
    }
}

// Verify payment signature
const verifyRazorpaySignature = (orderId, paymentId, signature) => {
    const generatedSignature = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(orderId + '|' + paymentId)
        .digest('hex')

    return generatedSignature === signature
}

module.exports = {
    createRazorpayOrder,
    verifyRazorpaySignature,
}
