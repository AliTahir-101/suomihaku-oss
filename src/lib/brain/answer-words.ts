import type { Root, RootContent } from "hast";

/** Split rendered text, not Markdown syntax: links, emphasis and tables stay intact. */
export function rehypeAnswerWords() {
  return (tree: Root) => {
    let index = 0;
    function walk(parent: { children: RootContent[] }) {
      parent.children = parent.children.flatMap((node): RootContent[] => {
        if (node.type === "element") { walk(node); return [node]; }
        if (node.type !== "text") return [node];
        return (node.value.match(/\s+|\S+\s*/gu) ?? []).map((value): RootContent =>
          value.trim() ? {
            type: "element", tagName: "span",
            properties: { className: ["brain-answer-word"], style: `--word-index:${index++}` },
            children: [{ type: "text", value }],
          } : { type: "text", value },
        );
      });
    }
    walk(tree);
  };
}
