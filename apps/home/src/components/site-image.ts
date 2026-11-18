import Imported from "next/image";
import type { default as ImageComponent } from "next/image";

function isComponent(value: unknown): value is typeof ImageComponent {
  return (typeof value === "function" || (typeof value === "object" && value !== null)) && "$$typeof" in value;
}

function resolveImage(value: unknown): typeof ImageComponent {
  if (isComponent(value)) return value;
  if (typeof value === "object" && value !== null && "default" in value) {
    return resolveImage(value.default);
  }
  return value as typeof ImageComponent;
}

// tsx wraps the CJS next/image export. Next's bundler already returns the component.
export const Image = resolveImage(Imported);
