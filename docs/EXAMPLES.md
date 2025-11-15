# SiteFlow Examples

This document contains practical examples of flows you can create with SiteFlow.

## Example 1: Lead Capture & Notification

Captures form submissions, creates CMS entries, and notifies the sales team.

```json
{
  "flow_id": null,
  "name": "Lead Capture Flow",
  "description": "Capture leads from website form and notify sales team",
  "trigger": {
    "type": "webhook",
    "config": {
      "path": "/hooks/lead-form",
      "method": "POST",
      "auth": "signing_secret"
    }
  },
  "nodes": [
    {
      "id": "validate",
      "type": "transform",
      "name": "Validate & Transform",
      "connector": null,
      "operation": null,
      "params": {
        "output": {
          "name": "{{trigger.body.name}}",
          "email": "{{trigger.body.email}}",
          "phone": "{{trigger.body.phone}}",
          "source": "website",
          "timestamp": "{{trigger.triggered_at}}"
        }
      }
    },
    {
      "id": "create_lead",
      "type": "action",
      "name": "Create CMS Lead",
      "connector": "webflow_cms",
      "operation": "createItem",
      "params": {
        "collection": "leads",
        "fields": {
          "name": "{{validate.name}}",
          "email": "{{validate.email}}",
          "phone": "{{validate.phone}}",
          "source": "{{validate.source}}",
          "created-at": "{{validate.timestamp}}"
        }
      },
      "retry": {
        "max_attempts": 3,
        "strategy": "exponential"
      },
      "timeout_seconds": 30
    },
    {
      "id": "notify_slack",
      "type": "action",
      "name": "Notify Sales Team",
      "connector": "slack",
      "operation": "postMessage",
      "params": {
        "channel": "#sales",
        "text": "🎯 New lead captured!\n\nName: {{validate.name}}\nEmail: {{validate.email}}\nPhone: {{validate.phone}}\n\nView in CMS: {{create_lead.url}}"
      }
    }
  ],
  "connections": [
    { "from": "trigger", "to": "validate" },
    { "from": "validate", "to": "create_lead" },
    { "from": "create_lead", "to": "notify_slack" }
  ],
  "metadata": {
    "owner": "admin@company.com",
    "created_at": "2025-11-15T10:00:00Z",
    "version": 1,
    "tags": ["leads", "sales", "automation"]
  }
}
```

## Example 2: Scheduled Content Publishing

Publishes content on a schedule every day at 9 AM.

```json
{
  "flow_id": null,
  "name": "Daily Content Publisher",
  "description": "Publish website content every day at 9 AM EST",
  "trigger": {
    "type": "cron",
    "config": {
      "cron_expression": "0 9 * * *",
      "timezone": "America/New_York"
    }
  },
  "nodes": [
    {
      "id": "publish_site",
      "type": "action",
      "name": "Publish Webflow Site",
      "connector": "webflow",
      "operation": "publishSite",
      "params": {
        "site_id": "your-site-id"
      },
      "retry": {
        "max_attempts": 2,
        "strategy": "fixed"
      }
    },
    {
      "id": "notify_team",
      "type": "action",
      "name": "Notify Team",
      "connector": "slack",
      "operation": "postMessage",
      "params": {
        "channel": "#marketing",
        "text": "✅ Daily publish completed at {{trigger.triggered_at}}"
      }
    }
  ],
  "connections": [
    { "from": "trigger", "to": "publish_site" },
    { "from": "publish_site", "to": "notify_team" }
  ],
  "metadata": {
    "owner": "admin@company.com",
    "created_at": "2025-11-15T10:00:00Z",
    "version": 1,
    "tags": ["publishing", "scheduled", "content"]
  }
}
```

## Example 3: Multi-Step Data Processing

Complex flow with transformation and conditional logic.

