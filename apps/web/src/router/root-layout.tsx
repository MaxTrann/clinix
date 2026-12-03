import { Outlet } from 'react-router';
import { useAuth } from '../features/auth';
import { ChatBubble } from '../features/chat';
import { ChatbotWidget } from '../features/chatbot';
import { MyAvatarProvider } from '../shared/avatar/my-avatar-provider';
import { OfflineBanner } from '../shared/ui/offline-banner';

export function RootLayout() {
  const { status } = useAuth();
  return (
    // Ảnh đại diện của người đang đăng nhập: giữ một bản cho mọi trang và thanh bên
    <MyAvatarProvider signedIn={status === 'authenticated'}>
      <OfflineBanner />
      <Outlet />
      {/* Bong bóng Tin nhắn (khung chat thu nhỏ): gắn một lần ở đây như khung Trợ lý AI; tự ẩn theo vai và trang */}
      <ChatBubble />
      {/* Khung chat Trợ lý AI (chatbot F1): gắn một lần ở đây nên giữ được lịch sử khi đổi trang; tự ẩn theo vai và trang */}
      <ChatbotWidget />
    </MyAvatarProvider>
  );
}
