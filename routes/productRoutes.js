const Router = require('koa-router')
const {
	addProduct,
	getAllProducts,
	getProductById,
	updateProduct,
	deleteProduct,
} = require('../controllers/productController')
const { auth, isAdmin } = require('../middleware/auth')

const router = new Router({
	prefix: '/api/products',
})

// Public routes
router.get('/', getAllProducts)
router.get('/:id', getProductById)

// Protected routes (Admin only)
router.post('/', auth, isAdmin, addProduct)
router.put('/:id', auth, isAdmin, updateProduct)
router.delete('/:id', auth, isAdmin, deleteProduct)

module.exports = router
