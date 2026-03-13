const Router = require('@koa/router')
const blogController = require('../controllers/blogController')
const { auth, isAdmin } = require('../middleware/auth')

const router = new Router({
	prefix: '/api/blogs',
})

// Blog routes
router.post('/', auth, isAdmin, blogController.addBlog)
router.get('/', blogController.getAllBlogs)
router.get('/:id', blogController.getBlogById)
router.put('/:id', auth, isAdmin, blogController.updateBlog)
router.delete('/:id', auth, isAdmin, blogController.deleteBlog)

module.exports = router
