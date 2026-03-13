const Order = require('../models/Order')
const Cart = require('../models/Cart')
const Product = require('../models/Product')
const User = require('../models/User')
const {
    createRazorpayOrder,
    verifyRazorpaySignature,
} = require('../utils/razorpay')
const mongoose = require('mongoose')

// Create Order
exports.createOrder = async (ctx) => {
    try {
        const userId = ctx.state.user._id
        const { shippingAddress } = ctx.request.body

        // Validate address
        if (
            !shippingAddress ||
            !shippingAddress.name ||
            !shippingAddress.phone ||
            !shippingAddress.address ||
            !shippingAddress.city ||
            !shippingAddress.state ||
            !shippingAddress.pincode
        ) {
            ctx.status = 400
            ctx.body = {
                success: false,
                message: 'All shipping address fields are required',
            }
            return
        }

        // Get user's cart
        const cart = await Cart.findOne({ userId }).populate('items.productId')

        if (!cart || cart.items.length === 0) {
            ctx.status = 400
            ctx.body = {
                success: false,
                message: 'Cart is empty',
            }
            return
        }

        // Validate stock & calculate total
        let totalAmount = 0
        const orderItems = []

        for (const item of cart.items) {
            if (!item.productId) {
                ctx.status = 400
                ctx.body = {
                    success: false,
                    message: `Some items in your cart are no longer available. Please clear cart and try again.`,
                }
                return
            }

            if (item.quantity > item.productId.stock) {
                ctx.status = 400
                ctx.body = {
                    success: false,
                    message: `Insufficient stock for ${item.title}. Available: ${item.productId.stock}`,
                }
                return
            }

            totalAmount += item.price * item.quantity
            orderItems.push({
                productId: item.productId._id,
                title: item.title,
                price: item.price,
                quantity: item.quantity,
                image: item.image,
            })
        }

        // Create Razorpay Order
        const receipt = `rcpt_${userId.toString().substring(0, 4)}_${Date.now()}`
        const razorpayOrder = await createRazorpayOrder(totalAmount, receipt)

        if (!razorpayOrder) {
            ctx.status = 500
            ctx.body = {
                success: false,
                message: 'Failed to create payment order',
            }
            return
        }

        // Create Pending Order in DB
        const newOrder = new Order({
            userId,
            items: orderItems,
            shippingAddress,
            payment: {
                razorpayOrderId: razorpayOrder.id,
                status: 'pending',
            },
            totalAmount,
        })

        await newOrder.save()

        ctx.status = 200
        ctx.body = {
            success: true,
            data: {
                orderId: newOrder._id,
                razorpayOrderId: razorpayOrder.id,
                amount: totalAmount,
                key: process.env.RAZORPAY_KEY_ID,
                user: {
                    name: ctx.state.user.name,
                    email: ctx.state.user.email,
                    contact: shippingAddress.phone,
                },
            },
        }
    } catch (error) {
        console.error('Create order error:', error)
        ctx.status = 500
        ctx.body = {
            success: false,
            message: 'Failed to create order',
            error: error.message,
        }
    }
}

// Verify Payment
exports.verifyPayment = async (ctx) => {
    const session = await mongoose.startSession()
    session.startTransaction()

    try {
        const userId = ctx.state.user._id
        const {
            razorpayOrderId,
            razorpayPaymentId,
            razorpaySignature,
            paymentMethod,
        } = ctx.request.body

        if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
            ctx.status = 400
            ctx.body = {
                success: false,
                message: 'Missing payment details',
            }
            await session.abortTransaction()
            session.endSession()
            return
        }

        // Verify signature
        const isValid = verifyRazorpaySignature(
            razorpayOrderId,
            razorpayPaymentId,
            razorpaySignature
        )

        if (!isValid) {
            ctx.status = 400
            ctx.body = {
                success: false,
                message: 'Invalid payment signature',
            }
            await session.abortTransaction()
            session.endSession()
            return
        }

        // Find the pending order
        const order = await Order.findOne({
            'payment.razorpayOrderId': razorpayOrderId,
            userId,
        }).session(session)

        if (!order) {
            ctx.status = 404
            ctx.body = {
                success: false,
                message: 'Order not found',
            }
            await session.abortTransaction()
            session.endSession()
            return
        }

        if (order.payment.status === 'completed') {
            ctx.status = 200
            ctx.body = {
                success: true,
                message: 'Order already completed',
                data: order,
            }
            await session.abortTransaction()
            session.endSession()
            return
        }

        // Update Order Status
        order.payment.razorpayPaymentId = razorpayPaymentId
        order.payment.razorpaySignature = razorpaySignature
        order.payment.paymentMethod = paymentMethod || 'Online'
        order.payment.status = 'completed'
        order.orderStatus = 'processing'
        await order.save({ session })

        // Decrement Stock
        for (const item of order.items) {
            const product = await Product.findById(item.productId).session(session)
            if (product) {
                if (product.stock >= item.quantity) {
                    product.stock -= item.quantity
                    await product.save({ session })
                } else {
                    console.error(
                        `Stock mismatch for product ${product.title} in order ${order._id}`
                    )
                }
            }
        }

        // Clear Cart
        await Cart.findOneAndUpdate(
            { userId },
            { $set: { items: [], totalItems: 0, totalPrice: 0 } }
        ).session(session)

        // Add Order to User History
        await User.findByIdAndUpdate(
            userId,
            { $push: { orders: order._id } }
        ).session(session)

        await session.commitTransaction()
        session.endSession()

        ctx.status = 200
        ctx.body = {
            success: true,
            message: 'Payment verified and order placed successfully',
            data: order,
        }
    } catch (error) {
        await session.abortTransaction()
        session.endSession()
        console.error('Verify payment error:', error)
        ctx.status = 500
        ctx.body = {
            success: false,
            message: 'Payment verification failed',
            error: error.message,
        }
    }
}

