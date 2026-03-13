const Cart = require('../models/Cart')
const Product = require('../models/Product')

// Get user's cart
exports.getCart = async (ctx) => {
    try {
        const userId = ctx.state.user._id

        let cart = await Cart.findOne({ userId }).populate('items.productId', 'stock')

        if (!cart) {
            // Return empty cart if not found
            ctx.status = 200
            ctx.body = {
                success: true,
                data: {
                    items: [],
                    totalItems: 0,
                    totalPrice: 0,
                },
            }
            return
        }

        // Validate stock for each item and update if needed
        let stockUpdated = false
        cart.items = cart.items.filter((item) => {
            if (!item.productId) {
                // Product was deleted
                stockUpdated = true
                return false
            }

            // Update cached stock
            if (item.stock !== item.productId.stock) {
                item.stock = item.productId.stock
                stockUpdated = true
            }

            return true
        })

        if (stockUpdated) {
            await cart.save()
        }

        ctx.status = 200
        ctx.body = {
            success: true,
            data: {
                items: cart.items,
                totalItems: cart.totalItems,
                totalPrice: cart.totalPrice,
            },
        }
    } catch (error) {
        console.error('Get cart error:', error)
        ctx.status = 500
        ctx.body = {
            success: false,
            message: 'Failed to fetch cart',
            error: error.message,
        }
    }
}

// Add item to cart
exports.addToCart = async (ctx) => {
    try {
        const userId = ctx.state.user._id
        const { productId, quantity = 1 } = ctx.request.body

        // Validate input
        if (!productId) {
            ctx.status = 400
            ctx.body = {
                success: false,
                message: 'Product ID is required',
            }
            return
        }

        if (quantity < 1) {
            ctx.status = 400
            ctx.body = {
                success: false,
                message: 'Quantity must be at least 1',
            }
            return
        }

        // Check if product exists and has stock
        const product = await Product.findById(productId)

        if (!product) {
            ctx.status = 404
            ctx.body = {
                success: false,
                message: 'Product not found',
            }
            return
        }

        if (!product.isActive) {
            ctx.status = 400
            ctx.body = {
                success: false,
                message: 'Product is not available',
            }
            return
        }

        if (product.stock < quantity) {
            ctx.status = 400
            ctx.body = {
                success: false,
                message: 'Insufficient stock',
                availableStock: product.stock,
            }
            return
        }

        // Find or create cart
        let cart = await Cart.findOne({ userId })

        if (!cart) {
            cart = new Cart({
                userId,
                items: [],
            })
        }

        // Check if product already in cart
        const existingItemIndex = cart.items.findIndex(
            (item) => item.productId.toString() === productId
        )

        if (existingItemIndex > -1) {
            // Update quantity
            const newQuantity = cart.items[existingItemIndex].quantity + quantity

            if (newQuantity > product.stock) {
                ctx.status = 400
                ctx.body = {
                    success: false,
                    message: 'Insufficient stock',
                    availableStock: product.stock,
                    currentCartQuantity: cart.items[existingItemIndex].quantity,
                }
                return
            }

            cart.items[existingItemIndex].quantity = newQuantity
            cart.items[existingItemIndex].stock = product.stock
        } else {
            // Add new item
            const imageUrl =
                product.images && product.images.length > 0
                    ? product.images[0].url
                    : ''

            cart.items.push({
                productId: product._id,
                title: product.title,
                price: product.finalPrice || product.price,
                image: imageUrl,
                quantity,
                stock: product.stock,
            })
        }

        await cart.save()

        ctx.status = 200
        ctx.body = {
            success: true,
            message: 'Product added to cart',
            data: {
                items: cart.items,
                totalItems: cart.totalItems,
                totalPrice: cart.totalPrice,
            },
        }
    } catch (error) {
        console.error('Add to cart error:', error)
        ctx.status = 500
        ctx.body = {
            success: false,
            message: 'Failed to add product to cart',
            error: error.message,
        }
    }
}

// Update cart item quantity
exports.updateCart = async (ctx) => {
    try {
        const userId = ctx.state.user._id
        const { productId, quantity } = ctx.request.body

        // Validate input
        if (!productId || quantity === undefined) {
            ctx.status = 400
            ctx.body = {
                success: false,
                message: 'Product ID and quantity are required',
            }
            return
        }

        if (quantity < 1) {
            ctx.status = 400
            ctx.body = {
                success: false,
                message: 'Quantity must be at least 1',
            }
            return
        }

        // Find cart
        const cart = await Cart.findOne({ userId })

        if (!cart) {
            ctx.status = 404
            ctx.body = {
                success: false,
                message: 'Cart not found',
            }
            return
        }

        // Find item in cart
        const itemIndex = cart.items.findIndex(
            (item) => item.productId.toString() === productId
        )

        if (itemIndex === -1) {
            ctx.status = 404
            ctx.body = {
                success: false,
                message: 'Product not found in cart',
            }
            return
        }

        // Check product stock
        const product = await Product.findById(productId)

        if (!product) {
            ctx.status = 404
            ctx.body = {
                success: false,
                message: 'Product not found',
            }
            return
        }

        if (quantity > product.stock) {
            ctx.status = 400
            ctx.body = {
                success: false,
                message: 'Insufficient stock',
                availableStock: product.stock,
            }
            return
        }

        // Update quantity
        cart.items[itemIndex].quantity = quantity
        cart.items[itemIndex].stock = product.stock

        await cart.save()

        ctx.status = 200
        ctx.body = {
            success: true,
            message: 'Cart updated successfully',
            data: {
                items: cart.items,
                totalItems: cart.totalItems,
                totalPrice: cart.totalPrice,
            },
        }
    } catch (error) {
        console.error('Update cart error:', error)
        ctx.status = 500
        ctx.body = {
            success: false,
            message: 'Failed to update cart',
            error: error.message,
        }
    }
}

