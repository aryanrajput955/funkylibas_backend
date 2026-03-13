const mongoose = require('mongoose')

const faqSchema = new mongoose.Schema({
	question: {
		type: String,
		required: true,
		trim: true,
	},
	answer: {
		type: String,
		required: true,
		trim: true,
	},
})

const descriptionDropdownSchema = new mongoose.Schema({
	heading: {type: String, trim: true},
	content: {type: String, trim: true},
})

const productSchema = new mongoose.Schema(
	{
		title: {
			type: String,
			required: [true, 'Please provide a product title'],
			trim: true,
			maxlength: [200, 'Title cannot be more than 200 characters'],
		},
		slug: {
			type: String,
			unique: true,
			sparse: true,
			trim: true,
			lowercase: true,
		},
		category: {
			type: mongoose.Schema.Types.ObjectId,
			ref: 'Category',
			required: [true, 'Please provide a category'],
		},
		brand: {
			type: String,
			required: [true, 'Please provide a brand'],
			trim: true,
		},
		sku: {
			type: String,
			unique: true,
			sparse: true, // Allows null/undefined to not conflict
			trim: true,
		},
		hasVariants: {
			type: Boolean,
			default: false,
		},
		variants: [
			{
				sku: {
					type: String,
				},
				attributes: [
					{
						key: {type: String, required: true}, // e.g., "Color"
						value: {type: String, required: true}, // e.g., "Red"
					},
				],
				price: {
					type: Number,
					required: true,
				},
				stock: {
					type: Number,
					default: 0,
				},
				images: [
					{
						url: {
							type: String,
							required: true,
						},
						key: {
							type: String,
							required: true,
						},
					},
				],
			},
		],
		images: [
			{
				url: {
					type: String,
					required: true,
				},
				key: {
					type: String,
					required: true,
				},
			},
		],
		description: {
			type: String,
			required: [true, 'Please provide a product description'],
			trim: true,
		},
		descriptionDropdowns: [
			{
				heading: { type: String, required: true },
				content: { type: String, required: true },
			},
		],
		videoSection: {
			heading: { type: String },
			video: {
				url: { type: String },
				key: { type: String }
			}
		},
		price: {
			type: Number,
			required: [true, 'Please provide a price'],
			min: [0, 'Price cannot be negative'],
		},
		offer: {
			type: Number,
			default: 0,
			min: [0, 'Offer cannot be negative'],
			max: [100, 'Offer cannot be more than 100%'],
		},
		finalPrice: {
			type: Number,
		},
		ratings: {
			type: Number,
			default: 0,
			min: [0, 'Rating cannot be less than 0'],
			max: [5, 'Rating cannot be more than 5'],
		},
		stock: {
			type: Number,
			default: 0,
			min: [0, 'Stock cannot be negative'],
		},
		faqs: [faqSchema],
		descriptionDropdowns: [descriptionDropdownSchema],
		videoSection: {
			heading: {type: String, trim: true},
			video: {
				url: {type: String},
				key: {type: String},
			},
		},
		isActive: {
			type: Boolean,
			default: true,
		},
	},
	{
		timestamps: true,
	},
)

// Helper: generate a URL-friendly slug from a string
const generateSlugFromTitle = (title) =>
	title
		.toLowerCase()
		.trim()
		.replace(/[^a-z0-9\s-]/g, '')
		.replace(/\s+/g, '-')
		.replace(/-+/g, '-')

// Calculate final price and stock before saving
productSchema.pre('save', async function () {
	// Helper to generate random string
	const generateRandomStr = () =>
		Math.random().toString(36).substring(2, 6).toUpperCase()

	// 0a. Auto-generate slug from title if missing or title changed
	if (!this.slug || this.isModified('title')) {
		const baseSlug = generateSlugFromTitle(this.title)
		// Ensure uniqueness by checking for conflicts
		let slug = baseSlug
		let count = 1
		// eslint-disable-next-line no-constant-condition
		while (true) {
			const existing = await mongoose.model('Product').findOne({
				slug,
				_id: {$ne: this._id},
			})
			if (!existing) break
			slug = `${baseSlug}-${count++}`
		}
		this.slug = slug
	}

	// 0b. Auto-generate SKU if missing
	if (!this.sku) {
		// Format: BRD-TITLE-RAND
		const brandCode = this.brand
			? this.brand.substring(0, 3).toUpperCase()
			: 'GEN'
		const titleCode = this.title
			? this.title
					.replace(/[^a-zA-Z0-9]/g, '')
					.substring(0, 3)
					.toUpperCase()
			: 'PRD'
		this.sku = `${brandCode}-${titleCode}-${generateRandomStr()}`
	}

	// 1. Handle Final Price Calculation for Base Product

	if (this.isModified('price') || this.isModified('offer')) {
		this.finalPrice = this.price - (this.price * this.offer) / 100
	}

	// 2. Handle Variants Logic
	if (this.hasVariants && this.variants && this.variants.length > 0) {
		// Set Display Price to the lowest variant price
		// We use the variant price directly as they are transactional prices
		const minPrice = Math.min(...this.variants.map((v) => v.price))
		this.price = minPrice
		// Recalculate finalPrice based on the new base price (display price)
		this.finalPrice = this.price - (this.price * this.offer) / 100

		// Set Total Stock to sum of variant stocks
		const totalStock = this.variants.reduce((sum, v) => sum + (v.stock || 0), 0)
		this.stock = totalStock

		// Auto-generate Variant SKUs if missing
		this.variants.forEach((variant) => {
			if (!variant.sku) {
				// Format: PARENT_SKU-ATTR-RAND
				const attrCode = variant.attributes
					.map((a) => a.value.substring(0, 3).toUpperCase())
					.join('-')
				variant.sku = `${this.sku}-${attrCode}`
			}
		})
	}
})

module.exports = mongoose.model('Product', productSchema)
