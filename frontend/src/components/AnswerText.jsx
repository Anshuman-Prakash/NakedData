import React from "react";

// The LLM answers in light markdown: **bold**, numbered and bulleted lists.
// Building React elements (rather than injecting HTML) means model output can
// never run as markup.
function renderInline(text) {
  return text.split(/\*\*(.+?)\*\*/g).map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold text-ink">
        {part}
      </strong>
    ) : (
      part
    )
  );
}

function toBlocks(text) {
  const blocks = [];
  let list = null;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const ordered = line.match(/^\d+[.)]\s+(.*)$/);
    const bullet = line.match(/^[-*•]\s+(.*)$/);
    if (ordered || bullet) {
      const type = ordered ? "ol" : "ul";
      if (!list || list.type !== type) {
        list = { type, items: [] };
        blocks.push(list);
      }
      list.items.push((ordered || bullet)[1]);
      continue;
    }
    list = null;
    if (line) blocks.push({ type: "p", text: line });
  }
  return blocks;
}

export default function AnswerText({ text }) {
  return (
    <div className="space-y-2 text-[15px] leading-relaxed text-ink/90">
      {toBlocks(text).map((block, i) => {
        if (block.type === "p") return <p key={i}>{renderInline(block.text)}</p>;
        const List = block.type;
        return (
          <List key={i} className={`space-y-0.5 pl-5 ${block.type === "ol" ? "list-decimal" : "list-disc"} marker:text-faint`}>
            {block.items.map((item, j) => (
              <li key={j} className="pl-1">
                {renderInline(item)}
              </li>
            ))}
          </List>
        );
      })}
    </div>
  );
}
