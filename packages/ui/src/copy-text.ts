export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard) {
      await Promise.race([
        navigator.clipboard.writeText(text),
        new Promise<never>((_resolve, reject) => {
          setTimeout(() => reject(new Error("clipboard")), 1000);
        }),
      ]);
      return true;
    }
  } catch {
    /* The page can still copy through a selection. */
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  document.body.append(area);
  area.select();
  const copied = document.execCommand("copy");
  area.remove();
  return copied;
}
