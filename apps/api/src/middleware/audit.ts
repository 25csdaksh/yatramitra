import type { Request } from 'express';
import { AuditLog } from '../models/index.js';
import { logger } from '../config/logger.js';

export async function recordAuditLog(params: {
  req?: Request;
  actorId?: string;
  actorEmail?: string;
  actorRole?: string;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await AuditLog.create({
      actorId: params.actorId ?? params.req?.auth?.userId,
      actorEmail: params.actorEmail ?? params.req?.auth?.email,
      actorRole: params.actorRole ?? params.req?.auth?.role,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      summary: params.summary,
      metadata: params.metadata,
      ipAddress: params.req?.ip,
    });
  } catch (err) {
    logger.warn({ err, action: params.action }, 'Failed to write audit log entry');
  }
}
