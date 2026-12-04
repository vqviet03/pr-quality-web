import { Avatar } from '@mui/material';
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

/** An agent's avatar: one of the preset icons ("preset:key") or an uploaded image (data URL). */
export function AgentAvatar({ avatar, name, size = 40 }: { avatar?: string | null; name: string; size?: number }) {
  if (avatar?.startsWith('data:image/')) return <Avatar src={avatar} alt={name} sx={{ width: size, height: size }} />;
  const Icon = AVATAR_ICONS[avatar?.replace('preset:', '') ?? ''] ?? SmartToy;
  return (
    <Avatar alt={name} sx={{ width: size, height: size, bgcolor: 'primary.main', color: 'primary.contrastText' }}>
      <Icon sx={{ fontSize: size * 0.55 }} />
    </Avatar>
  );
}
