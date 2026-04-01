// 登录页 layout：不继承 (main)/layout.tsx，所以没有 Header/Footer
// 这里只透传 children，页面内部自己控制全屏居中样式
export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
