import {
  DEFAULT_PROVIDER,
  defaultModelLabel,
  providersForUi,
  PROVIDER_MODELS,
} from "@/lib/ai/models";

export interface DocumentRecord {
  id: number;
  /** Server-side document id when synced. */
  serverId?: string;
  name: string;
  size: string;
  date: string;
  status: "Indexed" | "Processing" | "Uploading" | "Failed";
  body: string;
  error?: string;
  file?: File;
}

export interface Conversation {
  id: number;
  name: string;
  topic: string;
  time: string;
  escalated: boolean;
  history: string[];
  city: string;
}

export interface Turn {
  text: string;
  user?: boolean;
  /** @deprecated Prefer `sources` — kept for sample inbox turns. */
  source?: DocumentRecord;
  sources?: DocumentRecord[];
  error?: boolean;
  unsupported?: boolean;
}

export type IntegrationKind = "provider" | "webhook" | "simulated";

export interface Integration {
  name: string;
  description: string;
  connected: boolean;
  scope: string;
  kind: IntegrationKind;
  /** available = can be wired; configured = env present; simulated = UI-only */
  status: "available" | "configured" | "simulated";
}

export interface Preferences {
  name: string;
  personality: string;
  provider: string;
  model: string;
  prompt: string;
  temperature: number;
  knowledge: boolean;
  transfer: boolean;
  greeting: string;
  color: string;
}

export const providers: Record<string, string[]> = providersForUi();

export const defaults: Preferences = {
  name: "Nova",
  personality: "Friendly",
  provider: PROVIDER_MODELS[DEFAULT_PROVIDER].label,
  model: defaultModelLabel(DEFAULT_PROVIDER),
  prompt:
    "You are Nova, the customer support assistant for Forma. Answer clearly using our knowledge base. Never invent order details.",
  temperature: 0.4,
  knowledge: true,
  transfer: true,
  greeting: "Hi! How can I help you today?",
  color: "#245af5",
};

export const documents: DocumentRecord[] = [
  [
    "Returns & Exchanges.pdf",
    "248 KB",
    "Forma accepts returns within 30 days of delivery. Items must be unused, with tags and original packaging. Start a return from My Orders to get a prepaid label. Refunds take 5–7 business days after inspection.",
  ],
  [
    "Shipping Policy.pdf",
    "182 KB",
    "Standard US shipping takes 3–5 business days and is free on orders over $75. Express delivery takes 1–2 business days. Your tracking link arrives by email when your order ships.",
  ],
  [
    "Customer FAQs.txt",
    "32 KB",
    "Sign in and open Account → Addresses to change your default address. For existing orders, contact our team before dispatch. We accept Visa, Mastercard and PayPal.",
  ],
  [
    "Product Care Guide.pdf",
    "1.2 MB",
    "Spot clean canvas with mild soap and cold water. Air dry away from direct sunlight. Do not machine wash leather or coated fabrics.",
  ],
  [
    "Warranty Terms.md",
    "16 KB",
    "All Forma bags include a two-year warranty against manufacturing defects. Contact support with a photo and your receipt.",
  ],
  [
    "International Shipping.pdf",
    "126 KB",
    "Forma ships to Canada and the UK in 7–12 business days. Local import fees may apply.",
  ],
].map(([name, size, body], id) => ({
  id,
  serverId: `seed-${id}`,
  name,
  size,
  body,
  date: `Nov ${29 - id}, 2026`,
  status: "Indexed" as const,
}));

export const conversations: Conversation[] = [
  {
    id: 47,
    name: "Sarah Johnson",
    topic: "What’s your return policy?",
    time: "2 min ago",
    city: "Austin, TX",
    escalated: false,
    history: [
      "What’s your return policy?",
      documents[0].body,
      "Thanks, that helps!",
    ],
  },
  {
    id: 11,
    name: "James Wilson",
    topic: "Where is my order #4829?",
    time: "8 min ago",
    city: "Seattle, WA",
    escalated: false,
    history: [
      "Where is my order #4829?",
      "Your order shipped on Tuesday. Open My Orders → Track package to view the latest delivery estimate.",
      "Found it, thank you.",
    ],
  },
  {
    id: 44,
    name: "Emily Chen",
    topic: "I need to change my shipping address",
    time: "14 min ago",
    city: "Brooklyn, NY",
    escalated: true,
    history: [
      "I need to change my shipping address",
      "Is this for an existing order?",
      "Yes, order #4938.",
      "I’ve passed this to our shipping team for review before dispatch.",
    ],
  },
  {
    id: 52,
    name: "Michael Davis",
    topic: "Do you offer international shipping?",
    city: "London, UK",
    time: "21 min ago",
    escalated: false,
    history: ["Do you offer international shipping?", documents[5].body],
  },
  {
    id: 32,
    name: "Olivia Taylor",
    topic: "How do I clean my canvas tote?",
    city: "Denver, CO",
    time: "32 min ago",
    escalated: false,
    history: ["How do I clean my canvas tote?", documents[3].body],
  },
  {
    id: 68,
    name: "Daniel Martin",
    topic: "Duplicate charge on my card",
    city: "Portland, OR",
    time: "45 min ago",
    escalated: true,
    history: [
      "Duplicate charge on my card",
      "A billing specialist will review both charges and follow up by email.",
    ],
  },
];

export const integrations: Integration[] = [
  {
    name: "OpenAI",
    description: "Generate answers with GPT models via server-side API key.",
    connected: false,
    scope: "Playground",
    kind: "provider",
    status: "available",
  },
  {
    name: "OpenRouter",
    description: "Default multi-provider router (free models supported).",
    connected: false,
    scope: "Playground",
    kind: "provider",
    status: "available",
  },
  {
    name: "Groq",
    description: "Low-latency OpenAI-compatible inference.",
    connected: false,
    scope: "Playground",
    kind: "provider",
    status: "available",
  },
  {
    name: "Google Gemini",
    description: "Gemini models via Google Generative Language API.",
    connected: false,
    scope: "Playground",
    kind: "provider",
    status: "available",
  },
  {
    name: "NVIDIA",
    description: "NVIDIA NIM OpenAI-compatible endpoints.",
    connected: false,
    scope: "Playground",
    kind: "provider",
    status: "available",
  },
  {
    name: "Outbound Webhook",
    description:
      "POST conversation events to n8n or any HTTPS webhook (SSRF-protected).",
    connected: false,
    scope: "Playground",
    kind: "webhook",
    status: "available",
  },
  {
    name: "Slack",
    description: "Team channel escalations — not wired in this MVP.",
    connected: false,
    scope: "Conversations",
    kind: "simulated",
    status: "simulated",
  },
  {
    name: "n8n (via webhook)",
    description: "Use the Outbound Webhook integration with an n8n webhook URL.",
    connected: false,
    scope: "Entire workspace",
    kind: "simulated",
    status: "simulated",
  },
];

/** Mock analytics series — labeled as demo metrics in the Overview UI. */
export const volumes = [
  235, 292, 271, 338, 388, 320, 298, 366, 424, 391, 373, 458, 515, 437, 396,
  455, 492, 456, 534, 585, 501, 469, 523, 607, 547, 488, 554, 620, 587, 675,
];

export const suggestions = [
  "How long do refunds take?",
  "Do you ship internationally?",
  "How can I track my order?",
];
