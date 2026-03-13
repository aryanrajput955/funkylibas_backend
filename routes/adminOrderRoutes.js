const Router = require('@koa/router')
const { auth, isAdmin } = require('../middleware/auth')
const {
    getAllOrdersAdmin,
    getCompletedOrdersAdmin,
    deleteOrderAdmin,
    updateOrderStatusAdmin,
} = require('../controllers/orderController')

const router = new Router({
    prefix: '/api/admin/orders',
})

router.get('/all', auth, isAdmin, getAllOrdersAdmin)
router.get('/completed', auth, isAdmin, getCompletedOrdersAdmin)
router.patch('/:orderId/status', auth, isAdmin, updateOrderStatusAdmin)
router.delete('/:orderId', auth, isAdmin, deleteOrderAdmin)

module.exports = router

