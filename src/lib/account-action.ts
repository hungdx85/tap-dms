import "client-only";

export async function accountAction(action:string, version?:string, body:object={}) {
  if (version && !window.confirm("Thao tác này sẽ tải lại tất cả thẻ TAP DMS. Hãy lưu các thay đổi trước khi tiếp tục. Bạn có muốn tiếp tục?")) return;
  const send = async () => {
    const res = await fetch("/auth/"+action,{
      method:"POST", cache:"no-store", body:JSON.stringify(body),
      headers:{"Content-Type":"application/json","x-tap-version":version??""},
    });
    if (!res.ok && !res.headers.has("x-tap-expired")) {
      return (await res.json()).message || "Không thể cập nhật tài khoản.";
    }
    if (res.headers.has("x-tap-warning")) window.alert("Đã xóa phiên tại TAP. Chưa xác nhận được việc thu hồi phiên trên Supabase.");
    document.documentElement.style.visibility="hidden";
    const channel = new BroadcastChannel("tap-accounts");
    channel.postMessage("reload");
    channel.close();
    window.location.replace(version ? window.location.pathname : "/");
  };
  return navigator.locks ? navigator.locks.request("tap-accounts",send) : send();
}
