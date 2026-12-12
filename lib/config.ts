import {
  LayoutDashboard,
  Sparkles,
  BookOpen,
  MessagesSquare,
  Blocks,
  Settings2,
} from "lucide-react";
export const product = {
  name: "Resolve AI",
  description:
    "Interactive demo workspace for AI customer support, conversations and knowledge management.",
  accent: "#245af5",
  darkAccent: "#81a4ff",
  logo: "/mark.svg",
};
export const navigation = [
  ["Overview", LayoutDashboard],
  ["AI Playground", Sparkles],
  ["Knowledge Base", BookOpen],
  ["Conversations", MessagesSquare],
  ["Integrations", Blocks],
  ["Settings", Settings2],
] as const;
export type Page = (typeof navigation)[number][0];
export type Navigate = (page: Page, id?: number) => void;
