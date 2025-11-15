/**
 * Cron Scheduler for Flow Triggers
 */

import { CronJob } from 'cron';
import { Flow } from '../types/flow.types.js';
import { flowExecutor } from '../runtime/executor.js';

interface ScheduledJob {
  job_id: string;
  flow_id: string;
  cron_expression: string;
  job: CronJob;
  created_at: string;
}

export class Scheduler {
  private jobs: Map<string, ScheduledJob> = new Map();

  /**
   * Schedule a flow to run on a cron schedule
   */
  scheduleFlow(flow: Flow): string {
    if (flow.trigger.type !== 'cron') {
      throw new Error('Flow trigger must be of type "cron"');
    }

    const cronExpression = flow.trigger.config.cron_expression;
    if (!cronExpression) {
      throw new Error('Cron expression is required');
    }

    const jobId = `cron_${flow.flow_id}`;

    // Remove existing job if present
    this.unscheduleFlow(flow.flow_id!);

    const job = new CronJob(
      cronExpression,
      async () => {
        console.log(`Executing scheduled flow: ${flow.name} (${flow.flow_id})`);
        try {
          await flowExecutor.executeFlow(flow, {
            trigger_type: 'cron',
            triggered_at: new Date().toISOString(),
          });
        } catch (error) {
          console.error(`Scheduled flow execution failed: ${flow.flow_id}`, error);
        }
      },
      null,
      true, // Start immediately
      flow.trigger.config.timezone || 'UTC'
    );

    const scheduledJob: ScheduledJob = {
      job_id: jobId,
      flow_id: flow.flow_id!,
      cron_expression: cronExpression,
      job,
      created_at: new Date().toISOString(),
    };

    this.jobs.set(flow.flow_id!, scheduledJob);
    return jobId;
  }

  /**
   * Unschedule a flow
   */
  unscheduleFlow(flowId: string): boolean {
    const scheduledJob = this.jobs.get(flowId);
    if (scheduledJob) {
      scheduledJob.job.stop();
      this.jobs.delete(flowId);
      return true;
    }
    return false;
  }

  /**
   * Get scheduled job info
   */
  getScheduledJob(flowId: string): Omit<ScheduledJob, 'job'> | null {
    const scheduledJob = this.jobs.get(flowId);
    if (!scheduledJob) {
      return null;
    }

    return {
      job_id: scheduledJob.job_id,
      flow_id: scheduledJob.flow_id,
      cron_expression: scheduledJob.cron_expression,
      created_at: scheduledJob.created_at,
    };
  }

  /**
   * List all scheduled jobs
   */
  listScheduledJobs(): Array<Omit<ScheduledJob, 'job'>> {
    return Array.from(this.jobs.values()).map((sj) => ({
      job_id: sj.job_id,
      flow_id: sj.flow_id,
      cron_expression: sj.cron_expression,
      created_at: sj.created_at,
    }));
  }

  /**
   * Validate cron expression
   */
  validateCronExpression(expression: string): { valid: boolean; error?: string } {
    try {
      new CronJob(expression, () => {});
      return { valid: true };
    } catch (error: any) {
      return { valid: false, error: error.message };
    }
  }
}

// Singleton instance
export const scheduler = new Scheduler();
