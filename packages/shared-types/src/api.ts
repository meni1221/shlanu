// API envelopes and the audit trail.

export interface ApiResponse<T> {
  data: T;
  meta?: {
    page: number;
    perPage: number;
    total: number;
  };
}

export interface ApiError {
  error: {
    code: string;
    message: string;
    details?: Record<string, string[]>;
  };
}

export interface AuditLog {
  id: string;
  familyId: string;
  actorUserId: string;
  action: string;
  entityType: string;
  entityId: string;
  safeMetadata?: Record<string, unknown>;
  createdAt: string;
}
