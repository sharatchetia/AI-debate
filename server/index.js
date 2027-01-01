import express from 'express'
import { arena } from './app.js'
const app = express()
const { api } = arena()
app.disable('x-powered-by')
app.use('/api', api)
if (process.env.AUDIENCE_ONLY === 'true') {
  app.get('/', (_, res) => res.redirect('/audience'))
  app.get(/^\/assets\/App-.*\.js$/, (_, res) => res.sendStatus(404))
}
app.use(express.static('dist'))
app.get(['/screen', '/audience'], (_, res) => res.sendFile('index.html', { root: 'dist' }))
const port = Number(process.env.PORT || 8787)
app.listen(port, '127.0.0.1', () => console.log('AI Arena on http://127.0.0.1:' + port))
