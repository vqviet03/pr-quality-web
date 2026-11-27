import { Link as RouterLink } from 'react-router-dom';
import { EmptyState, GlassButton } from '@prq/ui';

export function NotFound() {
  return <EmptyState title="Không tìm thấy trang" description="Đường dẫn không tồn tại hoặc đã đổi." action={<GlassButton component={RouterLink as any} to="/">Về tổng quan</GlassButton>} />;
}
