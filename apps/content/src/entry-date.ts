import type { DateField } from "payload";

export function entryDateField(): DateField {
  return {
    name: "date",
    type: "date",
    admin: {
      date: { pickerAppearance: "dayOnly" },
      description: "The entry date. Use YYYY-MM-DD. snicol --date sets this on create.",
      position: "sidebar",
    },
  };
}
