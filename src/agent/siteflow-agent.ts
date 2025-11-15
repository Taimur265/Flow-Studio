/**
 * SiteFlow Agent
 * Main orchestrator for workflow design, validation, and execution
 * This is the "brain" that would interface with Claude Code or any LLM
 */

import { Flow, AgentResponse, TaskCall } from '../types/flow.types.js';
import { flowValidator } from './flow-validator.js';
import { flowStorage } from '../storage/flow.storage.js';
import { secretsStorage } from '../storage/secrets.storage.js';
import { connectorRegistry } from '../connectors/registry.js';
import { flowExecutor } from '../runtime/executor.js';
import { webhookManager } from '../triggers/webhook.manager.js';
import { scheduler } from '../triggers/scheduler.js';

export class SiteFlowAgent {
  /**
   * Initialize the agent and all subsystems
   */
  async initialize(): Promise<void> {
    await flowStorage.initialize();
    await secretsStorage.initialize();
    console.log('SiteFlow Agent initialized');
  }

  /**
   * Get all available connectors and their capabilities
   */
  async getConnectors(): Promise<any> {
    return {
      connectors: connectorRegistry.listConnectors(),
    };
  }

  /**
   * Check authentication status for a connector
   */
  async checkConnectorAuth(connectorName: string): Promise<any> {
    return await connectorRegistry.checkAuthStatus(connectorName);
  }

  /**
   * Validate a flow design
   */
  async validateFlow(flow: Flow): Promise<AgentResponse> {
    const validation = await flowValidator.validate(flow);

    if (!validation.valid) {
      return {
        error: {
          type: 'validation_error',
          details: validation.errors || [],
        },
        human_summary: `Flow validation failed with ${validation.errors?.length || 0} error(s). Please review and fix the issues.`,
        next_actions: validation.errors?.map((err) => err.advice) || [],
      };
    }

    return {
      flow,
      human_summary: `Flow "${flow.name}" is valid and ready to save. ${
        validation.warnings?.length ? `Note: ${validation.warnings.length} warning(s) present.` : ''
      }`,
      next_actions: ['Save flow', 'Execute flow', 'Create webhook'],
    };
  }

  /**
   * Save a flow
   */
  async saveFlow(flow: Flow): Promise<AgentResponse> {
    // Validate first
    const validation = await flowValidator.validate(flow);
    if (!validation.valid) {
      return {
        error: {
          type: 'validation_error',
          details: validation.errors || [],
        },
        human_summary: 'Cannot save invalid flow. Please fix validation errors first.',
      };
    }

    const flowId = await flowStorage.saveFlow(flow);

    // Set up triggers if needed
    let triggerInfo = '';
    if (flow.trigger.type === 'webhook') {
      const webhook = webhookManager.createWebhook(flowId, {
        path: flow.trigger.config.path,
        method: flow.trigger.config.method || 'POST',
        auth_type: flow.trigger.config.auth || 'signing_secret',
      });
      triggerInfo = `Webhook created at ${webhook.path} with signing secret. `;
    } else if (flow.trigger.type === 'cron') {
      scheduler.scheduleFlow({ ...flow, flow_id: flowId });
      triggerInfo = `Cron job scheduled with expression: ${flow.trigger.config.cron_expression}. `;
    }

    return {
      flow: { ...flow, flow_id: flowId },
      human_summary: `Flow "${flow.name}" saved successfully with ID: ${flowId}. ${triggerInfo}${
        validation.warnings?.length ? `Note: ${validation.warnings.length} warning(s) present - review auth status.` : ''
      }`,
      next_actions: ['Execute flow', 'View flow', 'Edit flow'],
    };
  }

  /**
   * Load a flow by ID
   */
  async loadFlow(flowId: string): Promise<Flow | null> {
    return await flowStorage.loadFlow(flowId);
  }

