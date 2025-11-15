/**
 * Zod schemas for runtime validation of Flow types
 */

import { z } from 'zod';

export const TriggerConfigSchema = z.object({
  type: z.enum(['http', 'cron', 'webhook', 'manual']),
  config: z.record(z.any()),
});

export const RetryConfigSchema = z.object({
  max_attempts: z.number().int().positive(),
  strategy: z.enum(['exponential', 'linear', 'fixed']),
  delay_seconds: z.number().optional(),
});

export const FlowNodeSchema = z.object({
  id: z.string(),
  type: z.enum(['action', 'condition', 'transform', 'delay', 'parallel']),
  name: z.string(),
  connector: z.string().nullable(),
  operation: z.string().nullable(),
  params: z.record(z.any()),
  retry: RetryConfigSchema.optional(),
  timeout_seconds: z.number().nullable().optional(),
  ui_hints: z
    .object({
      x: z.number().optional(),
      y: z.number().optional(),
      color: z.string().optional(),
      description: z.string().optional(),
    })
    .optional(),
});

export const FlowConnectionSchema = z.object({
  from: z.string(),
  to: z.string(),
  condition: z.string().nullable().optional(),
});

export const FlowMetadataSchema = z.object({
  owner: z.string(),
  created_at: z.string(),
  updated_at: z.string().optional(),
  version: z.number().int().positive(),
  tags: z.array(z.string()).optional(),
});

export const FlowSchema = z.object({
  flow_id: z.string().nullable(),
  name: z.string().min(1),
  description: z.string(),
  trigger: TriggerConfigSchema,
  nodes: z.array(FlowNodeSchema),
  connections: z.array(FlowConnectionSchema),
  metadata: FlowMetadataSchema,
});

export const TaskCallSchema = z.object({
  tool: z.string(),
  params: z.object({
    connector_name: z.string(),
    operation: z.string(),
    params: z.record(z.any()),
    secret_ref: z.string().optional(),
    idempotency_key: z.string().optional(),
  }),
  expected_result_schema: z.record(z.string()),
});

// Helper function to validate flow
export function validateFlow(flow: unknown): {
  success: boolean;
  data?: z.infer<typeof FlowSchema>;
  error?: z.ZodError;
} {
  const result = FlowSchema.safeParse(flow);
  return result.success
    ? { success: true, data: result.data }
    : { success: false, error: result.error };
}
