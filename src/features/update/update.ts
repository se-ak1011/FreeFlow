export interface Release { app: string; made_at: string; link: string; news: string }

/** Whether there is something newer than what is on this phone. A build notes when it was made, always a little after it was started. */
export const isNewer = (release: Pick<Release, 'made_at'> | undefined, built: string | null | undefined) => Boolean(release && built && Date.parse(release.made_at) > Date.parse(built));
