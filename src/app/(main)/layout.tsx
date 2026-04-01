import Header from "@/components/Header";
import Footer from "@/components/Footer";

// 主站 layout：所有普通页面（首页、文章、审核等）都继承此 layout
// 登录页在 (main) 之外，不会继承 Header/Footer
export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Header />
      <main className="flex-1">
        {children}
      </main>
      <Footer />
    </>
  );
}
