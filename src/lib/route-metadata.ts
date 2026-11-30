export function brandHead(title: string, description: string) {
  return { meta: [
    { title: `${title} | Brand Mirror` },
    { name: "description", content: description },
    { property: "og:title", content: `${title} | Brand Mirror` },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] };
}