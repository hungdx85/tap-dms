export const money=(n:number)=>n.toLocaleString("vi-VN")+" ₫";
export const date=(iso:string)=>iso.slice(0,10).split("-").reverse().join("/");
export const today=(plus=0)=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Ho_Chi_Minh"}).format(new Date(Date.now()+plus*86400000));
export const scopes:Record<string,string>={standard:"Bán sỉ",dealer_group:"Nhóm đại lý",dealer:"Đại lý"};
export const payments:Record<string,string>={bank_transfer:"Chuyển khoản",cash:"Tiền mặt",credit:"Trả chậm",cod:"Thu hộ (COD)"};
export const statuses:Record<string,string>={
  pending_sales:"Chờ nhân viên xác nhận",draft:"Nháp",sent:"Đã gửi",accepted:"Đã chấp nhận",rejected:"Đã từ chối",expired:"Hết hạn",
  converted:"Đã chuyển thành đơn hàng",cancelled:"Đã hủy",pending_price_approval:"Chờ duyệt giá",
  confirmed:"Đã xác nhận",processing:"Đang xử lý",shipping:"Đang giao",completed:"Đã hoàn tất",
  approved:"Đã duyệt",pending:"Chờ duyệt",superseded:"Hết hiệu lực",active:"Có hiệu lực",inactive:"Tạm ngừng",future:"Sắp áp dụng"
};
// VND rounded per line. Use scaled integers in the browser, numeric in PostgreSQL.
export function amounts(price:number,quantity:number,rate:number){
  const net=BigInt(Math.trunc(price))*BigInt(Math.trunc(quantity));
  const vat=(net*BigInt(Math.round(rate*100))+BigInt(5000))/BigInt(10000);
  return {net:Number(net),vat:Number(vat),total:Number(net+vat)};
}
