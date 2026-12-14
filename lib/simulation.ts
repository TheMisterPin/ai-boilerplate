/**
 * Legacy simulation helpers retained only for non-AI demo delays if needed.
 * Playground inference and document indexing no longer use scripted answers.
 */
export const delay = (ms: number) =>
  new Promise<void>((done) => setTimeout(done, ms));
