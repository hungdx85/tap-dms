import "client-only";

// Never carry a previous dealer's rendered page across an identity transition.
export function leavePortal(destination:string,notify=false){
  document.documentElement.dataset.sessionChange="";
  if(notify){
    const channel=new BroadcastChannel("tap-dealer");
    channel.postMessage("reload");
    channel.close();
  }
  location.replace(destination);
}
