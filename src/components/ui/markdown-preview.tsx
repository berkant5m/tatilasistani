/**
 * Read-only, syntax-coloured preview of a Markdown file with YAML front matter
 * (traveler.md, trip.md). Meant for dark surfaces.
 */
function FrontMatterLine({ line }: { line: string }) {
  const kv = /^(\s*)([\w-]+)(:)(.*)$/.exec(line);
  if (kv) {
    const [, indent, key, colon, rest] = kv;
    const value = rest.trim();
    return (
      <>
        {indent}
        <span className="text-violet">{key}</span>
        <span className="text-white/40">{colon}</span>
        {value && <span className={/^\d/.test(value) ? " text-lime" : " text-white/85"}> {value}</span>}
      </>
    );
  }
  const item = /^(\s*)(- )(.*)$/.exec(line);
  if (item) {
    return (
      <>
        {item[1]}
        <span className="text-white/35">{item[2]}</span>
        <span className="text-white/85">{item[3]}</span>
      </>
    );
  }
  return <span className="text-white/70">{line}</span>;
}

export function MarkdownPreview({ source }: { source: string }) {
  let fence = 0;
  return (
    <code className="block">
      {source.trimEnd().split("\n").map((line, i) => {
        const isFence = line.trim() === "---";
        if (isFence) fence++;
        const inFront = fence === 1 && !isFence;
        return (
          <span key={i} className="flex gap-4">
            <span className="w-5 shrink-0 select-none text-right text-white/20">{i + 1}</span>
            <span className="min-w-0 whitespace-pre-wrap break-words">
              {isFence ? (
                <span className="text-white/30">---</span>
              ) : inFront ? (
                <FrontMatterLine line={line} />
              ) : line.startsWith("#") ? (
                <span className="font-semibold text-white">{line}</span>
              ) : (
                <span className="text-white/65">{line}</span>
              )}
            </span>
          </span>
        );
      })}
    </code>
  );
}
