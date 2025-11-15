/**
 * Express API Server for SiteFlow
 * RESTful API endpoints for all SiteFlow operations
 */

import express, { Request, Response, NextFunction } from 'express';
import { siteFlowAgent } from '../agent/siteflow-agent.js';
import { flowExecutor } from '../runtime/executor.js';
import { webhookManager } from '../triggers/webhook.manager.js';
import { connectorRegistry } from '../connectors/registry.js';

const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging
app.use((req: Request, res: Response, next: NextFunction) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
  next();
});

// Error handler
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error('Error:', err);
  res.status(500).json({
    error: {
      type: 'internal_error',
      message: err.message,
    },
  });
});

// Health check
app.get('/health', async (req: Request, res: Response) => {
  const status = await siteFlowAgent.getSystemStatus();
  res.json(status);
});

// ==================== Connector Routes ====================

// List all connectors
app.get('/api/connectors', async (req: Request, res: Response) => {
  try {
    const result = await siteFlowAgent.getConnectors();
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: { message: error.message } });
  }
});

// Check connector auth status
app.get('/api/connectors/:name/auth', async (req: Request, res: Response) => {
  try {
    const authStatus = await siteFlowAgent.checkConnectorAuth(req.params.name);
    res.json(authStatus);
  } catch (error: any) {
    res.status(500).json({ error: { message: error.message } });
  }
});

// Store connector credentials
app.post('/api/connectors/:name/credentials', async (req: Request, res: Response) => {
  try {
    const result = await siteFlowAgent.storeCredentials(req.params.name, req.body);
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: { message: error.message } });
  }
});

// Execute connector request (for testing)
app.post('/api/connectors/:name/request', async (req: Request, res: Response) => {
  try {
    const { operation, params, secret_ref } = req.body;
    const result = await siteFlowAgent.executeConnectorRequest(
      req.params.name,
      operation,
      params,
      secret_ref
    );
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: { message: error.message } });
  }
});

// ==================== Flow Routes ====================

// List all flows
app.get('/api/flows', async (req: Request, res: Response) => {
  try {
    const { owner, tags } = req.query;
    const filter: any = {};
    if (owner) filter.owner = owner as string;
    if (tags) filter.tags = (tags as string).split(',');

    const flows = await siteFlowAgent.listFlows(filter);
    res.json({ flows });
  } catch (error: any) {
    res.status(500).json({ error: { message: error.message } });
  }
});

// Get a specific flow
app.get('/api/flows/:id', async (req: Request, res: Response) => {
  try {
    const flow = await siteFlowAgent.loadFlow(req.params.id);
    if (!flow) {
      return res.status(404).json({ error: { message: 'Flow not found' } });
    }
    res.json(flow);
  } catch (error: any) {
    res.status(500).json({ error: { message: error.message } });
  }
});

// Create or update a flow
app.post('/api/flows', async (req: Request, res: Response) => {
  try {
    const flow = req.body;
    const result = await siteFlowAgent.saveFlow(flow);
    res.status(201).json(result);
  } catch (error: any) {
    res.status(500).json({ error: { message: error.message } });
  }
});

// Validate a flow
app.post('/api/flows/validate', async (req: Request, res: Response) => {
  try {
    const flow = req.body;
    const result = await siteFlowAgent.validateFlow(flow);
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: { message: error.message } });
  }
});

// Delete a flow
app.delete('/api/flows/:id', async (req: Request, res: Response) => {
  try {
    const result = await siteFlowAgent.deleteFlow(req.params.id);
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: { message: error.message } });
  }
});

// Execute a flow
app.post('/api/flows/:id/execute', async (req: Request, res: Response) => {
  try {
    const triggerData = req.body || {};
    const result = await siteFlowAgent.executeFlow(req.params.id, triggerData);
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: { message: error.message } });
  }
});

// ==================== Execution Routes ====================

// Get execution status
app.get('/api/executions/:id', async (req: Request, res: Response) => {
  try {
    const execution = flowExecutor.getExecution(req.params.id);
    if (!execution) {
      return res.status(404).json({ error: { message: 'Execution not found' } });
    }
    res.json(execution);
  } catch (error: any) {
    res.status(500).json({ error: { message: error.message } });
  }
});

// Get execution logs
app.get('/api/executions/:id/logs', async (req: Request, res: Response) => {
  try {
    const logs = flowExecutor.getExecutionLogs(req.params.id);
    res.json({ logs });
  } catch (error: any) {
    res.status(500).json({ error: { message: error.message } });
  }
});

// ==================== Webhook Routes ====================

// Handle webhook trigger
app.all('/hooks/:path*', async (req: Request, res: Response) => {
  try {
    const webhookPath = `/hooks/${req.params.path}${req.params[0] || ''}`;
    const webhook = webhookManager.getWebhookByPath(webhookPath);

    if (!webhook) {
      return res.status(404).json({ error: { message: 'Webhook not found' } });
    }

    // Verify signature if required
    if (webhook.auth_type === 'signing_secret') {
      const signature = req.headers['x-webhook-signature'] as string;
      const body = JSON.stringify(req.body);

      if (!signature || !webhookManager.verifySignature(webhook, signature, body)) {
        return res.status(401).json({ error: { message: 'Invalid signature' } });
      }
    }

    // Execute the flow
    const flow = await siteFlowAgent.loadFlow(webhook.flow_id);
    if (!flow) {
      return res.status(404).json({ error: { message: 'Associated flow not found' } });
    }

    const result = await siteFlowAgent.executeFlow(webhook.flow_id, {
      trigger_type: 'webhook',
      method: req.method,
      headers: req.headers,
      query: req.query,
      body: req.body,
      triggered_at: new Date().toISOString(),
    });

    res.json({
      received: true,
      execution_id: result.human_summary,
    });
  } catch (error: any) {
    res.status(500).json({ error: { message: error.message } });
  }
});

// ==================== Agent Routes ====================

// Generate flow from natural language
app.post('/api/agent/generate-flow', async (req: Request, res: Response) => {
  try {
    const { description, owner } = req.body;
    const result = await siteFlowAgent.generateFlowFromDescription(description, owner);
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: { message: error.message } });
  }
});

export default app;
