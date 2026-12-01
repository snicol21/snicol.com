export type ListCardMode = "cards" | "scroll";

export type ListCardOptions = {
  readonly titleField: string;
  readonly canDelete: boolean;
  readonly grouped?: boolean;
};

export function enhanceListCards(root: HTMLElement, options: ListCardOptions): ListCardMode;
