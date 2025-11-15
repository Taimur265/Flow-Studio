/**
 * Webhook Manager
 * Creates and manages webhook endpoints for flow triggers
 */

import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { nanoid } from 'nanoid';

export interface WebhookConfig {
  webhook_id: string;
  flow_id: string;
  path: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  auth_type: 'none' | 'signing_secret' | 'bearer';
  signing_secret?: string;
  created_at: string;
}

export class WebhookManager {
  private webhooks: Map<string, WebhookConfig> = new Map();
  private jwtSecret: string;

  constructor(jwtSecret?: string) {
    this.jwtSecret = jwtSecret || process.env.JWT_SECRET || 'default-secret-change-me';
  }

  /**
   * Create a new webhook endpoint
   */
  createWebhook(
    flowId: string,
    config: {
      path?: string;
      method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
      auth_type?: 'none' | 'signing_secret' | 'bearer';
    }
  ): WebhookConfig {
    const webhookId = nanoid();
    const path = config.path || `/hooks/${webhookId}`;
    const method = config.method || 'POST';
    const authType = config.auth_type || 'signing_secret';

    const webhook: WebhookConfig = {
      webhook_id: webhookId,
      flow_id: flowId,
      path,
      method,
      auth_type: authType,
      created_at: new Date().toISOString(),
    };

    if (authType === 'signing_secret') {
      webhook.signing_secret = this.generateSigningSecret();
    }

    this.webhooks.set(webhookId, webhook);
    return webhook;
  }

  /**
   * Get webhook by ID
   */
  getWebhook(webhookId: string): WebhookConfig | null {
    return this.webhooks.get(webhookId) || null;
  }

  /**
   * Get webhook by path
   */
  getWebhookByPath(path: string): WebhookConfig | null {
    for (const webhook of this.webhooks.values()) {
      if (webhook.path === path) {
        return webhook;
      }
    }
    return null;
  }

  /**
   * Delete webhook
   */
  deleteWebhook(webhookId: string): boolean {
    return this.webhooks.delete(webhookId);
  }

  /**
   * List all webhooks for a flow
   */
  listWebhooksForFlow(flowId: string): WebhookConfig[] {
    return Array.from(this.webhooks.values()).filter((w) => w.flow_id === flowId);
  }

  /**
   * Verify webhook signature
   */
  verifySignature(webhook: WebhookConfig, signature: string, body: string): boolean {
    if (!webhook.signing_secret) {
      return false;
    }

    const expectedSignature = crypto
      .createHmac('sha256', webhook.signing_secret)
      .update(body)
      .digest('hex');

    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature));
  }

  /**
   * Generate signature for webhook (for documentation/examples)
   */
  generateSignature(webhook: WebhookConfig, body: string): string {
    if (!webhook.signing_secret) {
      throw new Error('Webhook does not have a signing secret');
    }

    return crypto.createHmac('sha256', webhook.signing_secret).update(body).digest('hex');
  }

  /**
   * Generate a secure signing secret
   */
  private generateSigningSecret(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Generate example verification code for users
   */
  getVerificationCode(webhook: WebhookConfig, language: 'javascript' | 'python' = 'javascript'): string {
    if (language === 'javascript') {
      return `
const crypto = require('crypto');

function verifyWebhook(signature, body, secret) {
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(body)
    .digest('hex');

  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSignature)
  );
}

// Usage in Express
app.post('${webhook.path}', (req, res) => {
  const signature = req.headers['x-webhook-signature'];
  const secret = '${webhook.signing_secret}';

  if (!verifyWebhook(signature, JSON.stringify(req.body), secret)) {
    return res.status(401).json({ error: 'Invalid signature' });
  }

  // Process webhook...
  res.json({ received: true });
});
`;
    } else {
      return `
import hmac
import hashlib

def verify_webhook(signature: str, body: str, secret: str) -> bool:
    expected_signature = hmac.new(
        secret.encode(),
        body.encode(),
        hashlib.sha256
    ).hexdigest()

    return hmac.compare_digest(signature, expected_signature)

# Usage in Flask
@app.route('${webhook.path}', methods=['POST'])
def webhook():
    signature = request.headers.get('X-Webhook-Signature')
    secret = '${webhook.signing_secret}'
    body = request.get_data(as_text=True)

    if not verify_webhook(signature, body, secret):
        return {'error': 'Invalid signature'}, 401

    # Process webhook...
    return {'received': True}
`;
    }
  }
}

// Singleton instance
export const webhookManager = new WebhookManager();