// Remove item from cart
exports.removeFromCart = async (ctx) => {
    try {
        const userId = ctx.state.user._id
        const { productId } = ctx.params

        if (!productId) {
            ctx.status = 400
            ctx.body = {
                success: false,
                message: 'Product ID is required',
            }
            return
        }

        // Find cart
        const cart = await Cart.findOne({ userId })

        if (!cart) {
            ctx.status = 404
            ctx.body = {
                success: false,
                message: 'Cart not found',
            }
            return
        }

        // Remove item
        cart.items = cart.items.filter(
            (item) => item.productId.toString() !== productId
        )

        await cart.save()

        ctx.status = 200
        ctx.body = {
            success: true,
            message: 'Product removed from cart',
            data: {
                items: cart.items,
                totalItems: cart.totalItems,
                totalPrice: cart.totalPrice,
            },
        }
    } catch (error) {
        console.error('Remove from cart error:', error)
        ctx.status = 500
        ctx.body = {
            success: false,
            message: 'Failed to remove product from cart',
            error: error.message,
        }
    }
}

// Clear entire cart
exports.clearCart = async (ctx) => {
    try {
        const userId = ctx.state.user._id

        const cart = await Cart.findOne({ userId })

        if (!cart) {
            ctx.status = 200
            ctx.body = {
                success: true,
                message: 'Cart is already empty',
            }
            return
        }

        cart.items = []
        await cart.save()

        ctx.status = 200
        ctx.body = {
            success: true,
            message: 'Cart cleared successfully',
            data: {
                items: [],
                totalItems: 0,
                totalPrice: 0,
            },
        }
    } catch (error) {
        console.error('Clear cart error:', error)
        ctx.status = 500
        ctx.body = {
            success: false,
            message: 'Failed to clear cart',
            error: error.message,
        }
    }
}

// Merge guest cart with user cart
exports.mergeCart = async (ctx) => {
    try {
        const userId = ctx.state.user._id
        const { items } = ctx.request.body

        if (!Array.isArray(items)) {
            ctx.status = 400
            ctx.body = {
                success: false,
                message: 'Items must be an array',
            }
            return
        }

        // Find or create cart
        let cart = await Cart.findOne({ userId })

        if (!cart) {
            cart = new Cart({
                userId,
                items: [],
            })
        }

        // Process each item from guest cart
        for (const guestItem of items) {
            const productId = guestItem.productId
            const quantity = guestItem.quantity || 1

            // Validate product exists
            const product = await Product.findById(productId)
            if (!product || !product.isActive) continue

            // Check if item already exists in user cart
            const existingItemIndex = cart.items.findIndex(
                (item) => item.productId.toString() === productId
            )

            if (existingItemIndex > -1) {
                // Update quantity, capping at stock
                let newQuantity = cart.items[existingItemIndex].quantity + quantity
                if (newQuantity > product.stock) {
                    newQuantity = product.stock
                }
                cart.items[existingItemIndex].quantity = newQuantity
                cart.items[existingItemIndex].stock = product.stock
            } else {
                // Add new item, capping at stock
                const safeQuantity = Math.min(quantity, product.stock)

                if (safeQuantity > 0) {
                    const imageUrl =
                        product.images && product.images.length > 0
                            ? product.images[0].url
                            : ''

                    cart.items.push({
                        productId: product._id,
                        title: product.title,
                        price: product.finalPrice || product.price,
                        image: imageUrl,
                        quantity: safeQuantity,
                        stock: product.stock,
                    })
                }
            }
        }

        await cart.save()

        ctx.status = 200
        ctx.body = {
            success: true,
            message: 'Cart merged successfully',
            data: {
                items: cart.items,
                totalItems: cart.totalItems,
                totalPrice: cart.totalPrice,
            },
        }

    } catch (error) {
        console.error('Merge cart error:', error)
        ctx.status = 500
        ctx.body = {
            success: false,
            message: 'Failed to merge cart',
            error: error.message,
        }
    }
}
