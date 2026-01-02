const axios = require('axios');

/**
 * BUG #3: Payment Timeout Race Condition
 *
 * Orders service has 3-second hardcoded timeout
 * Checkout payment processing takes 4 seconds
 * Order gets cancelled while payment is processing
 * Payment succeeds but order is already cancelled
 *
 * Signals to look for:
 * - [ORDERS] logs show timeout cancellation after 3 seconds
 * - [CHECKOUT] logs show payment success after 4 seconds
 * - [CHECKOUT] logs show error updating order (already cancelled)
 * - [ORDERS] code shows hardcoded ORDER_TIMEOUT_MS = 3000
 */

async function testPaymentTimeout() {
  console.log('\n=== Testing Bug #3: Payment Timeout Race Condition ===\n');

  const checkoutPayload = {
    userId: 'user-789',
    fullName: 'Jane Smith',  // Using old schema to bypass bug #1
    email: 'jane@example.com',
    items: [
      { productId: 'prod-3', quantity: 1, price: 149.99 }
    ],
    shippingAddress: {
      country: 'US',  // Using US to bypass bug #2
      street: '456 Oak Ave',
      city: 'San Francisco',
      postalCode: '94102'
    },
    paymentMethod: 'credit_card'
  };

  try {
    console.log('Starting checkout...');
    console.log('Order timeout: 3 seconds');
    console.log('Payment delay: 4 seconds');
    console.log('\nWatch the logs carefully:\n');

    // Create order directly first to get orderId
    const orderResponse = await axios.post('http://localhost:3001/api/orders', checkoutPayload);
    const { orderId } = orderResponse.data;
    console.log(`✓ Order created: ${orderId}`);
    console.log('Waiting for timeout and payment to race...\n');

    // Wait to let timeout trigger
    await new Promise(resolve => setTimeout(resolve, 5000));

    // Check order status
    const statusResponse = await axios.get(`http://localhost:3001/api/orders/${orderId}`);
    const order = statusResponse.data;

    console.log('Final order status:', {
      orderId: order.orderId,
      status: order.status,
      cancellationReason: order.cancellationReason,
      cancelledAt: order.cancelledAt
    });

    if (order.status === 'cancelled') {
      console.log('\n✗ Bug confirmed: Order was cancelled by timeout');
      console.log('\n📋 Debugging hints:');
      console.log('1. Check [ORDERS] logs for timeout cancellation message');
      console.log('2. Check orders-service/index.js:68 - ORDER_TIMEOUT_MS = 3000');
      console.log('3. Check orders-service/index.js:71 - setupOrderTimeout function');
      console.log('4. Check [CHECKOUT] logs - payment would have succeeded');
      console.log('5. Fix options:');
      console.log('   - Increase timeout to reasonable value');
      console.log('   - Check payment status before cancelling');
      console.log('   - Make cancellation reversible if payment succeeds');
    }

  } catch (error) {
    console.log('Error:', error.response?.data || error.message);
  }
}

// Alternative: Test via Checkout service (will show the full flow)
async function testViaCheckout() {
  console.log('\n=== Alternative: Testing via Checkout Service ===\n');

  const checkoutPayload = {
    userId: 'user-999',
    firstName: 'Bob',
    lastName: 'Johnson',
    email: 'bob@example.com',
    items: [
      { productId: 'prod-4', quantity: 1, price: 199.99 }
    ],
    shippingAddress: {
      country: 'US',
      street: '789 Pine St',
      city: 'Seattle',
      postalCode: '98101'
    },
    paymentMethod: 'credit_card'
  };

  // First fix the contract drift by sending to Orders directly
  const orderPayload = {
    ...checkoutPayload,
    fullName: `${checkoutPayload.firstName} ${checkoutPayload.lastName}`
  };
  delete orderPayload.firstName;
  delete orderPayload.lastName;
  delete orderPayload.paymentMethod;

  try {
    console.log('Creating order...');
    const orderResponse = await axios.post('http://localhost:3001/api/orders', orderPayload);
    const { orderId } = orderResponse.data;
    console.log(`✓ Order created: ${orderId}\n`);

    // Simulate slow payment
    console.log('Simulating payment processing (4 seconds)...');
    await new Promise(resolve => setTimeout(resolve, 4000));

    // Try to update payment (should fail if order was cancelled)
    try {
      await axios.post(`http://localhost:3001/api/orders/${orderId}/payment`, {
        paymentId: 'PAY-TEST-123',
        status: 'success'
      });
      console.log('✓ Payment updated successfully');
    } catch (paymentError) {
      console.log('\n✗ Payment update failed:', paymentError.response?.data);
      console.log('This confirms the race condition - order cancelled during payment');
    }

  } catch (error) {
    console.log('Error:', error.response?.data || error.message);
  }
}

// Run both tests
async function runAll() {
  await testPaymentTimeout();
  console.log('\n' + '='.repeat(60) + '\n');
  await testViaCheckout();
}

runAll();
