import { api } from './mockServer';
import { keys } from './keys';
import { useQuery } from './query';

export const useOverview = () => useQuery(keys.overview, api.overview);
export const useConnections = () => useQuery(keys.connections, api.connections);
export const useGroups = () => useQuery(keys.groups, api.groups);
export const useGroup = (id: string) => useQuery(keys.group(id), () => api.group(id));
export const useNotifications = () => useQuery(keys.notifications, api.notifications);
export const useInvite = () => useQuery(keys.invite, api.myInvite);
export const usePrivacy = () => useQuery(keys.privacy, api.getPrivacy);
export const usePrefs = () => useQuery(keys.prefs, api.getPrefs);
export const useMe = () => useQuery(keys.me, api.me);
