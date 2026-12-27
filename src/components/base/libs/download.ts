/** Clear downloaded file from memory after this many milliseconds. */
const RELEASE_DELAY_MS = 10_000;

export default function downloadTextFile(
  filename: string,
  text: string,
  ext = ".txt",
) {
  const element = document.createElement("a");
  const file = new Blob([text], { type: "text/plain" });
  const url = URL.createObjectURL(file);

  element.href = url;
  element.download = `${filename}${ext}`;

  document.body.appendChild(element);
  element.click();

  // Clean up
  element.remove();
  setTimeout(() => URL.revokeObjectURL(url), RELEASE_DELAY_MS);
}
