import "server-only";

import { AiError } from "./errors";
import { assertModelAllowed } from "./models";
import { getProvider } from "./providers";
import type {
  CompletionRequest,
  CompletionResult,
  StreamEvent,
} from "./types";

function assertRequest(req: CompletionRequest) {
  try {
    assertModelAllowed(req.provider, req.model);
  } catch (error) {
    throw new AiError({
      code: "invalid_request",
      message:
        error instanceof Error
          ? error.message
          : `Model "${req.model}" is not allowed.`,
      provider: req.provider,
    });
  }
  if (!req.messages?.length) {
    throw new AiError({
      code: "invalid_request",
      message: "At least one message is required.",
      provider: req.provider,
    });
  }
}

/** Provider-agnostic AI facade used by all portfolio apps. */
export async function complete(
  req: CompletionRequest,
): Promise<CompletionResult> {
  assertRequest(req);
  return getProvider(req.provider).complete(req);
}

export async function* stream(
  req: CompletionRequest,
): AsyncGenerator<StreamEvent> {
  assertRequest(req);
  yield* getProvider(req.provider).stream({ ...req, stream: true });
}
