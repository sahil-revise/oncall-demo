const axios = require('axios');

/**
 * BUG #1: Contract Drift
 *
 * Checkout sends: firstName + lastName (new schema)
 * Orders expects: fullName (old schema)
 *
 * Signals to look for:
 * - [CHECKOUT] logs show outgoing payload with firstName/lastName
 * - [ORDERS] logs show validation error expecting fullName
 * - [ORDERS] code shows Joi schema requires fullName
 */

async function testContractDrift() {
  console.log('\n=== Testing Bug #1: Contract Drift ===\n');

  const checkoutPayload = {
    userId: 'user-123',
    firstName: 'John',      // New schema
    lastName: 'Doe',        // New schema
    email: 'john.doe@example.com',
    items: [
      { productId: 'prod-1', quantity: 2, price: 29.99 }
    ],
    shippingAddress: {
      country: 'US',
      street: '123 Main St',
      city: 'New York',
      postalCode: '10001'
    },
    paymentMethod: 'credit_card'
  };

  try {
    console.log('Sending checkout request with firstName + lastName...\n');
    const response = await axios.post('http://localhost:3002/api/checkout', checkoutPayload);
    console.log('✓ Unexpected success:', response.data);
  } catch (error) {
    if (error.response) {
      console.log('✗ Checkout failed as expected');
      console.log('Status:', error.response.status);
      console.log('Error:', JSON.stringify(error.response.data, null, 2));
      console.log('\n📋 Debugging hints:');
      console.log('1. Check [CHECKOUT] logs for outgoing payload structure');
      console.log('2. Check [ORDERS] logs for validation error message');
      console.log('3. Look at orders-service/index.js:27 - orderSchema expects fullName');
      console.log('4. Fix: Update schema to accept firstName+lastName or add backward compatibility');
    } else {
      console.log('Connection error:', error.message);
      console.log('Make sure both services are running in separate terminals');
    }
  }
}

testContractDrift();
