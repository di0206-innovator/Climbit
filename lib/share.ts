import type { ShareCaption } from './validation/ai';

/** Caption used when the AI caption is unavailable (signed out, offline, or an API error). */
export function buildFallbackCaption(persona: string, topActionTitle: string): ShareCaption {
  return {
    caption: `I just calculated my carbon footprint on Climbit! My persona is "${persona}", and my single best next action is to "${topActionTitle}". Check your carbon footprint and get ranked actions at Climbit!`,
    hashtags: ['#sustainability', '#climateaction', '#climbit'],
  };
}

/** Splits text into at most maxLines lines that fit maxWidth, ending with an ellipsis if cut. */
export function wrapText(
  text: string,
  maxWidth: number,
  maxLines: number,
  measure: (value: string) => number,
): string[] {
  const clip = (value: string) => {
    if (measure(value) <= maxWidth) return value;
    let cut = value;
    while (cut && measure(`${cut}…`) > maxWidth) cut = cut.slice(0, -1);
    return `${cut.trimEnd()}…`;
  };

  const lines: string[] = [];
  let current = '';
  const words = text.split(/\s+/).filter(Boolean);
  for (let i = 0; i < words.length; i++) {
    const candidate = current ? `${current} ${words[i]}` : words[i];
    if (!current || measure(candidate) <= maxWidth) {
      current = candidate;
    } else if (lines.length === maxLines - 1) {
      return [...lines, clip([current, ...words.slice(i)].join(' '))];
    } else {
      lines.push(clip(current));
      current = words[i];
    }
  }
  return current ? [...lines, clip(current)] : lines;
}
