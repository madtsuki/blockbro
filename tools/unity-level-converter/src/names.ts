/** Splits a Unity scene name at its capitals: "DarkForest" → ["Dark", "Forest"]. */
function words(sceneName: string): string[] {
  return sceneName.match(/[A-Z]+(?![a-z])|[A-Z]?[a-z]+|\d+/g) ?? [sceneName];
}

/** The level id: the scene name in lower snake case ("DarkForest" → "dark_forest"). */
export function levelId(sceneName: string): string {
  return words(sceneName)
    .map((word) => word.toLowerCase())
    .join("_");
}

/** The display name: the scene name with spaces between its words ("TheEnd" → "The End"). */
export function displayName(sceneName: string): string {
  return words(sceneName).join(" ");
}
