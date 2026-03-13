const { s3, bucketName } = require('../config/aws')
const sharp = require('sharp')
const { v4: uuidv4 } = require('uuid')

/**
 * Upload image to AWS S3 from base64 string
 * @param {string} base64Image - Base64 encoded image string
 * @param {string} folder - Folder name in S3 bucket (default: 'products')
 * @returns {Promise<{url: string, key: string}>}
 */
const uploadToS3 = async (base64Image, folder = 'products') => {
	try {
		// Extract base64 data and convert to buffer
		const base64Data = base64Image.replace(/^data:image\/\w+;base64,/, '')
		const imageBuffer = Buffer.from(base64Data, 'base64')

		// Process image with Sharp (resize and optimize)
		const processedImage = await sharp(imageBuffer)
			.resize(1000, 1000, {
				fit: 'inside',
				withoutEnlargement: true,
			})
			.jpeg({ quality: 80 })
			.toBuffer()

		// Generate unique filename
		const timestamp = Date.now()
		const uniqueId = uuidv4()
		const filename = `${timestamp}-${uniqueId}.jpg`
		const key = `${folder}/${filename}`

		// Upload to S3
		const uploadParams = {
			Bucket: bucketName,
			Key: key,
			Body: processedImage,
			ContentType: 'image/jpeg',
		}

		const uploadResult = await s3.upload(uploadParams).promise()

		return {
			url: uploadResult.Location,
			key: uploadResult.Key,
		}
	} catch (error) {
		console.error('S3 upload error:', error)
		throw new Error('Failed to upload image to S3')
	}
}

/**
 * Upload video to AWS S3 from base64 string
 * @param {string} base64Video - Base64 encoded video string
 * @param {string} folder - Folder name in S3 bucket (default: 'products/videos')
 * @returns {Promise<{url: string, key: string}>}
 */
const uploadVideoToS3 = async (base64Video, folder = 'products/videos') => {
	try {
		const mimeMatch = base64Video.match(/^data:(.+);base64,/)
		const mimeType = mimeMatch ? mimeMatch[1] : 'video/mp4'
		const ext = mimeType.split('/')[1] || 'mp4'
		const base64Data = base64Video.replace(/^data:.+;base64,/, "")
		const videoBuffer = Buffer.from(base64Data, "base64")

		const timestamp = Date.now()
		const { v4: uuidv4 } = require('uuid')
		const uniqueId = uuidv4()
		const filename = timestamp + "-" + uniqueId + "." + ext
		const key = folder + "/" + filename

		const uploadParams = {
			Bucket: bucketName,
			Key: key,
			Body: videoBuffer,
			ContentType: mimeType,
		}

		const uploadResult = await s3.upload(uploadParams).promise()

		return {
			url: uploadResult.Location,
			key: uploadResult.Key,
		}
	} catch (error) {
		console.error('S3 video upload error:', error)
		throw new Error('Failed to upload video to S3')
	}
}

/**
 * Delete image from S3
 * @param {string} key - S3 object key of the image to delete
 * @returns {Promise<void>}
 */
const deleteFromS3 = async (key) => {
	try {
		const deleteParams = {
			Bucket: bucketName,
			Key: key,
		}

		await s3.deleteObject(deleteParams).promise()
	} catch (error) {
		console.error('S3 delete error:', error)
		throw new Error('Failed to delete image from S3')
	}
}

/**
 * Delete multiple images from S3
 * @param {string[]} keys - Array of S3 object keys to delete
 * @returns {Promise<void>}
 */
const deleteMultipleFromS3 = async (keys) => {
	try {
		if (!keys || keys.length === 0) {
			return
		}

		// S3 deleteObjects can handle up to 1000 objects per request
		const deleteParams = {
			Bucket: bucketName,
			Delete: {
				Objects: keys.map((key) => ({ Key: key })),
				Quiet: false,
			},
		}

		await s3.deleteObjects(deleteParams).promise()
	} catch (error) {
		console.error('S3 delete multiple error:', error)
		throw new Error('Failed to delete images from S3')
	}
}

module.exports = {
	uploadToS3,
	uploadVideoToS3,
	deleteFromS3,
	deleteMultipleFromS3,
}