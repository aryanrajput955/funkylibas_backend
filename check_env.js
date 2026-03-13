
require('dotenv').config()
console.log('Checking Environment Variables...')
console.log('RAZORPAY_KEY_ID:', process.env.RAZORPAY_KEY_ID ? 'Loaded (Length: ' + process.env.RAZORPAY_KEY_ID.length + ')' : 'MISSING')
console.log('RAZORPAY_KEY_SECRET:', process.env.RAZORPAY_KEY_SECRET ? 'Loaded' : 'MISSING')
console.log('MONGO_URI:', process.env.MONGO_URI ? 'Loaded' : 'MISSING')
