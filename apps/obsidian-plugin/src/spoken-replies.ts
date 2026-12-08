/**
 * Playback only: the transcript and AI session keep running and this never
 * enables the microphone. All Talk to Vault providers share the device setting.
 */
const KEY = "fjg-talk-to-vault:speak-replies";
const EVENT = "fjg-talk-to-vault:speak-replies-changed";
export function mountSpokenReplies(button: HTMLButtonElement, audio: HTMLAudioElement, nativeControls: boolean, onSilent: () => void = () => {}): () => void {
  const win = audio.ownerDocument?.defaultView;
  let enabled = true;
  try { enabled = win?.localStorage.getItem(KEY) !== "off"; } catch { /* Storage may be disabled. */ }
  const paint = (next: boolean) => {
    enabled = next;
    audio.muted = !next;
    audio.defaultMuted = !next;
    audio.hidden = !next;
    audio.controls = next && nativeControls;
    button.setText(next ? "Speak replies: On" : "Speak replies: Off");
    button.setAttribute("aria-pressed", String(next));
    if (!next) onSilent();
  };
  const update = (event: Event) => {
    const next = (event as CustomEvent<boolean>).detail;
    if (typeof next === "boolean") paint(next);
  };
  win?.addEventListener(EVENT, update);
  paint(enabled);
  button.addEventListener("click", () => {
    const next = !enabled;
    paint(next);
    try { win?.localStorage.setItem(KEY, next ? "on" : "off"); } catch { /* Retain the choice for this chat. */ }
    if (win && typeof CustomEvent !== "undefined") win.dispatchEvent(new CustomEvent(EVENT, { detail: next }));
    if (next && audio.srcObject) void audio.play().catch(() => {});
  });
  return () => win?.removeEventListener(EVENT, update);
}
