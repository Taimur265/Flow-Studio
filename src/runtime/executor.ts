/**
 * Flow Execution Runtime
 * Executes flows with retry logic, error handling, and state management
 */

import { Flow, FlowNode, ExecutionContext } from '../types/flow.types.js';
import { connectorRegistry } from '../connectors/registry.js';
import { secretsStorage } from '../storage/secrets.storage.js';
import { templateEngine } from './template-engine.js';
import { nanoid } from 'nanoid';

interface ExecutionLog {
  timestamp: string;
  node_id: string;
  status: 'started' | 'completed' | 'failed' | 'retrying';
  message?: string;
  data?: any;
  error?: any;
}

export class FlowExecutor {
  private executions: Map<string, ExecutionContext> = new Map();
  private executionLogs: Map<string, ExecutionLog[]> = new Map();

  /**
   * Execute a flow with trigger data
   */
  async executeFlow(flow: Flow, triggerData: any): Promise<string> {
    const executionId = nanoid();

    const context: ExecutionContext = {
      execution_id: executionId,
      flow_id: flow.flow_id!,
      trigger_data: triggerData,
      started_at: new Date().toISOString(),
      status: 'running',
      node_results: new Map(),
    };

    this.executions.set(executionId, context);
    this.executionLogs.set(executionId, []);

    // Start execution asynchronously
    this.runFlow(flow, context).catch((error) => {
      context.status = 'failed';
      this.log(executionId, 'flow', 'failed', 'Flow execution failed', undefined, error);
    });

    return executionId;
  }

  /**
   * Get execution status and results
   */
  getExecution(executionId: string): ExecutionContext | null {
    return this.executions.get(executionId) || null;
  }

  /**
   * Get execution logs
   */
  getExecutionLogs(executionId: string): ExecutionLog[] {
    return this.executionLogs.get(executionId) || [];
  }

  /**
   * Internal flow execution logic
   */
  private async runFlow(flow: Flow, context: ExecutionContext): Promise<void> {
    try {
      // Build execution graph
      const graph = this.buildExecutionGraph(flow);

      // Execute nodes in order
      for (const nodeId of graph) {
        const node = flow.nodes.find((n) => n.id === nodeId);
        if (!node) continue;

        context.current_node = nodeId;
        await this.executeNode(node, context, flow);

        // Check if execution should stop
        if (context.status === 'failed') {
          break;
        }
      }

      if (context.status !== 'failed') {
        context.status = 'completed';
        this.log(context.execution_id, 'flow', 'completed', 'Flow execution completed');
      }
    } catch (error: any) {
      context.status = 'failed';
      this.log(context.execution_id, 'flow', 'failed', 'Flow execution failed', undefined, error);
      throw error;
    }
  }

  /**
   * Execute a single node
   */
  private async executeNode(node: FlowNode, context: ExecutionContext, flow: Flow): Promise<void> {
    this.log(context.execution_id, node.id, 'started', `Executing node: ${node.name}`);

    try {
      let result: any;

      switch (node.type) {
        case 'action':
          result = await this.executeAction(node, context);
          break;
        case 'condition':
          result = await this.executeCondition(node, context);
          break;
        case 'transform':
          result = await this.executeTransform(node, context);
          break;
        case 'delay':
          result = await this.executeDelay(node, context);
          break;
        default:
          throw new Error(`Unknown node type: ${node.type}`);
      }

      context.node_results.set(node.id, result);
      this.log(context.execution_id, node.id, 'completed', `Node completed`, result);
    } catch (error: any) {
      // Handle retry logic
      if (node.retry && node.retry.max_attempts > 1) {
        result = await this.retryNode(node, context, error);
        if (result) {
          context.node_results.set(node.id, result);
          return;
        }
      }

      this.log(context.execution_id, node.id, 'failed', `Node failed: ${error.message}`, undefined, error);
      context.status = 'failed';
      throw error;
    }
  }

