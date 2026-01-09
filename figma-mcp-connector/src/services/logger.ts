/**
 * Design Logger - Structured logging for Elasticsearch
 *
 * Extends SDLC logging with design-specific events for
 * Figma operations audit trail.
 */

export type DesignEventType =
  | 'design_file_created'
  | 'design_page_created'
  | 'design_frames_generated'
  | 'design_tokens_applied'
  | 'design_baseline_extracted'
  | 'design_drift_detected'
  | 'design_iteration_published'
  | 'design_human_approval'
  | 'design_error'
  | 'design_info';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface DesignLogEvent {
  '@timestamp': string;
  level: LogLevel;
  event_type: DesignEventType;
  service: string;
  operation_type: 'design';
  project_id?: string;
  artifact_id?: string;
  figma_file_id?: string;
  figma_page_id?: string;
  actor: 'ai' | 'human';
  actor_id?: string;
  message: string;
  [key: string]: unknown;
}

export interface LoggerConfig {
  elasticsearchUrl?: string;
  indexPrefix?: string;
  consoleOutput?: boolean;
  minLevel?: LogLevel;
}

const LOG_LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3
};

export class DesignLogger {
  private service: string;
  private config: Required<LoggerConfig>;
  private buffer: DesignLogEvent[] = [];
  private flushInterval: NodeJS.Timeout | null = null;

  constructor(service: string = 'figma-mcp-connector', config: LoggerConfig = {}) {
    this.service = service;
    this.config = {
      elasticsearchUrl: config.elasticsearchUrl || process.env.ELASTICSEARCH_URL || 'http://localhost:9200',
      indexPrefix: config.indexPrefix || 'sdlc-logs',
      consoleOutput: config.consoleOutput ?? (process.env.NODE_ENV !== 'production'),
      minLevel: config.minLevel || 'info'
    };

    // Start buffer flush interval (every 5 seconds)
    this.flushInterval = setInterval(() => this.flush(), 5000);
  }

  private shouldLog(level: LogLevel): boolean {
    return LOG_LEVELS[level] >= LOG_LEVELS[this.config.minLevel];
  }

  private formatEvent(
    level: LogLevel,
    eventType: DesignEventType,
    data: Record<string, unknown>
  ): DesignLogEvent {
    const event: DesignLogEvent = {
      '@timestamp': new Date().toISOString(),
      level,
      event_type: eventType,
      service: this.service,
      operation_type: 'design',
      actor: (data.actor as 'ai' | 'human') || 'ai',
      message: data.message as string || `${eventType} event`,
      ...data
    };

    // Remove undefined values
    Object.keys(event).forEach(key => {
      if (event[key] === undefined) delete event[key];
    });

    return event;
  }

