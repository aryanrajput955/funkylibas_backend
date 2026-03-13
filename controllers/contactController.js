const { Resend } = require('resend')

const submitContactForm = async (ctx) => {
    try {
        const { name, email, message } = ctx.request.body

        if (!name || !email || !message) {
            ctx.status = 400
            ctx.body = { success: false, message: 'Please provide all required fields' }
            return
        }

        const resend = new Resend(process.env.RESEND_API_KEY)

        const { data, error } = await resend.emails.send({
            from: 'Acme <onboarding@resend.dev>', // Update this with your verified domain in production
            to: [process.env.CONTACT_EMAIL_TO || 'delivered@resend.dev'], // Default for testing
            subject: `New Contact Form Submission from ${name}`,
            html: `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body { margin: 0; padding: 0; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; background-color: #f8faf9; color: #1e4035; }
                    .container { max-width: 600px; margin: 40px auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.05); border: 1px solid rgba(45, 95, 79, 0.1); }
                    .header { background: linear-gradient(135deg, #1e4035 0%, #2d5f4f 100%); padding: 40px 20px; text-align: center; }
                    .header h1 { margin: 0; color: #ffffff; font-family: 'Playfair Display', serif; font-size: 28px; letter-spacing: 1px; }
                    .content { padding: 40px; }
                    .label { font-size: 12px; text-transform: uppercase; letter-spacing: 1.5px; color: #8a9a95; margin-bottom: 8px; font-weight: 600; }
                    .value { font-size: 16px; margin-bottom: 24px; line-height: 1.6; color: #1e4035; }
                    .message-box { background-color: #f8faf9; padding: 24px; border-radius: 12px; border-left: 4px solid #2d5f4f; margin-top: 8px; }
                    .footer { background-color: #f1f4f3; padding: 24px; text-align: center; font-size: 12px; color: #6b7c76; }
                    .logo-icon { font-size: 32px; margin-bottom: 10px; display: block; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <img src="https://res.cloudinary.com/din6jl7de/image/upload/v1771500177/logo_1_yzrefi.png" alt="Ancient Health" width="120" style="display: block; margin: 0 auto 10px auto; max-width: 100%; height: auto;">
                        <h1>Ancient Health</h1>
                    </div>
                    <div class="content">
                        <h2 style="font-family: 'Playfair Display', serif; margin-top: 0; margin-bottom: 30px; color: #2d5f4f;">New Inquiry Received</h2>
                        
                        <div class="label">From</div>
                        <div class="value"><strong>${name}</strong></div>
                        
                        <div class="label">Email Address</div>
                        <div class="value"><a href="mailto:${email}" style="color: #2d5f4f; text-decoration: none;">${email}</a></div>
                        
                        <div class="label">Message</div>
                        <div class="message-box">
                            ${message.replace(/\n/g, '<br>')}
                        </div>
                    </div>
                    <div class="footer">
                        <p>&copy; ${new Date().getFullYear()} Ancient Health. All rights reserved.</p>
                        <p>This email was sent from the contact form on your website.</p>
                    </div>
                </div>
            </body>
            </html>
            `
        })

        if (error) {
            console.error('Resend Error:', error)
            ctx.status = 500
            ctx.body = { success: false, message: 'Failed to send email', error: error.message }
            return
        }

        ctx.status = 200
        ctx.body = { success: true, message: 'Message sent successfully', data }

    } catch (err) {
        console.error('Contact Form Error:', err)
        ctx.status = 500
        ctx.body = { success: false, message: 'Internal server error' }
    }
}

const scheduleMeeting = async (ctx) => {
    try {
        const { name, email, phone, date, time, topic } = ctx.request.body

        if (!name || !email || !date || !time) {
            ctx.status = 400
            ctx.body = { success: false, message: 'Please provide name, email, date and time' }
            return
        }

        const resend = new Resend(process.env.RESEND_API_KEY)

        const { data, error } = await resend.emails.send({
            from: 'Acme <onboarding@resend.dev>',
            to: [process.env.CONTACT_EMAIL_TO || 'delivered@resend.dev'],
            subject: `📅 New Consultation Request from ${name}`,
            html: `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body { margin: 0; padding: 0; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; background-color: #f8faf9; color: #1e4035; }
                    .container { max-width: 600px; margin: 40px auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.05); border: 1px solid rgba(45, 95, 79, 0.1); }
                    .header { background: linear-gradient(135deg, #1e4035 0%, #2d5f4f 100%); padding: 40px 20px; text-align: center; }
                    .header h1 { margin: 0; color: #ffffff; font-family: 'Playfair Display', serif; font-size: 28px; letter-spacing: 1px; }
                    .content { padding: 40px; }
                    .label { font-size: 12px; text-transform: uppercase; letter-spacing: 1.5px; color: #8a9a95; margin-bottom: 8px; font-weight: 600; }
                    .value { font-size: 16px; margin-bottom: 24px; line-height: 1.6; color: #1e4035; }
                    .highlight-box { background: linear-gradient(135deg, #1e4035 0%, #2d5f4f 100%); padding: 24px; border-radius: 12px; margin: 24px 0; text-align: center; }
                    .highlight-box .date { font-size: 22px; font-weight: 700; color: #d4a574; margin-bottom: 6px; }
                    .highlight-box .time { font-size: 16px; color: #ffffff; }
                    .topic-box { background-color: #f8faf9; padding: 20px; border-radius: 12px; border-left: 4px solid #d4a574; margin-top: 8px; color: #2d5f4f; line-height: 1.7; }
                    .footer { background-color: #f1f4f3; padding: 24px; text-align: center; font-size: 12px; color: #6b7c76; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <img src="https://res.cloudinary.com/din6jl7de/image/upload/v1771500177/logo_1_yzrefi.png" alt="Ancient Health" width="120" style="display: block; margin: 0 auto 10px auto; max-width: 100%; height: auto;">
                        <h1>Ancient Health</h1>
                    </div>
                    <div class="content">
                        <h2 style="font-family: 'Playfair Display', serif; margin-top: 0; margin-bottom: 30px; color: #2d5f4f;">New Consultation Request</h2>

                        <div class="label">From</div>
                        <div class="value"><strong>${name}</strong></div>

                        <div class="label">Email</div>
                        <div class="value"><a href="mailto:${email}" style="color: #2d5f4f; text-decoration: none;">${email}</a></div>

                        ${phone ? `<div class="label">Phone</div><div class="value">${phone}</div>` : ''}

                        <div class="highlight-box">
                            <div class="date">📅 ${new Date(date).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
                            <div class="time">⏰ ${time}</div>
                        </div>

                        ${topic ? `
                        <div class="label">Topic / Notes</div>
                        <div class="topic-box">${topic.replace(/\n/g, '<br>')}</div>
                        ` : ''}
                    </div>
                    <div class="footer">
                        <p>&copy; ${new Date().getFullYear()} Ancient Health. All rights reserved.</p>
                        <p>This meeting request was submitted via the consultation scheduler on your website.</p>
                    </div>
                </div>
            </body>
            </html>
            `
        })

        if (error) {
            console.error('Resend Error (Meeting):', error)
            ctx.status = 500
            ctx.body = { success: false, message: 'Failed to send meeting request', error: error.message }
            return
        }

        ctx.status = 200
        ctx.body = { success: true, message: 'Meeting request sent successfully', data }

    } catch (err) {
        console.error('Schedule Meeting Error:', err)
        ctx.status = 500
        ctx.body = { success: false, message: 'Internal server error' }
    }
}

module.exports = {
    submitContactForm,
    scheduleMeeting,
}
