/**
 * One-time migration script: generate slugs for all existing products that don't have one.
 * Run with: node migrate_slugs.js
 */
require('dotenv').config()
const mongoose = require('mongoose')
const connectDB = require('./config/database')

const generateSlugFromTitle = (title) =>
	title
		.toLowerCase()
		.trim()
		.replace(/[^a-z0-9\s-]/g, '')
		.replace(/\s+/g, '-')
		.replace(/-+/g, '-')

const run = async () => {
	await connectDB()

	// Use the Product model directly after connection
	const Product = require('./models/Product')

	const products = await Product.find({slug: {$in: [null, undefined, '']}})
	console.log(`Found ${products.length} products without a slug.`)

	const usedSlugs = new Set(
		(await Product.find({slug: {$exists: true, $ne: ''}}, 'slug')).map(
			(p) => p.slug,
		),
	)

	let updated = 0
	for (const product of products) {
		const baseSlug = generateSlugFromTitle(product.title)
		let slug = baseSlug
		let count = 1
		while (usedSlugs.has(slug)) {
			slug = `${baseSlug}-${count++}`
		}
		usedSlugs.add(slug)

		await Product.updateOne({_id: product._id}, {$set: {slug}})
		console.log(`  ✓ "${product.title}"  →  ${slug}`)
		updated++
	}

	console.log(`\nMigration complete. Updated ${updated} products.`)
	await mongoose.disconnect()
}

run().catch((err) => {
	console.error('Migration failed:', err)
	process.exit(1)
})
