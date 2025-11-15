# SiteFlow - Workflow Builder Agent

**SiteFlow** is an intelligent workflow & website-builder orchestration agent, similar to n8n, that enables you to design, validate, and execute complex automation workflows through a programmatic interface.

## 🌟 Features

- **Visual Workflow Design**: Create n8n-style workflows with nodes, connections, and triggers
- **Connector Ecosystem**: Pre-built connectors for Webflow, Slack, and more
- **Secure Secrets Management**: Encrypted vault for API keys and credentials
- **Multiple Trigger Types**: HTTP webhooks, cron schedules, and manual triggers
- **Flow Execution Engine**: Runtime with retry logic, error handling, and state management
- **Template Engine**: Safe mustache-like variable interpolation without code injection
- **REST API**: Complete API for programmatic access
- **Flow Validation**: Comprehensive validation for correctness and security

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    SiteFlow Agent                        │
│  (Main Orchestrator - Natural Language → Flow JSON)     │
└─────────────────────────────────────────────────────────┘
                           │
        ┌──────────────────┼──────────────────┐
        ▼                  ▼                  ▼
┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│   Storage    │  │   Runtime    │  │  Triggers    │
│              │  │              │  │              │
│ • Flows      │  │ • Executor   │  │ • Webhooks   │
│ • Secrets    │  │ • Templates  │  │ • Scheduler  │
└──────────────┘  └──────────────┘  └──────────────┘
                           │
                  ┌────────┴────────┐
                  ▼                 ▼
          ┌──────────────┐  ┌──────────────┐
          │  Connectors  │  │  Validation  │
          │              │  │              │
          │ • Webflow    │  │ • Schema     │
          │ • Slack      │  │ • Security   │
          │ • Custom...  │  │ • Templates  │
          └──────────────┘  └──────────────┘
```

## 🚀 Quick Start

### Installation

```bash
# Clone the repository
git clone <repo-url>
cd Flow-Studio

# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Edit .env and add your configuration
# IMPORTANT: Set VAULT_ENCRYPTION_KEY for production!

# Build the project
npm run build

# Start the server
npm start

# Or run in development mode with hot reload
npm run dev
```

### Your First Flow

Here's an example flow that captures leads from a form, creates a CMS entry, and sends a Slack notification:

```json
{
  "flow_id": null,
  "name": "Lead Capture Flow",
  "description": "Capture leads from website form",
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
      "id": "n1",
      "type": "action",
      "name": "Create CMS Lead",
      "connector": "webflow_cms",
      "operation": "createItem",
      "params": {
        "collection": "leads",
        "fields": {
          "name": "{{trigger.body.name}}",
          "email": "{{trigger.body.email}}"
        }
      },
      "retry": {
        "max_attempts": 3,
        "strategy": "exponential"
      }
    },
    {
      "id": "n2",
      "type": "action",
      "name": "Notify Sales Team",
      "connector": "slack",
      "operation": "postMessage",
      "params": {
        "channel": "#sales",
        "text": "New lead: {{n1.fields.name}} - {{n1.fields.email}}"
      }
    }
  ],
  "connections": [
    { "from": "trigger", "to": "n1" },
    { "from": "n1", "to": "n2" }
  ],
  "metadata": {
    "owner": "user@example.com",
    "created_at": "2025-11-15T00:00:00Z",
    "version": 1
  }
}
```

Save this flow via the API:

```bash
curl -X POST http://localhost:3000/api/flows \
  -H "Content-Type: application/json" \
  -d @your-flow.json
```

## 📚 API Documentation

### Core Endpoints

#### Health Check
```
GET /health
```
Returns system status and statistics.

#### List Connectors
```
GET /api/connectors
```
Get all available connectors and their capabilities.

#### Store Credentials
```
POST /api/connectors/:name/credentials
```
Securely store API keys and credentials for a connector.

Example:
```bash
curl -X POST http://localhost:3000/api/connectors/slack/credentials \
  -H "Content-Type: application/json" \
  -d '{"botToken": "xoxb-your-token-here"}'
```

#### Create/Update Flow
```
POST /api/flows
```
Create a new flow or update an existing one.

#### Validate Flow
```
POST /api/flows/validate
```
Validate a flow without saving it.

#### Execute Flow
```
POST /api/flows/:id/execute
```
Execute a flow with optional trigger data.

#### Get Execution Status
```
GET /api/executions/:id
```
Get the status and results of a flow execution.

#### Get Execution Logs
```
GET /api/executions/:id/logs
```
Get detailed logs for a flow execution.

## 🔌 Connectors

### Available Connectors

#### Webflow CMS
- **createItem**: Create a new CMS item
- **updateItem**: Update an existing CMS item
- **publishSite**: Publish a Webflow site

Setup:
```bash
curl -X POST http://localhost:3000/api/connectors/webflow_cms/credentials \
  -H "Content-Type: application/json" \
  -d '{"apiKey": "your-webflow-api-key"}'
```

#### Slack
- **postMessage**: Send a message to a channel
- **updateMessage**: Update an existing message
- **uploadFile**: Upload a file

Setup:
```bash
curl -X POST http://localhost:3000/api/connectors/slack/credentials \
  -H "Content-Type: application/json" \
  -d '{"botToken": "xoxb-your-slack-bot-token"}'
```

### Adding Custom Connectors

1. Create a new connector class extending `BaseConnector`:

```typescript
import { BaseConnector, ConnectorCapability } from './base.connector.js';

