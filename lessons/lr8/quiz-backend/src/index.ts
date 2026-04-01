import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import authRoutes from './routes/auth.js'
import sessionsRoutes from './routes/sessions.js'
import adminRoutes from './routes/admin.js'

const app = new Hono()
const port = Number(process.env.PORT ?? 3000)

app.get('/health', (c) => {
  return c.json({ status: 'ok' })
})
app.route('/api/auth', authRoutes)
app.route('/api/sessions', sessionsRoutes)
app.route('/api/admin', adminRoutes)

serve({
  fetch: app.fetch,
  port
}, (info) => {
  console.log(`Server is running on http://localhost:${info.port}`)
})