```json
{
  "flow_id": null,
  "name": "Order Processing Flow",
  "description": "Process incoming orders with validation and notifications",
  "trigger": {
    "type": "webhook",
    "config": {
      "path": "/hooks/orders",
      "method": "POST",
      "auth": "signing_secret"
    }
  },
  "nodes": [
    {
      "id": "validate_order",
      "type": "transform",
      "name": "Validate Order Data",
      "connector": null,
      "operation": null,
      "params": {
        "output": {
          "order_id": "{{trigger.body.id}}",
          "customer_name": "{{trigger.body.customer.name}}",
          "customer_email": "{{trigger.body.customer.email}}",
          "total": "{{trigger.body.total}}",
          "items_count": "{{trigger.body.items.length}}",
          "timestamp": "{{trigger.triggered_at}}"
        }
      }
    },
    {
      "id": "create_cms_order",
      "type": "action",
      "name": "Create Order in CMS",
      "connector": "webflow_cms",
      "operation": "createItem",
      "params": {
        "collection": "orders",
        "fields": {
          "order-id": "{{validate_order.order_id}}",
          "customer-name": "{{validate_order.customer_name}}",
          "customer-email": "{{validate_order.customer_email}}",
          "total": "{{validate_order.total}}",
          "items-count": "{{validate_order.items_count}}",
          "status": "pending"
        }
      },
      "retry": {
        "max_attempts": 3,
        "strategy": "exponential",
        "delay_seconds": 2
      }
    },
    {
      "id": "wait",
      "type": "delay",
      "name": "Wait 2 seconds",
      "connector": null,
      "operation": null,
      "params": {
        "delay_ms": 2000
      }
    },
    {
      "id": "notify_customer",
      "type": "action",
      "name": "Send Confirmation",
      "connector": "slack",
      "operation": "postMessage",
      "params": {
        "channel": "#orders",
        "text": "📦 New order #{{validate_order.order_id}}\n\nCustomer: {{validate_order.customer_name}}\nTotal: ${{validate_order.total}}\nItems: {{validate_order.items_count}}\n\nStatus: Processing"
      }
    }
  ],
  "connections": [
    { "from": "trigger", "to": "validate_order" },
    { "from": "validate_order", "to": "create_cms_order" },
    { "from": "create_cms_order", "to": "wait" },
    { "from": "wait", "to": "notify_customer" }
  ],
  "metadata": {
    "owner": "admin@company.com",
    "created_at": "2025-11-15T10:00:00Z",
    "version": 1,
    "tags": ["orders", "ecommerce", "automation"]
  }
}
```

## Testing Examples

### 1. Save a Flow

```bash
curl -X POST http://localhost:3000/api/flows \
  -H "Content-Type: application/json" \
  -d '{
    "flow_id": null,
    "name": "Test Flow",
    "description": "Simple test flow",
    "trigger": {
      "type": "manual",
      "config": {}
    },
    "nodes": [
      {
        "id": "n1",
        "type": "action",
        "name": "Post to Slack",
        "connector": "slack",
        "operation": "postMessage",
        "params": {
          "channel": "#test",
          "text": "Hello from SiteFlow!"
        }
      }
    ],
    "connections": [
      { "from": "trigger", "to": "n1" }
    ],
    "metadata": {
      "owner": "test@example.com",
      "created_at": "2025-11-15T10:00:00Z",
      "version": 1
    }
  }'
```

### 2. Store Credentials

```bash
# Slack
curl -X POST http://localhost:3000/api/connectors/slack/credentials \
  -H "Content-Type: application/json" \
  -d '{
    "botToken": "xoxb-your-slack-bot-token"
  }'

# Webflow
curl -X POST http://localhost:3000/api/connectors/webflow_cms/credentials \
  -H "Content-Type: application/json" \
  -d '{
    "apiKey": "your-webflow-api-key"
  }'
```

### 3. Execute a Flow

```bash
curl -X POST http://localhost:3000/api/flows/flow_abc123/execute \
  -H "Content-Type: application/json" \
  -d '{
    "test_data": "hello"
  }'
```

### 4. Trigger a Webhook

