import { product } from "@/lib/config";
export default function manifest() {
  return {
    name: product.name,
    short_name: product.name,
    description: product.description,
    theme_color: product.accent,
    display: "standalone",
    start_url: "/",
    icons: [{ src: product.logo, sizes: "any", type: "image/svg+xml" }],
  };
}
