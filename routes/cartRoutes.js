const cartController = require('../controllers/cartController')
const { auth } = require('../middleware/auth')
const Router = require('@koa/router')
const router = new Router({
    prefix: '/api/cart',
})

// All cart routes require authentication
router.get('/', auth, cartController.getCart)
router.post('/add', auth, cartController.addToCart)
router.put('/update', auth, cartController.updateCart)
router.post('/merge', auth, cartController.mergeCart)
router.delete('/remove/:productId', auth, cartController.removeFromCart)
router.delete('/clear', auth, cartController.clearCart)

module.exports = router
