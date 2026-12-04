import { Avatar } from '@mui/material';
import { useApi } from '@prq/api';
import { agentIdentities } from './agent-identities';
import SmartToy from '@mui/icons-material/SmartToy';
import Search from '@mui/icons-material/Search';
import Shield from '@mui/icons-material/Shield';
import Build from '@mui/icons-material/Build';
import Explore from '@mui/icons-material/Explore';
import Science from '@mui/icons-material/Science';
import Visibility from '@mui/icons-material/Visibility';
import MapIcon from '@mui/icons-material/Map';
import Chat from '@mui/icons-material/Chat';
import MenuBook from '@mui/icons-material/MenuBook';
import Bolt from '@mui/icons-material/Bolt';
import BugReport from '@mui/icons-material/BugReport';
import TaskAlt from '@mui/icons-material/TaskAlt';
import Terminal from '@mui/icons-material/Terminal';

export const AVATAR_ICONS: Record<string, typeof SmartToy> = {
  robot: SmartToy, magnifier: Search, shield: Shield, wrench: Build, compass: Explore, flask: Science, eye: Visibility,
  map: MapIcon, chat: Chat, book: MenuBook, bolt: Bolt, bug: BugReport, check: TaskAlt, terminal: Terminal,
};

export type AgentProfile = { role: string; name: string; avatar: string; enabled: boolean };

/** The organization's agents with the names and avatars its managers gave them (cached for a few minutes). */
export function useAgents() {
  return useApi<AgentProfile[]>('/v1/agents', { staleTime: 5 * 60_000, retry: false });
}

/** An agent's avatar: the app's drawing of an agent ("preset:{role}"), a preset icon ("preset:key") or an uploaded image (data URL). */
export function AgentAvatar({ avatar, name, size = 40 }: { avatar?: string | null; name: string; size?: number }) {
  const key = avatar?.replace('preset:', '') ?? '';
  const drawn = (agentIdentities as Record<string, { image: string }>)[key]?.image;
  if (avatar?.startsWith('data:image/') || drawn)
    return <Avatar src={drawn ?? avatar!} alt={name} sx={{ width: size, height: size, bgcolor: 'action.hover', '& img': { objectFit: drawn ? 'contain' : 'cover' } }} />;
  const Icon = AVATAR_ICONS[key] ?? SmartToy;
  return (
    <Avatar alt={name} sx={{ width: size, height: size, bgcolor: 'primary.main', color: 'primary.contrastText' }}>
      <Icon sx={{ fontSize: size * 0.55 }} />
    </Avatar>
  );
}
