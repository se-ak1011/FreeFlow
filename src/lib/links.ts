/** Where a link leads, without the rest of the address. */
export const site = (link: string) => link.split('/')[2]?.replace('www.', '') ?? link;
