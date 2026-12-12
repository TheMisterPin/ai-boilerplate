import type { DocumentRecord, Preferences, Turn } from "./demo";
export const delay = (ms: number) =>
  new Promise<void>((done) => setTimeout(done, ms));
export function respond(
  question: string,
  p: Preferences,
  docs: DocumentRecord[],
): Turn {
  if (/human|agent|manager/i.test(question))
    return {
      text: p.transfer
        ? "I’d hand this conversation to a support specialist now. This preview won’t contact anyone."
        : "Live handoff is disabled. Please use Forma’s contact form.",
    };
  if (!p.knowledge)
    return {
      text: "The knowledge base is off. I can’t verify Forma’s policies without it. Enable it in Configuration to try a sourced answer.",
    };
  const id = [
    /return|exchange|refund/i,
    /international|canada|uk\b/i,
    /ship|track|order|deliver/i,
    /address|pay|account/i,
    /wash|care|clean/i,
    /warranty|defect/i,
  ].findIndex((re) => re.test(question));
  const source = docs.find(
    (d) => d.id === [0, 5, 1, 2, 3, 4][id] && d.status === "Indexed",
  );
  if (!source)
    return {
      text: "I couldn’t find that in Forma’s demo documents. Try asking about returns, shipping, payment methods or product care.",
    };
  let text = source.body;
  if (/refund/i.test(question))
    text =
      "Refunds take 5–7 business days after our team inspects your return. We’ll issue the refund to your original payment method.";
  if (p.personality === "Concise" || /brief|concise/i.test(p.prompt))
    text = text.split(". ")[0].replace(/\.?$/, ".");
  else if (p.personality === "Friendly" && p.temperature > 0.6)
    text = "Happy to help! " + text;
  return { text, source };
}
export async function stream(
  turn: Turn,
  show: (turn: Turn) => void,
  signal: AbortSignal,
) {
  await delay(320);
  for (let i = 4; i < turn.text.length && !signal.aborted; i += 4) {
    show({ text: turn.text.slice(0, i) });
    await delay(30);
  }
  if (!signal.aborted) show(turn);
}
export async function processDocument(
  doc: DocumentRecord,
  update: (doc: DocumentRecord) => void,
) {
  if (doc.status === "Uploading") await delay(800);
  update({ ...doc, status: "Processing" });
  await delay(1650);
  try {
    const body =
      doc.file && /\.(txt|md)$/i.test(doc.name)
        ? (await doc.file.text()).slice(0, 5000)
        : doc.body;
    update({ ...doc, body, status: body.trim() ? "Indexed" : "Failed" });
  } catch {
    update({ ...doc, status: "Failed" });
  }
}
