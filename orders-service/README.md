# Orders Service

Independent microservice for order management and processing.

## Overview

This service handles:
- Order creation and validation
- Tax calculation based on shipping country
- Order timeout management
- Payment status updates

## Installation

```bash
npm install
```

## Running the Service

```bash
npm start
```

The service will start on port `3001` by default.

## Environment Variables

- `PORT` - Service port (default: 3001)

## API Endpoints

### Create Order
```
POST /api/orders
```

Request body:
```json
{
  "userId": "string",
  "fullName": "string",
  "email": "string",
  "items": [
    {
      "productId": "string",
      "quantity": number,
      "price": number
    }
  ],
  "shippingAddress": {
    "country": "string",
    "street": "string",
    "city": "string",
    "postalCode": "string"
  }
}
```

### Update Payment Status
```
POST /api/orders/:orderId/payment
```

Request body:
```json
{
  "paymentId": "string",
  "status": "success" | "failed"
}
```

### Get Order
```
GET /api/orders/:orderId
```

### Health Check
```
GET /health
```

## Configuration

Tax rates are configured in `config/tax-config.json`.
