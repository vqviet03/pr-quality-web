import type { RunboxEvent } from '@prq/api';

export interface ChatMsg { id: string; role: 'user' | 'agent'; text: string; done: boolean; author?: string; changeId?: string; changeCode?: string; at: string }

/** Rebuilds the chat stream (user messages + streamed agent replies) from ordered events. */
export function chatFrom(events: RunboxEvent[]): { messages: ChatMsg[]; typing: boolean } {
  const msgs: ChatMsg[] = []; const replies = new Map<string, ChatMsg>(); let typing = false;
  for (const e of events) {
    if (e.channel !== 'chat') continue;
    const p = e.payload;
    if (e.type === 'chat.user') msgs.push({ id: p.id, role: 'user', text: p.text, done: true, author: p.author, at: e.createdAt });
    else if (e.type === 'chat.agent_typing') typing = true;
    else if (e.type === 'chat.agent_delta') {
      let r = replies.get(p.replyTo);
      if (!r) { r = { id: `r-${p.replyTo}`, role: 'agent', text: '', done: false, at: e.createdAt }; replies.set(p.replyTo, r); msgs.push(r); }
      r.text += p.text;
    } else if (e.type === 'chat.agent_done') {
      let r = replies.get(p.replyTo);
      if (!r) { r = { id: `r-${p.replyTo}`, role: 'agent', text: '', done: false, at: e.createdAt }; replies.set(p.replyTo, r); msgs.push(r); }
      r.text = p.text; r.done = true; r.changeId = p.changeId; r.changeCode = p.changeCode; typing = false;
    }
  }
  return { messages: msgs, typing };
}

export const activityLabel: Record<string, string> = {
  'agent.read_file': 'Đọc file', 'agent.create_patch': 'Tạo bản vá', 'agent.write_test': 'Ghi test', 'agent.apply_mock': 'Tạo mock', 'agent.edit_fixture': 'Chỉnh fixture',
  'agent.create_request': 'Tạo request mẫu', 'change.applied': 'Áp dụng thay đổi', 'change.reverted': 'Hoàn tác', 'scenario.rerun_started': 'Chạy lại kịch bản',
  'scenario.started': 'Bắt đầu kịch bản', 'scenario.finished': 'Kết quả kịch bản', 'user.change_created': 'Bạn tạo thay đổi',
};

export function envSummary(events: RunboxEvent[]) {
  const env = events.filter((e) => e.channel === 'env' && e.type.startsWith('env.') && e.type !== 'env.output');
  const last = env[env.length - 1];
  return { last, version: events.length ? Math.max(...events.map((e) => e.version)) : 1 };
}

export const tlabel = (iso: string) => new Date(iso).toLocaleTimeString('vi-VN', { hour12: false });
