const Router = require('koa-router')
const { submitContactForm, scheduleMeeting } = require('../controllers/contactController')

const router = new Router({
    prefix: '/api/contact'
})

router.post('/submit', submitContactForm)
router.post('/schedule-meeting', scheduleMeeting)

module.exports = router
