// These public directory indexes use slashless page URLs and keep their assets in the existing directories.
export function standalonePagePath(pathname: string): string | undefined {
  return /^\/work\/(?:bot|sound-youve-been-wearing)(?=\/*$|\/(?:index|index\.html)$|\.html$)/.exec(pathname)?.[0];
}