// Get User Orders
exports.getUserOrders = async (ctx) => {
    try {
        const userId = ctx.state.user._id

        const orders = await Order.find({
            userId,
            'payment.status': 'completed' // Only show completed orders
        })
            .sort({ createdAt: -1 })
            .select('-payment.razorpaySignature') // Exclude sensitive info

        ctx.status = 200
        ctx.body = {
            success: true,
            data: orders,
        }
    } catch (error) {
        console.error('Get user orders error:', error)
        ctx.status = 500
        ctx.body = {
            success: false,
            message: 'Failed to fetch orders',
            error: error.message,
        }
    }
}

// Get Order by ID
exports.getOrderById = async (ctx) => {
    try {
        const userId = ctx.state.user._id
        const { orderId } = ctx.params

        if (!mongoose.Types.ObjectId.isValid(orderId)) {
            ctx.status = 400
            ctx.body = {
                success: false,
                message: 'Invalid order ID',
            }
            return
        }

        const order = await Order.findOne({ _id: orderId, userId })

        if (!order) {
            ctx.status = 404
            ctx.body = {
                success: false,
                message: 'Order not found',
            }
            return
        }

        ctx.status = 200
        ctx.body = {
            success: true,
            data: order,
        }
    } catch (error) {
        console.error('Get order details error:', error)
        ctx.status = 500
        ctx.body = {
            success: false,
            message: 'Failed to fetch order details',
            error: error.message,
        }
    }
}

// ─── Admin Controllers ────────────────────────────────────────────────────────

// @desc   Get all non-completed orders (admin)
// @route  GET /api/admin/orders/all
// @access Admin
exports.getAllOrdersAdmin = async (ctx) => {
    try {
        const orders = await Order.find({
            'payment.status': 'completed',
            orderStatus: { $ne: 'delivered' },
        })
            .sort({ createdAt: -1 })
            .select('-payment.razorpaySignature')

        ctx.status = 200
        ctx.body = { success: true, data: orders }
    } catch (error) {
        console.error('Admin get all orders error:', error)
        ctx.status = 500
        ctx.body = { success: false, message: 'Failed to fetch orders' }
    }
}

// @desc   Get completed/delivered orders (admin)
// @route  GET /api/admin/orders/completed
// @access Admin
exports.getCompletedOrdersAdmin = async (ctx) => {
    try {
        const orders = await Order.find({
            'payment.status': 'completed',
            orderStatus: 'delivered',
        })
            .sort({ createdAt: -1 })
            .select('-payment.razorpaySignature')

        ctx.status = 200
        ctx.body = { success: true, data: orders }
    } catch (error) {
        console.error('Admin get completed orders error:', error)
        ctx.status = 500
        ctx.body = { success: false, message: 'Failed to fetch completed orders' }
    }
}

// @desc   Delete an order (admin)
// @route  DELETE /api/admin/orders/:orderId
// @access Admin
exports.deleteOrderAdmin = async (ctx) => {
    try {
        const { orderId } = ctx.params

        if (!mongoose.Types.ObjectId.isValid(orderId)) {
            ctx.status = 400
            ctx.body = { success: false, message: 'Invalid order ID' }
            return
        }

        const order = await Order.findByIdAndDelete(orderId)

        if (!order) {
            ctx.status = 404
            ctx.body = { success: false, message: 'Order not found' }
            return
        }

        ctx.status = 200
        ctx.body = { success: true, message: 'Order deleted successfully' }
    } catch (error) {
        console.error('Admin delete order error:', error)
        ctx.status = 500
        ctx.body = { success: false, message: 'Failed to delete order' }
    }
}

// @desc   Update order status (admin)
// @route  PATCH /api/admin/orders/:orderId/status
// @access Admin
exports.updateOrderStatusAdmin = async (ctx) => {
    try {
        const { orderId } = ctx.params
        const { orderStatus } = ctx.request.body

        const VALID_STATUSES = ['processing', 'shipped', 'delivered', 'cancelled']

        if (!orderStatus || !VALID_STATUSES.includes(orderStatus)) {
            ctx.status = 400
            ctx.body = {
                success: false,
                message: `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}`,
            }
            return
        }

        if (!mongoose.Types.ObjectId.isValid(orderId)) {
            ctx.status = 400
            ctx.body = { success: false, message: 'Invalid order ID' }
            return
        }

        const order = await Order.findByIdAndUpdate(
            orderId,
            {
                orderStatus,
                $push: {
                    statusHistory: {
                        status: orderStatus,
                        changedBy: ctx.state.user.name || 'Admin', // Assuming name is available in state.user
                        changedAt: new Date()
                    }
                }
            },
            { new: true, runValidators: true }
        )

        if (!order) {
            ctx.status = 404
            ctx.body = { success: false, message: 'Order not found' }
            return
        }

        ctx.status = 200
        ctx.body = {
            success: true,
            message: `Order status updated to "${orderStatus}"`,
            data: order,
        }
    } catch (error) {
        console.error('Admin update order status error:', error)
        ctx.status = 500
        ctx.body = { success: false, message: 'Failed to update order status' }
    }
}


