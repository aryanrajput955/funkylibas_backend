
require('dotenv').config()
const mongoose = require('mongoose')

const dropIndex = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI)
        console.log('Connected to MongoDB')

        const collection = mongoose.connection.collection('carts')

        // List indexes first
        const indexes = await collection.indexes()
        console.log('Current Indexes:', indexes)

        // Drop user_1 if it exists
        const indexName = 'user_1'
        const indexExists = indexes.some(idx => idx.name === indexName)

        if (indexExists) {
            await collection.dropIndex(indexName)
            console.log(`Dropped index: ${indexName}`)
        } else {
            console.log(`Index ${indexName} not found.`)
        }

        process.exit(0)
    } catch (error) {
        console.error('Error:', error)
        process.exit(1)
    }
}

dropIndex()
