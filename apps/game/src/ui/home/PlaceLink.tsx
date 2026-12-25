import type { ComponentProps } from "react";

/**
 * A link to another place in the café. A plain click goes there without loading the page again;
 * with Ctrl, Shift or the like the browser opens it in a new tab or window, as for any link.
 */
export function PlaceLink({
  href,
  onOpen,
  children,
  ...link
}: ComponentProps<"a"> & { href: string; onOpen: () => void }) {
  return (
    <a
      {...link}
      href={href}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
          return;
        }
        event.preventDefault();
        onOpen();
      }}
    >
      {children}
    </a>
  );
}
