// Polyfill for Array.prototype.toReversed (Node.js < 20)
if (!Array.prototype.toReversed) {
	Array.prototype.toReversed = function () {
		return this.slice().reverse()
	}
}

require('dotenv').config()
const Koa = require('koa')
const bodyParser = require('koa-bodyparser')
const json = require('koa-json')
const logger = require('koa-logger')
const cors = require('koa2-cors')

const connectDB = require('./config/database')
const errorHandler = require('./middleware/errorHandler')

// Import routes
const indexRoutes = require('./routes/index')
const authRoutes = require('./routes/authRoutes')
const productRoutes = require('./routes/productRoutes')
const categoryRoutes = require('./routes/categoryRoutes')
const blogRoutes = require('./routes/blogRoutes')
const cartRoutes = require('./routes/cartRoutes')
const orderRoutes = require('./routes/orderRoutes')
const adminOrderRoutes = require('./routes/adminOrderRoutes')
const contactRoutes = require('./routes/contactRoutes')

// Initialize app
const app = new Koa()

// Connect to database
connectDB()

// Middleware
app.use(errorHandler)
app.use(
	cors({
		origin: (ctx) => {
			const requestOrigin = ctx.request.header.origin

			const allowedOrigins = [
				'http://localhost:3000',
				'https://ancient-health.vercel.app',
				'https://ancienthealth.in',
				'https://www.ancienthealth.in',
			]

			if (!requestOrigin) return '*' // for curl / server-side

			if (allowedOrigins.includes(requestOrigin)) {
				return requestOrigin
			}

			return false
		},
		credentials: true,
		allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
		allowHeaders: ['Content-Type', 'Authorization'],
	})
)
app.use(logger())
app.use(json())
app.use(bodyParser({ jsonLimit: '50mb' })) // Increased limit for base64 images

// Routes
app.use(indexRoutes.routes()).use(indexRoutes.allowedMethods())
app.use(authRoutes.routes()).use(authRoutes.allowedMethods())
app.use(productRoutes.routes()).use(productRoutes.allowedMethods())
app.use(categoryRoutes.routes()).use(categoryRoutes.allowedMethods())
app.use(blogRoutes.routes()).use(blogRoutes.allowedMethods())
app.use(cartRoutes.routes()).use(cartRoutes.allowedMethods())
app.use(orderRoutes.routes()).use(orderRoutes.allowedMethods())
app.use(adminOrderRoutes.routes()).use(adminOrderRoutes.allowedMethods())
app.use(contactRoutes.routes()).use(contactRoutes.allowedMethods())

// Server configuration
const PORT = process.env.PORT || 3010

app.listen(PORT, () => {
	console.log(`🚀 Server running on port ${PORT}`)
	console.log(`🌍 Environment: ${process.env.NODE_ENV}`)
	console.log(`📍 API Base URL: http://localhost:${PORT}`)
})

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
	console.log('Unhandled Rejection! Shutting down...')
	console.error(err.name, err.message)
	process.exit(1)
})

module.exports = app
