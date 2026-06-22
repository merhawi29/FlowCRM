import "server-only";

export class AiError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "AiError";
  }
}

export class AiConfigError extends AiError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "AiConfigError";
  }
}

export class AiDisabledError extends AiError {
  constructor(message = "AI features are disabled.") {
    super(message);
    this.name = "AiDisabledError";
  }
}

export class AiRequestError extends AiError {
  readonly statusCode?: number;
  readonly retryable: boolean;

  constructor(
    message: string,
    options?: ErrorOptions & { statusCode?: number; retryable?: boolean },
  ) {
    super(message, options);
    this.name = "AiRequestError";
    this.statusCode = options?.statusCode;
    this.retryable = options?.retryable ?? false;
  }
}

export class AiTimeoutError extends AiRequestError {
  constructor(timeoutMs: number) {
    super(`Gemini request timed out after ${timeoutMs}ms.`, { retryable: true });
    this.name = "AiTimeoutError";
  }
}