  /**
   * Execute a flow
   */
  async executeFlow(flowId: string, triggerData?: any): Promise<AgentResponse> {
    const flow = await flowStorage.loadFlow(flowId);
    if (!flow) {
      return {
        error: {
          type: 'not_found',
          details: `Flow ${flowId} not found`,
        },
        human_summary: `Flow ${flowId} not found`,
      };
    }

    const executionId = await flowExecutor.executeFlow(flow, triggerData || {});

    return {
      human_summary: `Flow "${flow.name}" execution started. Execution ID: ${executionId}`,
      next_actions: ['Check execution status', 'View execution logs'],
    };
  }

  /**
   * Get execution status
   */
  async getExecutionStatus(executionId: string): Promise<AgentResponse> {
    const execution = flowExecutor.getExecution(executionId);
    if (!execution) {
      return {
        error: {
          type: 'not_found',
          details: `Execution ${executionId} not found`,
        },
        human_summary: `Execution ${executionId} not found`,
      };
    }

    const logs = flowExecutor.getExecutionLogs(executionId);

    return {
      human_summary: `Execution ${executionId} status: ${execution.status}. Started at ${execution.started_at}. Current node: ${execution.current_node || 'completed'}.`,
      next_actions: execution.status === 'running' ? ['Wait for completion', 'View logs'] : ['View logs', 'View results'],
    };
  }

  /**
   * Execute a connector request (for testing or single operations)
   */
  async executeConnectorRequest(
    connectorName: string,
    operation: string,
    params: Record<string, any>,
    secretRef?: string
  ): Promise<AgentResponse> {
    // Load credentials if secret ref provided
    if (secretRef) {
      const credentials = await secretsStorage.getSecret(secretRef);
      if (credentials) {
        connectorRegistry.setCredentials(connectorName, credentials);
      }
    }

    const result = await connectorRegistry.executeRequest(connectorName, operation, params);

    if (!result.success) {
      return {
        error: {
          type: 'connector_error',
          details: result.error,
        },
        human_summary: `Connector request failed: ${result.error?.message}`,
      };
    }

    return {
      human_summary: `Connector request to ${connectorName}.${operation} completed successfully`,
      next_actions: ['View result data'],
    };
  }

  /**
   * Store connector credentials
   */
  async storeCredentials(connectorName: string, credentials: any): Promise<AgentResponse> {
    const secretKey = secretsStorage.getSecretReference(connectorName);

    await secretsStorage.storeSecret(secretKey, credentials, {
      connector_name: connectorName,
      created_at: new Date().toISOString(),
    });

    return {
      human_summary: `Credentials for ${connectorName} stored securely in vault with reference: ${secretKey}`,
      next_actions: ['Test connector', 'Create flow using connector'],
    };
  }

  /**
   * Generate a flow from natural language description
   * This is where LLM integration would happen
   */
  async generateFlowFromDescription(description: string, owner: string): Promise<AgentResponse> {
    // This is a placeholder - in production, this would call an LLM API
    // with the system prompt and the description to generate a flow
    return {
      human_summary: `Flow generation from natural language requires LLM integration. Description: "${description}"`,
      next_actions: ['Manually create flow', 'Use flow template'],
    };
  }

  /**
   * List all flows
   */
  async listFlows(filter?: { owner?: string; tags?: string[] }): Promise<Flow[]> {
    return await flowStorage.listFlows(filter);
  }

  /**
   * Delete a flow
   */
  async deleteFlow(flowId: string): Promise<AgentResponse> {
    const deleted = await flowStorage.deleteFlow(flowId);

    if (!deleted) {
      return {
        error: {
          type: 'not_found',
          details: `Flow ${flowId} not found`,
        },
        human_summary: `Flow ${flowId} not found`,
      };
    }

    // Clean up triggers
    scheduler.unscheduleFlow(flowId);

    return {
      human_summary: `Flow ${flowId} deleted successfully`,
    };
  }

  /**
   * Get system status and health
   */
  async getSystemStatus(): Promise<any> {
    const connectors = connectorRegistry.listConnectors();
    const flows = await flowStorage.listFlows();
    const scheduledJobs = scheduler.listScheduledJobs();

    return {
      status: 'operational',
      connectors_available: connectors.length,
      flows_stored: flows.length,
      scheduled_jobs: scheduledJobs.length,
      version: '1.0.0',
    };
  }
}

export const siteFlowAgent = new SiteFlowAgent();
