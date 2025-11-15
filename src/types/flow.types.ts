/**
 * Core Flow Types for SiteFlow
 * Based on the specification for n8n-style workflow orchestration
 */

export type TriggerType = 'http' | 'cron' | 'webhook' | 'manual';
export type NodeType = 'action' | 'condition' | 'transform' | 'delay' | 'parallel';
export type RetryStrategy = 'exponential' | 'linear' | 'fixed';

export interface TriggerConfig {
  type: TriggerType;
  config: Record<string, any>;
}

export interface RetryConfig {
  max_attempts: number;
  strategy: RetryStrategy;
  delay_seconds?: number;
}

export interface FlowNode {
  id: string;
  type: NodeType;
  name: string;
  connector: string | null;
  operation: string | null;
  params: Record<string, any>;
  retry?: RetryConfig;
  timeout_seconds?: number | null;
  ui_hints?: {
    x?: number;
    y?: number;
    color?: string;
    description?: string;
  };
}

export interface FlowConnection {
  from: string;
  to: string;
  condition?: string | null;
}

export interface FlowMetadata {
  owner: string;
  created_at: string;
  updated_at?: string;
  version: number;
  tags?: string[];
}

export interface Flow {
  flow_id: string | null;
  name: string;
  description: string;
  trigger: TriggerConfig;
  nodes: FlowNode[];
  connections: FlowConnection[];
  metadata: FlowMetadata;
}

// Execution types
export interface ExecutionContext {
  execution_id: string;
  flow_id: string;
  trigger_data: any;
  started_at: string;
  status: 'running' | 'completed' | 'failed' | 'paused';
  current_node?: string;
  node_results: Map<string, any>;
}

export interface TaskCall {
  tool: string;
  params: {
    connector_name: string;
    operation: string;
    params: Record<string, any>;
    secret_ref?: string;
    idempotency_key?: string;
  };
  expected_result_schema: Record<string, string>;
}

export interface ValidationError {
  node_id: string;
  missing_fields?: string[];
  invalid_fields?: Array<{ field: string; reason: string }>;
  advice: string;
}

export interface FlowValidationResult {
  valid: boolean;
  errors?: ValidationError[];
  warnings?: Array<{ message: string; node_id?: string }>;
}

// Agent response types
export interface AgentResponse {
  flow?: Flow;
  task_call?: TaskCall;
  error?: {
    type: string;
    details: ValidationError[] | string;
  };
  human_summary: string;
  next_actions?: string[];
}