export class MyConnector extends BaseConnector {
  name = 'my_connector';

  getCapabilities(): ConnectorCapability {
    return {
      connector_name: 'my_connector',
      display_name: 'My Service',
      description: 'Integration with My Service',
      category: 'other',
      auth_type: 'api_key',
      operations: [
        {
          name: 'myOperation',
          description: 'Do something',
          required_params: [
            { name: 'param1', type: 'string', description: 'First param', required: true }
          ],
          response_schema: {
            result: 'string'
          }
        }
      ]
    };
  }

  async checkAuthStatus() { /* ... */ }
  async request(req) { /* ... */ }
}
```

2. Register in `src/connectors/registry.ts`:

```typescript
this.register(new MyConnector());
```

## 🎯 Triggers

### Webhook Trigger

Webhook triggers create HTTP endpoints that execute flows when called.

```json
{
  "trigger": {
    "type": "webhook",
    "config": {
      "path": "/hooks/my-webhook",
      "method": "POST",
      "auth": "signing_secret"
    }
  }
}
```

Webhooks are automatically created when you save a flow with a webhook trigger.

### Cron Trigger

Schedule flows to run on a cron schedule.

```json
{
  "trigger": {
    "type": "cron",
    "config": {
      "cron_expression": "0 9 * * *",
      "timezone": "America/New_York"
    }
  }
}
```

Runs every day at 9 AM Eastern Time.

### Manual Trigger

Execute flows manually via API only.

```json
{
  "trigger": {
    "type": "manual",
    "config": {}
  }
}
```

## 🔒 Security

### Secrets Management

All credentials are encrypted using AES-256-CBC before storage. Set a strong encryption key:

```bash
# Generate a secure key
openssl rand -hex 32

# Add to .env
VAULT_ENCRYPTION_KEY=your-generated-key
```

### Webhook Security

Webhooks use HMAC-SHA256 signatures for authentication:

```javascript
const crypto = require('crypto');

const signature = crypto
  .createHmac('sha256', webhookSecret)
  .update(JSON.stringify(requestBody))
  .digest('hex');

// Include in request headers
headers['X-Webhook-Signature'] = signature;
```

### Template Safety

The template engine validates all templates to prevent code injection. Only safe mustache-like syntax is allowed:

✅ Allowed:
- `{{variable}}`
- `{{node.field}}`
- `{{trigger.body.data}}`

❌ Blocked:
- `{{#eval}}`
- `{{#function}}`
- `<script>` tags
- `javascript:` URLs

## 🧪 Testing

### Run Tests

```bash
npm test
```

### Manual Testing

Test a connector:
```bash
curl -X POST http://localhost:3000/api/connectors/slack/request \
  -H "Content-Type: application/json" \
  -d '{
    "operation": "postMessage",
    "params": {
      "channel": "#test",
      "text": "Hello from SiteFlow!"
    },
    "secret_ref": "vault://slack_credentials"
  }'
```

## 📖 Flow JSON Schema

Complete flow schema:

```typescript
interface Flow {
  flow_id: string | null;
  name: string;
  description: string;
  trigger: {
    type: 'http' | 'cron' | 'webhook' | 'manual';
    config: Record<string, any>;
  };
  nodes: FlowNode[];
  connections: FlowConnection[];
  metadata: {
    owner: string;
    created_at: string;
    version: number;
    tags?: string[];
  };
}
```

See `src/types/flow.types.ts` for complete type definitions.

## 🛠️ Development

### Project Structure

```
Flow-Studio/
├── src/
│   ├── agent/              # SiteFlow agent & validator
│   ├── api/                # Express API server
│   ├── connectors/         # Connector implementations
│   ├── runtime/            # Flow execution engine
│   ├── storage/            # Storage layers
│   ├── triggers/           # Webhook & cron managers
│   ├── types/              # TypeScript types
│   ├── schemas/            # Zod validation schemas
│   └── index.ts            # Entry point
├── data/                   # Persistent data (gitignored)
│   ├── flows/              # Saved flows
│   └── secrets/            # Encrypted secrets
└── dist/                   # Compiled JavaScript
```

### Development Commands

```bash
npm run dev          # Start with hot reload
npm run build        # Compile TypeScript
npm run lint         # Run ESLint
npm run format       # Format with Prettier
npm test             # Run tests
```

## 🎨 Use Cases

### Website Builder Automation
- Auto-publish sites when content is approved
- Generate pages from templates
- Sync content across platforms

### Lead Management
- Capture form submissions
- Create CRM entries
- Send notifications to sales teams

### Content Workflows
- Scheduled publishing
- Multi-platform distribution
- Asset processing pipelines

### Integration Automation
- Sync data between services
- Aggregate analytics
- Automated reporting

## 🔮 Future Enhancements

- [ ] Visual flow editor UI
- [ ] More connectors (SendGrid, Airtable, Google Sheets, etc.)
- [ ] Conditional branching in flows
- [ ] Parallel node execution
- [ ] Flow templates library
- [ ] LLM integration for natural language flow generation
- [ ] Real-time execution monitoring dashboard
- [ ] Flow versioning and rollback
- [ ] Collaborative flow editing
- [ ] Performance metrics and analytics

## 🤝 Contributing

Contributions are welcome! Please read our contributing guidelines and submit pull requests.

## 📄 License

MIT License - see LICENSE file for details.

## 🙏 Acknowledgments

Built with inspiration from n8n, Zapier, and similar workflow automation tools.

---

**Made with ❤️ for workflow automation enthusiasts**
