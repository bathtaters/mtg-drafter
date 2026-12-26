type ShareResult = "copy" | "share" | "error" | "unavailable";

const mobileAgentRegex = /android|iPad|iPhone|iPod/i;
export const isMobileDevice = () => {
  const userAgent: string =
    navigator.userAgent || navigator.vendor || (window as any).opera;
  return mobileAgentRegex.test(userAgent);
};

export const canShare = () =>
  typeof window === "undefined"
    ? false
    : Boolean(window.navigator.share || window.navigator.clipboard?.writeText);

/** Copy text, optionally with an HTML version: spreadsheets read the HTML, text editors the plain text */
export async function copyRichText(
  text: string,
  html?: string,
): Promise<"copy" | "error" | "unavailable"> {
  const clipboard = window.navigator.clipboard;
  try {
    if (html && clipboard?.write && typeof ClipboardItem !== "undefined")
      // (Built synchronously, so Safari still counts it as part of the click)
      await clipboard.write([
        new ClipboardItem({
          "text/plain": new Blob([text], { type: "text/plain" }),
          "text/html": new Blob([html], { type: "text/html" }),
        }),
      ]);
    else if (clipboard?.writeText) await clipboard.writeText(text);
    else return "unavailable";
    return "copy";
  } catch {
    return "error";
  }
}

export default async function browserShare(
  text: string,
  url: string,
  title: string,
): Promise<ShareResult> {
  if (
    window.navigator.share &&
    (isMobileDevice() || !window.navigator.clipboard?.writeText)
  )
    return window.navigator
      .share({ title, url, text })
      .catch(() => true)
      .then((isErr) => (isErr ? "error" : "share"));
  else if (window.navigator.clipboard?.writeText)
    return window.navigator.clipboard.writeText(url).then(() => "copy");

  return "unavailable";
}