  private async sendToElasticsearch(events: DesignLogEvent[]): Promise<void> {
    if (events.length === 0) return;

    const today = new Date().toISOString().split('T')[0];
    const indexName = `${this.config.indexPrefix}-${today}`;

    try {
      // Bulk API format
      const body = events.flatMap(event => [
        { index: { _index: indexName } },
        event
      ]);

      const response = await fetch(`${this.config.elasticsearchUrl}/_bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-ndjson' },
        body: body.map(item => JSON.stringify(item)).join('\n') + '\n'
      });

      if (!response.ok) {
        console.error(`Failed to send design logs to Elasticsearch: ${response.status}`);
      }
    } catch (error) {
      // Silently fail - don't block operations if logging fails
      console.error('Elasticsearch design logging error:', error);
    }
  }

  private async flush(): Promise<void> {
    if (this.buffer.length === 0) return;

    const events = [...this.buffer];
    this.buffer = [];

    await this.sendToElasticsearch(events);
  }

  private log(level: LogLevel, eventType: DesignEventType, data: Record<string, unknown> = {}): void {
    if (!this.shouldLog(level)) return;

    const event = this.formatEvent(level, eventType, data);

    // Console output
    if (this.config.consoleOutput) {
      const color = {
        debug: '\x1b[90m',
        info: '\x1b[36m',
        warn: '\x1b[33m',
        error: '\x1b[31m'
      }[level];
      console.error(`${color}[${this.service}] ${event.event_type}: ${event.message}\x1b[0m`);
    }

    // Add to buffer for Elasticsearch
    this.buffer.push(event);

    // Immediate flush for errors
    if (level === 'error') {
      this.flush();
    }
  }

  // ============================================================================
  // DESIGN-SPECIFIC LOGGING METHODS
  // ============================================================================

  logFileCreated(
    projectId: string,
    fileId: string,
    fileName: string,
    purpose: 'greenfield' | 'brownfield'
  ): void {
    this.log('info', 'design_file_created', {
      project_id: projectId,
      artifact_id: fileId,
      figma_file_id: fileId,
      file_name: fileName,
      purpose,
      actor: 'ai',
      message: `Figma file created: "${fileName}" (${purpose})`
    });
  }

  logPageCreated(
    projectId: string,
    fileId: string,
    pageId: string,
    pageName: string,
    pageType: 'draft' | 'baseline' | 'approved'
  ): void {
    this.log('info', 'design_page_created', {
      project_id: projectId,
      artifact_id: pageId,
      figma_file_id: fileId,
      figma_page_id: pageId,
      page_name: pageName,
      page_type: pageType,
      actor: 'ai',
      message: `Page created: "${pageName}" (${pageType})`
    });
  }

  logFramesGenerated(
    projectId: string,
    fileId: string,
    pageId: string,
    frameCount: number,
    frameNames: string[]
  ): void {
    this.log('info', 'design_frames_generated', {
      project_id: projectId,
      figma_file_id: fileId,
      figma_page_id: pageId,
      frame_count: frameCount,
      frame_names: frameNames,
      actor: 'ai',
      message: `Generated ${frameCount} frames: ${frameNames.join(', ')}`
    });
  }

  logTokensApplied(
    projectId: string,
    fileId: string,
    tokenCategories: string[],
    affectedNodes: number
  ): void {
    this.log('info', 'design_tokens_applied', {
      project_id: projectId,
      figma_file_id: fileId,
      token_categories: tokenCategories,
      affected_nodes: affectedNodes,
      actor: 'ai',
      message: `Applied tokens (${tokenCategories.join(', ')}) to ${affectedNodes} nodes`
    });
  }

  logBaselineExtracted(
    projectId: string,
    fileId: string,
    baselineId: string,
    metrics: { pages: number; frames: number; components: number },
    issueCount: number
  ): void {
    this.log('info', 'design_baseline_extracted', {
      project_id: projectId,
      artifact_id: baselineId,
      figma_file_id: fileId,
      pages_count: metrics.pages,
      frames_count: metrics.frames,
      components_count: metrics.components,
      issues_found: issueCount,
      actor: 'ai',
      message: `Baseline extracted: ${metrics.pages} pages, ${metrics.frames} frames, ${issueCount} issues`
    });
  }

  logDriftDetected(
    projectId: string,
    fileId: string,
    baselineId: string,
    driftScore: number,
    findingsCount: number
  ): void {
    const severity = driftScore > 0.3 ? 'high' : driftScore > 0.15 ? 'medium' : 'low';
    this.log('info', 'design_drift_detected', {
      project_id: projectId,
      figma_file_id: fileId,
      baseline_id: baselineId,
      drift_score: driftScore,
      drift_severity: severity,
      findings_count: findingsCount,
      actor: 'ai',
      message: `Drift detected: score ${driftScore.toFixed(2)} (${severity}), ${findingsCount} findings`
    });
  }

  logIterationPublished(
    projectId: string,
    fileId: string,
    pageId: string,
    approvedBy: string,
    notes?: string
  ): void {
    this.log('info', 'design_iteration_published', {
      project_id: projectId,
      figma_file_id: fileId,
      figma_page_id: pageId,
      approved_by: approvedBy,
      approval_notes: notes,
      actor: 'human',
      actor_id: approvedBy,
      message: `Design iteration approved by ${approvedBy}`
    });
  }

  logHumanApproval(
    projectId: string,
    fileId: string,
    pageId: string,
    approved: boolean,
    approvedBy: string,
    feedback?: string
  ): void {
    this.log('info', 'design_human_approval', {
      project_id: projectId,
      figma_file_id: fileId,
      figma_page_id: pageId,
      approved,
      approved_by: approvedBy,
      feedback,
      actor: 'human',
      actor_id: approvedBy,
      message: `Human ${approved ? 'approved' : 'rejected'} design iteration`
    });
  }

  logError(operation: string, error: string, context?: Record<string, unknown>): void {
    this.log('error', 'design_error', {
      operation,
      error_message: error,
      ...context,
      actor: 'ai',
      message: `Design operation failed: ${operation} - ${error}`
    });
  }

  info(message: string, context?: Record<string, unknown>): void {
    this.log('info', 'design_info', {
      ...context,
      actor: 'ai',
      message
    });
  }

  // ============================================================================
  // CLEANUP
  // ============================================================================

  async close(): Promise<void> {
    if (this.flushInterval) {
      clearInterval(this.flushInterval);
    }
    await this.flush();
  }
}

// Singleton instance
let defaultLogger: DesignLogger | null = null;

export function getDesignLogger(): DesignLogger {
  if (!defaultLogger) {
    defaultLogger = new DesignLogger();
  }
  return defaultLogger;
}

export function initDesignLogger(config?: LoggerConfig): DesignLogger {
  defaultLogger = new DesignLogger('figma-mcp-connector', config);
  return defaultLogger;
}
