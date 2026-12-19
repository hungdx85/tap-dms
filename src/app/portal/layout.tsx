import "./portal.css";
export const metadata={title:"Cổng đại lý · TAP DMS – Dealer Management System"};
export default function Layout({children}:{children:React.ReactNode}){
  return <div className="portal">{children}</div>;
}
