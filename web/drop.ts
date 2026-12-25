const KEPT = "dropped";
const MOST = 40_000;

export function drops(word: () => string, take: (file: File) => unknown) {
  const sign = document.createElement("div");
  const said = document.createElement("p");
  sign.className = "here";
  sign.setAttribute("popover", "manual");
  sign.append(said);
  document.body.append(sign);
  let timer = 0;
  const hide = () => {
    clearTimeout(timer);
    if (!sign.classList.contains("on")) return;
    sign.classList.remove("on");
    sign.hidePopover?.();
  };
  const files = (e: DragEvent) => {
    if (!e.dataTransfer?.types.includes("Files")) return false;
    e.preventDefault();
    return true;
  };
  const over = (e: DragEvent) => {
    if (!files(e)) return;
    e.dataTransfer!.dropEffect = "copy";
    clearTimeout(timer);
    timer = window.setTimeout(hide, 600);
    if (sign.classList.contains("on")) return;
    said.textContent = word();
    sign.classList.add("on");
    sign.showPopover?.();
  };
  addEventListener("dragenter", over);
  addEventListener("dragover", over);
  addEventListener("drop", (e) => {
    if (!files(e)) return;
    hide();
    const file = e.dataTransfer!.files[0];
    if (file) void take(file);
  });
  addEventListener("dragstart", (e) => {
    if (e.target instanceof HTMLImageElement) e.preventDefault();
  });
}

export async function send(file: File) {
  const text = await file.slice(0, MOST).text().catch(() => "");
  try {
    sessionStorage.setItem(KEPT, JSON.stringify([file.size, text]));
  } finally {
    location.href = "/";
  }
}

export function sent(): [size: number, text: string] | null {
  try {
    const kept = sessionStorage.getItem(KEPT);
    sessionStorage.removeItem(KEPT);
    return kept ? (JSON.parse(kept) as [number, string]) : null;
  } catch {
    return null;
  }
}
