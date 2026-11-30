export const name = 'inline-mermaid';
export const inject = ['systemPrompt'];

const GUIDANCE = [
  'DSH renders ```mermaid code fences inline in chat. For a diagram, return a valid Mermaid fence directly; no render_ui tool is needed.',
  'When color helps distinguish roles, phases, or outcomes, use Mermaid classDef and class statements inside the fence. Choose a small, meaningful palette with readable text and dark-theme contrast; do not color every node arbitrarily.',
  'Example: classDef action fill:#164e63,stroke:#22d3ee,color:#f0fdfa; classDef decision fill:#713f12,stroke:#fbbf24,color:#fffbeb; class A,B action; class C decision;',
  'Keep diagrams compact enough to fit the chat. The viewer can expand them for details.',
].join(' ');

export function apply(ctx) {
  if (typeof ctx.systemPrompt?.section !== 'function') return;
  ctx.systemPrompt.section({name:'inline-mermaid:guidance', order:435, text:() => GUIDANCE});
}
