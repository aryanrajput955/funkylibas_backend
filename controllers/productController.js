const mongoose = require('mongoose')
const Product = require('../models/Product')
const {
	uploadToS3,
	uploadVideoToS3,
	deleteMultipleFromS3,
} = require('../utils/s3Helper')

/**
 * @route   POST /api/products
 * @desc    Add a new product
 * @access  Private (Admin only)
 */
const addProduct = async (ctx) => {
	try {
		const {
			title,
			category,
			images,
			description,
			price,
			offer,
			ratings,
			stock,
			faqs,
			brand,
			sku,
			hasVariants,
			variants,
			descriptionDropdowns,
			videoSection,
		} = ctx.request.body

		// Validate required fields
		if (!title || !category || !description || !brand || price === undefined) {
			ctx.status = 400
			ctx.body = {
				success: false,
				message: 'Please provide all required fields',
			}
			return
		}

		// Upload images to S3
		const uploadedImages = []
		if (images && images.length > 0) {
			for (const image of images) {
				const uploaded = await uploadToS3(image)
				uploadedImages.push(uploaded)
			}
		}

		// Process variants images
		if (hasVariants && variants && variants.length > 0) {
			for (let i = 0; i < variants.length; i++) {
				if (variants[i].images && variants[i].images.length > 0) {
					const uploadedVariantImages = []
					for (const img of variants[i].images) {
						if (img) {
							const uploaded = await uploadToS3(img, 'products/variants')
							uploadedVariantImages.push(uploaded)
						}
					}
					variants[i].images = uploadedVariantImages
				}
			}
		}

		// Process video if present
		let processedVideoSection = {}
		if (videoSection) {
			processedVideoSection.heading = videoSection.heading || ''

			if (videoSection.video && typeof videoSection.video === 'string' && videoSection.video.startsWith('data:')) {
				const uploadedVideo = await uploadVideoToS3(videoSection.video, 'products/videos')
				processedVideoSection.video = uploadedVideo
			} else if (videoSection.video && videoSection.video.url) {
				// Fallback in case it's passed directly 
				processedVideoSection.video = videoSection.video
			}
		}

		// Create product
		const product = await Product.create({
			title,
			category,
			images: uploadedImages,
			description,
			price,
			offer: offer || 0,
			ratings: ratings || 0,
			stock: stock !== undefined ? stock : 0,
			faqs: faqs || [],
			brand,
			sku,
			hasVariants: hasVariants || false,
			variants: variants || [],
			descriptionDropdowns: descriptionDropdowns || [],
		})

		// Handle videoSection for new product
		if (videoSection && videoSection.video) {
			if (
				typeof videoSection.video === 'string' &&
				videoSection.video.startsWith('data:video')
			) {
				const uploadedVideo = await uploadVideoToS3(
					videoSection.video,
					'products/videos',
				)
				product.videoSection = {
					heading: videoSection.heading || '',
					video: uploadedVideo,
				}
			} else {
				product.videoSection = videoSection
			}
			await product.save()
		}

		await product.populate('category', 'name slug')

		ctx.status = 201
		ctx.body = {
			success: true,
			message: 'Product added successfully',
			data: product,
		}
	} catch (error) {
		console.error('Add product error:', error)
		ctx.status = 500
		ctx.body = {
			success: false,
			message: error.message || 'Failed to add product',
		}
	}
}

/**
 * @route   GET /api/products
 * @desc    Get all products
 * @access  Public
 */
const getAllProducts = async (ctx) => {
	try {
		const {
			page = 1,
			limit = 10,
			category,
			search,
			brand,
			stockStatus,
		} = ctx.query

		const query = {}

		// Filter by category
		if (category) {
			query.category = category
		}

		// Filter by brand
		if (brand) {
			query.brand = { $regex: brand, $options: 'i' }
		}

		// Filter by stock status
		if (stockStatus) {
			if (stockStatus === 'in_stock') {
				query.stock = { $gt: 10 }
			} else if (stockStatus === 'low_stock') {
				query.stock = { $gt: 0, $lte: 10 }
			} else if (stockStatus === 'no_stock') {
				query.stock = { $lte: 0 }
			}
		}

		// Search by title or description
		if (search) {
			query.$or = [
				{ title: { $regex: search, $options: 'i' } },
				{ description: { $regex: search, $options: 'i' } },
			]
		}

		const skip = (page - 1) * limit

		const products = await Product.find(query)
			.populate('category', 'name slug')
			.sort({ createdAt: -1 })
			.skip(skip)
			.limit(parseInt(limit))

		const total = await Product.countDocuments(query)

		ctx.status = 200
		ctx.body = {
			success: true,
			data: products,
			pagination: {
				page: parseInt(page),
				limit: parseInt(limit),
				total,
				pages: Math.ceil(total / limit),
			},
		}
	} catch (error) {
		console.error('Get products error:', error)
		ctx.status = 500
		ctx.body = {
			success: false,
			message: error.message || 'Failed to fetch products',
		}
	}
}

/**
 * @route   GET /api/products/:id
 * @desc    Get single product by ID
 * @access  Public
 */
const getProductById = async (ctx) => {
	try {
		const {id} = ctx.params
		let product

		// Try by MongoDB ObjectId first, then fall back to slug
		if (mongoose.Types.ObjectId.isValid(id)) {
			product = await Product.findById(id).populate(
				'category',
				'name slug description',
			)
		}

		if (!product) {
			product = await Product.findOne({slug: id}).populate(
				'category',
				'name slug description',
			)
		}

		if (!product) {
			ctx.status = 404
			ctx.body = {
				success: false,
				message: 'Product not found',
			}
			return
		}

		ctx.status = 200
		ctx.body = {
			success: true,
			data: product,
		}
	} catch (error) {
		console.error('Get product error:', error)
		ctx.status = 500
		ctx.body = {
			success: false,
			message: error.message || 'Failed to fetch product',
		}
	}
}

