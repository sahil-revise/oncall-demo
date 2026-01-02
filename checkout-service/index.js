const express = require('express');
const winston = require('winston');
const axios = require('axios');

const app = express();
app.use(express.json());

// Logger setup
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.printf(({ timestamp, level, message, ...meta }) => {
          return `[CHECKOUT] ${timestamp} ${level}: ${message} ${Object.keys(meta).length ? JSON.stringify(meta) : ''}`;
        })
      )
    })
  ]
});

const ORDERS_SERVICE_URL = process.env.ORDERS_SERVICE_URL || 'http://localhost:3001';
const PAYMENT_DELAY_MS = parseInt(process.env.PAYMENT_DELAY_MS || '4000');

async function processPayment(amount, paymentMethod) {
  const paymentId = `PAY-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  logger.info('Processing payment', { paymentId, amount, paymentMethod, delayMs: PAYMENT_DELAY_MS });

  await new Promise(resolve => setTimeout(resolve, PAYMENT_DELAY_MS));

  logger.info('Payment processed successfully', { paymentId, amount });

  return {
    paymentId,
    status: 'success',
    amount,
    processedAt: new Date().toISOString()
  };
}

// Checkout endpoint
app.post('/api/checkout', async (req, res) => {
  const { userId, firstName, lastName, email, items, shippingAddress, paymentMethod } = req.body;

  logger.info('Checkout request received', {
    userId,
    firstName,
    lastName,
    email,
    itemCount: items?.length,
    country: shippingAddress?.country
  });

  try {
    const orderPayload = {
      userId,
      firstName,
      lastName,
      email,
      items,
      shippingAddress
    };

    logger.info('Sending order to Orders service', {
      url: `${ORDERS_SERVICE_URL}/api/orders`,
      payload: orderPayload
    });

    const orderResponse = await axios.post(`${ORDERS_SERVICE_URL}/api/orders`, orderPayload);
    const { orderId, total } = orderResponse.data;

    logger.info('Order created', { orderId, total });

    const payment = await processPayment(total, paymentMethod);

    logger.info('Payment succeeded, notifying Orders service', {
      orderId,
      paymentId: payment.paymentId,
      status: payment.status
    });

    try {
      await axios.post(`${ORDERS_SERVICE_URL}/api/orders/${orderId}/payment`, {
        paymentId: payment.paymentId,
        status: payment.status
      });

      logger.info('Checkout completed successfully', { orderId, paymentId: payment.paymentId });

      res.json({
        success: true,
        orderId,
        paymentId: payment.paymentId,
        total
      });

    } catch (paymentUpdateError) {
      logger.error('Failed to update order with payment status', {
        orderId,
        paymentId: payment.paymentId,
        error: paymentUpdateError.response?.data || paymentUpdateError.message
      });

      res.status(500).json({
        error: 'Payment succeeded but order update failed',
        orderId,
        paymentId: payment.paymentId,
        details: paymentUpdateError.response?.data
      });
    }

  } catch (error) {
    if (error.response) {
      logger.error('Checkout failed - Orders service error', {
        status: error.response.status,
        error: error.response.data,
        url: error.config?.url
      });

      res.status(error.response.status).json({
        error: 'Checkout failed',
        details: error.response.data
      });
    } else {
      logger.error('Checkout failed - unexpected error', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ service: 'checkout', status: 'healthy' });
});

const PORT = process.env.PORT || 3002;
app.listen(PORT, () => {
  logger.info(`Checkout service running on port ${PORT}`);
  logger.info('Configuration:', {
    ordersServiceUrl: ORDERS_SERVICE_URL,
    paymentDelayMs: PAYMENT_DELAY_MS
  });
});