  /**
   * Execute an action node (connector call)
   */
  private async executeAction(node: FlowNode, context: ExecutionContext): Promise<any> {
    if (!node.connector || !node.operation) {
      throw new Error('Action node requires connector and operation');
    }

    // Render params with template engine
    const templateContext = this.buildTemplateContext(context);
    const renderedParams = templateEngine.renderObject(node.params, templateContext);

    // Load credentials from vault
    const secretKey = secretsStorage.getSecretReference(node.connector);
    const credentials = await secretsStorage.getSecret(secretKey);

    if (credentials) {
      connectorRegistry.setCredentials(node.connector, credentials);
    }

    // Execute connector request
    const response = await connectorRegistry.executeRequest(
      node.connector,
      node.operation,
      renderedParams
    );

    if (!response.success) {
      throw new Error(response.error?.message || 'Connector request failed');
    }

    return response.data;
  }

  /**
   * Execute a condition node
   */
  private async executeCondition(node: FlowNode, context: ExecutionContext): Promise<boolean> {
    const templateContext = this.buildTemplateContext(context);
    const condition = node.params.condition || '';

    // Simple condition evaluation (can be enhanced)
    // For now, just check if template renders to "true"
    const result = templateEngine.render(condition, templateContext);
    return result.toLowerCase() === 'true';
  }

  /**
   * Execute a transform node
   */
  private async executeTransform(node: FlowNode, context: ExecutionContext): Promise<any> {
    const templateContext = this.buildTemplateContext(context);
    return templateEngine.renderObject(node.params.output, templateContext);
  }

  /**
   * Execute a delay node
   */
  private async executeDelay(node: FlowNode, context: ExecutionContext): Promise<void> {
    const delayMs = node.params.delay_ms || 1000;
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }

  /**
   * Retry failed node execution
   */
  private async retryNode(
    node: FlowNode,
    context: ExecutionContext,
    lastError: Error
  ): Promise<any> {
    const maxAttempts = node.retry!.max_attempts;
    const strategy = node.retry!.strategy || 'exponential';
    const baseDelay = node.retry!.delay_seconds || 1;

    for (let attempt = 1; attempt < maxAttempts; attempt++) {
      this.log(
        context.execution_id,
        node.id,
        'retrying',
        `Retry attempt ${attempt}/${maxAttempts - 1}`,
        { attempt, lastError: lastError.message }
      );

      // Calculate delay based on strategy
      let delay = baseDelay * 1000; // Convert to ms
      if (strategy === 'exponential') {
        delay = delay * Math.pow(2, attempt - 1);
      } else if (strategy === 'linear') {
        delay = delay * attempt;
      }

      await new Promise((resolve) => setTimeout(resolve, delay));

      try {
        return await this.executeAction(node, context);
      } catch (error: any) {
        lastError = error;
        if (attempt === maxAttempts - 1) {
          throw error;
        }
      }
    }

    throw lastError;
  }

  /**
   * Build execution graph (simple sequential order for now)
   */
  private buildExecutionGraph(flow: Flow): string[] {
    // For now, return nodes in order
    // Can be enhanced to handle parallel execution and conditions
    return flow.nodes.map((n) => n.id);
  }

  /**
   * Build template context from execution state
   */
  private buildTemplateContext(context: ExecutionContext): Record<string, any> {
    const templateContext: Record<string, any> = {
      trigger: context.trigger_data,
    };

    // Add node results
    for (const [nodeId, result] of context.node_results.entries()) {
      templateContext[nodeId] = result;
    }

    return templateContext;
  }

  /**
   * Log execution event
   */
  private log(
    executionId: string,
    nodeId: string,
    status: ExecutionLog['status'],
    message?: string,
    data?: any,
    error?: any
  ): void {
    const logs = this.executionLogs.get(executionId) || [];
    logs.push({
      timestamp: new Date().toISOString(),
      node_id: nodeId,
      status,
      message,
      data,
      error: error
        ? {
            message: error.message,
            stack: error.stack,
          }
        : undefined,
    });
    this.executionLogs.set(executionId, logs);
  }
}

// Singleton instance
export const flowExecutor = new FlowExecutor();
