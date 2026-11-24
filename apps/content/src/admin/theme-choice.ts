export type SitePreference = "system" | "light" | "dark";
export type PayloadChoice = "auto" | "light" | "dark";

export function sitePreferenceFromStored(stored: string | null): SitePreference {
  if (stored === "light" || stored === "dark" || stored === "system") return stored;
  return "system";
}

export function payloadChoiceForPreference(preference: SitePreference): PayloadChoice {
  if (preference === "system") return "auto";
  return preference;
}

export function preferenceForPayloadChoice(choice: PayloadChoice): SitePreference {
  if (choice === "auto") return "system";
  return choice;
}
