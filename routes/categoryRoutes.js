const Router = require('koa-router')
const {
	addCategory,
	getAllCategories,
	getCategoryById,
	updateCategory,
	deleteCategory,
} = require('../controllers/categoryController')
const { auth, isAdmin } = require('../middleware/auth')

const router = new Router({
	prefix: '/api/categories',
})

// Public routes
router.get('/', getAllCategories)
router.get('/:id', getCategoryById)

// Protected routes (Admin only)
router.post('/', auth, isAdmin, addCategory)
router.put('/:id', auth, isAdmin, updateCategory)
router.delete('/:id', auth, isAdmin, deleteCategory)

module.exports = router
