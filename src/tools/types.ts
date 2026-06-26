export interface ToolContext {
  /** Open the Pro upgrade modal. */
  requestUpgrade: () => void;
  /** Whether the output stamp should be added (free) or omitted (pro). */
  addStamp: boolean;
}

export interface ToolDef {
  id: string;
  name: string;
  tagline: string;
  /** Inline SVG path/markup for the icon (inside a 24x24 viewBox). */
  icon: string;
  pro: boolean;
  /** Render the tool's UI into a container element. */
  render: (root: HTMLElement, ctx: ToolContext) => void;
}
