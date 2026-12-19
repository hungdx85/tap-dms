import "client-only";

export async function accountAction(action:string, version?:string, body:object={}) {
  if (version && !window.confirm("Tất cả các thẻ TAP DMS sẽ tải lại. Bạn có thể mất các thay đổi chưa lưu. Bạn có muốn tiếp tục không?")) return;
  const send = async () => {
    const res = await fetch("/auth/"+action,{
      method:"POST", cache:"no-store", body:JSON.stringify(body),
      headers:{"Content-Type":"application/json","x-tap-version":version??""},
    });
    if (!res.ok && !res.headers.has("x-tap-expired")) {
      return (await res.json()).message || "Không thể cập nhật tài khoản.";
    }
    if (res.headers.has("x-tap-warning")) window.alert("Bạn đã đăng xuất khỏi TAP DMS. Chưa thể xác nhận việc kết thúc phiên đăng nhập trên Supabase.");
    document.documentElement.dataset.sessionChange="";
    const channel = new BroadcastChannel("tap-accounts");
    channel.postMessage("reload");
    channel.close();
    window.location.replace(version ? window.location.pathname : "/");
  };
  return navigator.locks ? navigator.locks.request("tap-accounts",send) : send();
}
