const loadedImageUrls = new Set<string>();

export function isImageLoaded(url: string | null | undefined): boolean {
  return Boolean(url && loadedImageUrls.has(url));
}

export function markImageLoaded(url: string | null | undefined): void {
  if (url) {
    loadedImageUrls.add(url);
  }
}

export function isImgElementReady(node: HTMLImageElement | null): boolean {
  return Boolean(node && node.complete && node.naturalWidth > 0);
}
