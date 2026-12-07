export function fileSlug(name: string, fallback: string) {
  return name.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || fallback;
}

export function downloadJson(fileName: string, value: unknown) {
  const content = JSON.stringify(value, null, 2);
  const url = URL.createObjectURL(new Blob([content + "\n"], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  try {
    link.click();
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
