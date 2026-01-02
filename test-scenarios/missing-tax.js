const axios = require('axios');

/**
 * BUG #2: Missing EU Tax Config
 *
 * Orders service only has tax config for US, CA, GB
 * EU countries like DE, FR, IT, ES are missing
 *
 * Signals to look for:
 * - [ORDERS] logs show "tax calculation failed" for country DE
 * - [ORDERS] logs show available countries list
 * - [ORDERS] config/tax-config.json is missing EU entries
 */

async function testMissingTax() {
  console.log('\n=== Testing Bug #2: Missing EU Tax Config ===\n');

  // To bypass bug #1, we send directly to Orders with correct schema
  const orderPayload = {
    userId: 'user-456',
    fullName: 'Hans Mueller',  // Using old schema to bypass bug #1
    email: 'hans@example.de',
    items: [
      { productId: 'prod-2', quantity: 1, price: 99.99 }
    ],
    shippingAddress: {
      country: 'DE',  // Germany - not in tax config!
      street: 'Hauptstraße 1',
      city: 'Berlin',
      postalCode: '10115'
    }
  };

  try {
    console.log('Creating order for Germany (DE)...\n');
    const response = await axios.post('http://localhost:3001/api/orders', orderPayload);
    console.log('✓ Unexpected success:', response.data);
  } catch (error) {
    if (error.response) {
      console.log('✗ Order creation failed as expected');
      console.log('Status:', error.response.status);
      console.log('Error:', JSON.stringify(error.response.data, null, 2));
      console.log('\n📋 Debugging hints:');
      console.log('1. Check [ORDERS] logs for "tax calculation failed" message');
      console.log('2. Check [ORDERS] logs for list of available countries');
      console.log('3. Look at orders-service/config/tax-config.json - missing DE');
      console.log('4. Look at orders-service/index.js:47 - calculateTax function');
      console.log('5. Fix: Add EU countries to tax config or fail earlier with clearer error');
    } else {
      console.log('Connection error:', error.message);
      console.log('Make sure Orders service is running in orders-service directory');
    }
  }

  // Test with a working country for comparison
  console.log('\n--- Testing with US (should work) ---\n');
  try {
    const usPayload = { ...orderPayload, shippingAddress: { ...orderPayload.shippingAddress, country: 'US' } };
    const response = await axios.post('http://localhost:3001/api/orders', usPayload);
    console.log('✓ US order created successfully:', response.data);
  } catch (error) {
    console.log('✗ Even US failed:', error.response?.data || error.message);
  }
}

testMissingTax();