```bash
# First, get the webhook signing secret from the flow
# Then generate signature:

# In Node.js:
const crypto = require('crypto');
const body = JSON.stringify({ name: "John Doe", email: "john@example.com" });
const secret = "your-webhook-signing-secret";
const signature = crypto.createHmac('sha256', secret).update(body).digest('hex');

# Make the request:
curl -X POST http://localhost:3000/hooks/lead-form \
  -H "Content-Type: application/json" \
  -H "X-Webhook-Signature: $signature" \
  -d '{
    "name": "John Doe",
    "email": "john@example.com",
    "phone": "+1234567890"
  }'
```

### 5. Check Execution Status

```bash
curl http://localhost:3000/api/executions/exec_abc123
```

### 6. View Execution Logs

```bash
curl http://localhost:3000/api/executions/exec_abc123/logs
```

## Advanced Patterns

### Pattern 1: Error Handling with Retry

```json
{
  "id": "critical_action",
  "type": "action",
  "name": "Critical API Call",
  "connector": "webflow_cms",
  "operation": "createItem",
  "params": { "...": "..." },
  "retry": {
    "max_attempts": 5,
    "strategy": "exponential",
    "delay_seconds": 1
  },
  "timeout_seconds": 60
}
```

### Pattern 2: Data Transformation Pipeline

```json
{
  "nodes": [
    {
      "id": "extract",
      "type": "transform",
      "name": "Extract Data",
      "params": {
        "output": {
          "user_id": "{{trigger.body.user.id}}",
          "email": "{{trigger.body.user.email}}"
        }
      }
    },
    {
      "id": "enrich",
      "type": "transform",
      "name": "Enrich Data",
      "params": {
        "output": {
          "user_id": "{{extract.user_id}}",
          "email": "{{extract.email}}",
          "full_name": "{{extract.first_name}} {{extract.last_name}}",
          "signup_date": "{{trigger.triggered_at}}"
        }
      }
    },
    {
      "id": "store",
      "type": "action",
      "name": "Store in CMS",
      "connector": "webflow_cms",
      "operation": "createItem",
      "params": {
        "collection": "users",
        "fields": "{{enrich}}"
      }
    }
  ]
}
```

### Pattern 3: Multi-Channel Notification

```json
{
  "nodes": [
    {
      "id": "slack",
      "type": "action",
      "name": "Notify Slack",
      "connector": "slack",
      "operation": "postMessage",
      "params": {
        "channel": "#alerts",
        "text": "Alert: {{trigger.body.message}}"
      }
    }
  ],
  "connections": [
    { "from": "trigger", "to": "slack" }
  ]
}
```

## Common Use Cases

### Use Case 1: Newsletter Signup
- Webhook receives signup form data
- Creates CMS entry for subscriber
- Sends welcome message via email service
- Adds to marketing list

### Use Case 2: Content Approval Workflow
- Cron checks for content in "ready" status
- Validates content requirements
- Publishes to CMS
- Notifies content team
- Updates status to "published"

### Use Case 3: Customer Support Ticket
- Webhook receives support request
- Creates ticket in CMS
- Assigns to support team
- Sends confirmation to customer
- Notifies team via Slack

### Use Case 4: E-commerce Order Processing
- Webhook receives order data
- Validates order details
- Creates order record
- Updates inventory
- Sends confirmation email
- Notifies fulfillment team

## Tips & Best Practices

1. **Use descriptive node names**: Makes debugging easier
2. **Add retry logic for critical operations**: Prevents data loss
3. **Transform data early**: Validate and clean data at the start of flows
4. **Use delays between related operations**: Allows services time to process
5. **Store sensitive data in vault**: Never hardcode API keys
6. **Test flows with validation endpoint first**: Catch errors before deployment
7. **Use meaningful flow descriptions**: Helps team understand purpose
8. **Tag flows appropriately**: Makes filtering and organization easier
9. **Monitor execution logs**: Identify and fix issues quickly
10. **Version your flows**: Keep track of changes over time
