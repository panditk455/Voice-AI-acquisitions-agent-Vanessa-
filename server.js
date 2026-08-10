require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const voiceRoutes = require('./routes/voice');
const dashboardRoutes = require('./routes/dashboard');
const logger = require('./utils/logger');

const app = express();
const PORT = process.env.PORT || 3000;

// Required so req.protocol reflects the original https scheme when running behind
// ngrok or a reverse proxy - Twilio signature validation depends on it.
app.set('trust proxy', true);

// Middleware
app.use(cors());
app.use(bodyParser.urlencoded({ extended: false }));
app.use(bodyParser.json());
app.use(express.static('public'));

// Routes
app.use('/voice', voiceRoutes);
app.use('/dashboard', dashboardRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Start server
app.listen(PORT, () => {
  logger.info(`Vanessa AI Agent server running on port ${PORT}`);
  logger.info(`Dashboard available at http://localhost:${PORT}/dashboard.html`);
});

module.exports = app;