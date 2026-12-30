/** Navigation entries; `labelKey` is a key in the `nav` message namespace. */
export type NavChild = {
  labelKey: string;
  href: string;
  /** Opens another site in a new tab. */
  external?: boolean;
};

export type NavItem = {
  labelKey: string;
  /** Missing on entries that only group their children. */
  href?: string;
  children?: NavChild[];
  /** Opens another site in a new tab. */
  external?: boolean;
  /** Rendered as an accent-coloured pill to stand out in the menu. */
  highlight?: boolean;
};

export const PLAY_URL = "https://play.tretu.de";

export const PLAY_NAV_ITEM: NavItem = { labelKey: "play", href: PLAY_URL, external: true, highlight: true };

export const MAP_NAV_ITEM: NavChild = {
  labelKey: "map",
  href: "/map/",
};

/** Our own games and servers. The map is a page of this site and only listed while it is reachable. */
function gamesNavItem(includeMap: boolean): NavItem {
  return {
    labelKey: "games",
    children: [
      { labelKey: "minecraft", href: "https://mc.tretu.de", external: true },
      ...(includeMap ? [MAP_NAV_ITEM] : []),
      { labelKey: "clumsyCove", href: "https://cove.tretu.de", external: true },
      { labelKey: "hollowmere", href: "https://hollowmere.tretu.de", external: true },
      { labelKey: "city", href: "https://city.tretu.de", external: true },
      { labelKey: "saga", href: "https://saga.tretu.de", external: true },
      { labelKey: "play", href: PLAY_URL, external: true },
    ],
  };
}

const NAV_BASE: NavItem[] = [
  { labelKey: "teamspeak", href: "/teamspeak/", children: [{ labelKey: "ranking", href: "/ranking/" }] },
  { labelKey: "discord", href: "/discord/" },
  { labelKey: "live", href: "/live/" },
  { labelKey: "videos", href: "/videos/" },
];

export function getNavItems(options: { includeMap: boolean }): NavItem[] {
  return [...NAV_BASE, gamesNavItem(options.includeMap), PLAY_NAV_ITEM];
}
