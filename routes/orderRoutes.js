const Router = require('@koa/router')
const { auth } = require('../middleware/auth')
const {
    createOrder,
    verifyPayment,
    getUserOrders,
    getOrderById,
} = require('../controllers/orderController')

const router = new Router({
    prefix: '/api/orders',
})

// Order routes - all protected
router.post('/create', auth, createOrder)
router.post('/verify', auth, verifyPayment)
router.get('/', auth, getUserOrders)
router.get('/:orderId', auth, getOrderById)

module.exports = router
