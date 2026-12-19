import { Brand } from "@/components/brand";
import { company } from "@/lib/company";
import LoginForm from "./form";

export const metadata = { title: "Đăng nhập | TAP DMS – Dealer Management System" };

function LoginBrand() {
  return <div>
    <Brand/>
    <p lang="en" className="mt-1 ml-[47px] text-sm">Dealer Management System</p>
  </div>;
}

function DistributionArt() {
  return (
    <svg className="distribution" viewBox="0 0 600 340" aria-hidden="true">
      <defs>
        <pattern id="grid" width="96" height="48" patternUnits="userSpaceOnUse">
          <path d="M0 0 96 48M0 48 96 0" stroke="#73aeff" opacity=".17" fill="none"/>
        </pattern>
        <linearGradient id="face" x2="1" y2="1">
          <stop stopColor="#3479ff"/><stop offset="1" stopColor="#1642bb"/>
        </linearGradient>
        <g id="box" stroke="#96caff" strokeLinejoin="round" strokeWidth="1">
          <path d="M0 0 67 34 67 108 0 74Z" fill="url(#face)"/>
          <path d="M67 34 134 0 134 74 67 108Z" fill="#153ba1"/>
          <path d="M0 0 67 -34 134 0 67 34Z" fill="#639dff"/>
          <path d="m26 -13 67 34v24l14 -7V14L40 -20Z" fill="#c5e6ff" stroke="none"/>
          <path d="m10 48 23 12m-23 -5 14 7" strokeWidth="3"/>
        </g>
      </defs>
      <rect width="600" height="340" fill="url(#grid)"/>
      <path d="m0 128 115 57 192-96 158 79 135-68M105 340l145-72m182-36 169 85" fill="none" stroke="#73e3fc" strokeWidth="2" strokeDasharray="6 6"/>
      <path d="M130 205 312 114 494 205 312 296Z" fill="#112d73" stroke="#649bff" strokeWidth="2"/>
      <path d="M130 214 312 305 494 214" fill="none" stroke="#3876ff" strokeWidth="3"/>
      <use href="#box" x="245" y="96"/>
      <use href="#box" x="173" y="132"/>
      <use href="#box" x="317" y="132"/>
      <use href="#box" x="245" y="168"/>
      <use href="#box" x="245" y="57"/>
      {[ [83,169], [503,149], [176,305], [540,286] ].map(([x,y]) =>
        <g key={x}><circle cx={x} cy={y} r="12" fill="#55caff" opacity=".22"/><circle cx={x} cy={y} r="5" fill="#8bfaff"/></g>)}
    </svg>
  );
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  return <main className="login">
    <section className="intro">
      <LoginBrand/>
      <div className="pitch">
        <h1>Quản lý đại lý<br/><span>và đơn hàng</span></h1>
        <p>Tra cứu sản phẩm, kiểm tra tồn kho và theo dõi đơn hàng của từng đại lý.</p>
      </div>
      <DistributionArt/>
      <small>{company.name}<br/>{company.address}<br/>Điện thoại: {company.phone}</small>
    </section>
    <section className="login-panel">
      <div className="w-full max-w-[384px]">
        <div className="mobile-brand"><LoginBrand/></div>
        <p className="mb-3 text-sm font-semibold text-blue-700">Cổng nội bộ</p>
        <h2 className="text-3xl font-bold tracking-tight">Đăng nhập</h2>
        <p className="mt-2 mb-8 text-[15px] text-slate-500">Sử dụng tài khoản do Thiên An Phú cấp.</p>
        <LoginForm denied={Boolean((await searchParams).denied)}/>
      </div>
    </section>
  </main>;
}