/**
 * @route   PUT /api/products/:id
 * @desc    Update product
 * @access  Private (Admin only)
 */
const updateProduct = async (ctx) => {
	try {
		const {
			title,
			category,
			images,
			description,
			price,
			offer,
			ratings,
			stock,
			faqs,
			brand,
			sku,
			hasVariants,
			variants,
			descriptionDropdowns,
			videoSection,
		} = ctx.request.body

		const product = await Product.findById(ctx.params.id)

		if (!product) {
			ctx.status = 404
			ctx.body = {
				success: false,
				message: 'Product not found',
			}
			return
		}

		// Handle image updates if provided
		if (images && images.length > 0) {
			// Delete old images from S3
			const oldKeys = product.images.map((img) => img.key)
			if (oldKeys.length > 0) {
				await deleteMultipleFromS3(oldKeys)
			}

			// Upload new images to S3
			const uploadedImages = []
			for (const image of images) {
				const uploaded = await uploadToS3(image)
				uploadedImages.push(uploaded)
			}
			product.images = uploadedImages
		}

		// Update fields
		if (title) product.title = title
		if (category) product.category = category
		if (description) product.description = description
		if (price !== undefined) product.price = price
		if (offer !== undefined) product.offer = offer
		if (ratings !== undefined) product.ratings = ratings
		if (stock !== undefined) product.stock = stock
		if (faqs) product.faqs = faqs

		// New fields update
		if (brand) product.brand = brand
		if (sku !== undefined) product.sku = sku
		if (hasVariants !== undefined) product.hasVariants = hasVariants

		if (descriptionDropdowns !== undefined) {
			product.descriptionDropdowns = descriptionDropdowns
		}

		if (videoSection !== undefined) {
			let updatedVideoSection = { ...product.videoSection, ...videoSection }

			// Process video upload if base64 provided
			if (videoSection.video && typeof videoSection.video === 'string' && videoSection.video.startsWith('data:')) {
				// Delete old video if exists
				if (product.videoSection && product.videoSection.video && product.videoSection.video.key) {
					await deleteFromS3(product.videoSection.video.key).catch(e => console.error('Failed to delete old video:', e))
				}
				// Upload new video
				const uploadedVideo = await uploadVideoToS3(videoSection.video, 'products/videos')
				updatedVideoSection.video = uploadedVideo
			}

			product.videoSection = updatedVideoSection
		}

		// Handle variants
		if (hasVariants && variants) {
			// Process variant images (upload new ones to S3)
			if (variants.length > 0) {
				for (let i = 0; i < variants.length; i++) {
					if (variants[i].images && variants[i].images.length > 0) {
						const processedImages = []
						for (const img of variants[i].images) {
							// Check if it's a new base64 image
							if (typeof img === 'string' && img.startsWith('data:image')) {
								const uploaded = await uploadToS3(img, 'products/variants')
								processedImages.push(uploaded)
							} else {
								// Keep existing image object
								processedImages.push(img)
							}
						}
						variants[i].images = processedImages
					}
				}
			}
			product.variants = variants
			// Note: The pre-save hook will handle price/stock recalculation
		} else if (hasVariants === false) {
			// If turning off variants, clear them? Or just ignore?
			// Better to keep data but respect the flag.
			// However, the user might want to reset price/stock to manual input.
			if (price !== undefined) product.price = price
			if (stock !== undefined) product.stock = stock
		}

		// Update descriptionDropdowns
		if (descriptionDropdowns !== undefined) {
			product.descriptionDropdowns = descriptionDropdowns
		}

		// Update videoSection
		if (videoSection !== undefined) {
			if (
				videoSection &&
				videoSection.video &&
				typeof videoSection.video === 'string' &&
				videoSection.video.startsWith('data:video')
			) {
				const uploadedVideo = await uploadVideoToS3(
					videoSection.video,
					'products/videos',
				)
				product.videoSection = {
					heading: videoSection.heading || '',
					video: uploadedVideo,
				}
			} else {
				product.videoSection = videoSection
			}
		}

		await product.save()
		await product.populate('category', 'name slug')

		ctx.status = 200
		ctx.body = {
			success: true,
			message: 'Product updated successfully',
			data: product,
		}
	} catch (error) {
		console.error('Update product error:', error)
		ctx.status = 500
		ctx.body = {
			success: false,
			message: error.message || 'Failed to update product',
		}
	}
}

/**
 * @route   DELETE /api/products/:id
 * @desc    Delete product
 * @access  Private (Admin only)
 */
const deleteProduct = async (ctx) => {
	try {
		const product = await Product.findById(ctx.params.id)

		if (!product) {
			ctx.status = 404
			ctx.body = {
				success: false,
				message: 'Product not found',
			}
			return
		}

		// Delete images from S3
		const keys = product.images.map((img) => img.key)
		if (keys.length > 0) {
			await deleteMultipleFromS3(keys)
		}

		// Delete video from S3 if exists
		if (product.videoSection && product.videoSection.video && product.videoSection.video.key) {
			await deleteFromS3(product.videoSection.video.key).catch(e => console.error('Failed to delete video:', e))
		}

		await Product.findByIdAndDelete(ctx.params.id)

		ctx.status = 200
		ctx.body = {
			success: true,
			message: 'Product deleted successfully',
		}
	} catch (error) {
		console.error('Delete product error:', error)
		ctx.status = 500
		ctx.body = {
			success: false,
			message: error.message || 'Failed to delete product',
		}
	}
}

module.exports = {
	addProduct,
	getAllProducts,
	getProductById,
	updateProduct,
	deleteProduct,
}
