"use client";

import { usePathname } from "next/navigation";

export function NavigationFeedback() {
  return <div className="nav-feedback" role="status" aria-live="polite" aria-atomic="true">
    <div className="nav-progress" aria-hidden="true"/>
    <div className="nav-mask">
      <div><i aria-hidden="true"/>Đang tải dữ liệu...</div>
    </div>
  </div>;
}

function Lines({count=3}:{count?:number}) {
  return <div className="sk-lines">
    {Array.from({length:count},(_,i)=><i key={i}/>)}
  </div>;
}

export function NavigationSkeleton(){
  const path=usePathname();
  const grid=path==="/portal"||path==="/portal/san-pham";
  const detail=path.startsWith("/portal/san-pham/");
  const form=detail||path==="/portal/tai-khoan"||path==="/portal/dat-hang";
  return <div className="nav-skeleton" aria-busy="true" aria-label="Đang tải dữ liệu...">
    <div aria-hidden="true">
      <i className="sk-title"/>
      {path==="/"?<>
        <div className="metrics">
          {[1,2,3,4].map(n=><div className="sk-card" key={n}><Lines count={2}/></div>)}
        </div>
        <div className="reports">
          <div className="sk-card"><i className="sk-chart"/></div>
          <div className="sk-card"><Lines count={6}/></div>
        </div>
      </>:grid?<>
        <i className="sk-search"/>
        <div className="shelf">{[1,2,3,4].map(n=>
          <div className="sk-card" key={n}><i className="sk-photo"/><Lines/></div>)}
        </div>
      </>:form?<div className="sk-card sk-form">
        {detail?<i className="sk-photo"/>:<Lines count={4}/>}
        <Lines count={4}/>
      </div>:<div className="sk-card">
        <i className="sk-search"/>
        {[1,2,3,4,5,6,7].map(n=><div className="sk-row" key={n}><i/><i/><i/><i/></div>)}
      </div>}
    </div>
  </div>;
}
