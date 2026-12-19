import { useState } from "react";
import { Button } from "@/components/ui/button";
import { company } from "@/lib/company";
import { Badge } from "./common";
import { Totals } from "./editor";
import { approval, date, lines, readiness, lookup, money, payments, state, type DocumentRow, type Price, type Props } from "./data";

export function Detail({data,item,uid,manager,run,edit}:Props&{item:DocumentRow;edit:()=>void}){
  const [checking,setChecking]=useState(false);
  const [error,setError]=useState("");
  const quote="expires_on" in item;
  const status=state(item);
  const rows=lines(data,item);
  const requests=rows.map(i=>approval(data,i));
  const blocked=requests.some(a=>a&&a.status!=="approved");
  const source="quotation_id" in item&&data.quotes.find(q=>q.id===item.quotation_id);
  const target=quote&&data.orders.find(o=>o.quotation_id===item.id);
  const ready=readiness(data,item.id);
  function move(op:string,message:string){
    if(window.confirm(message+" cho đơn "+item.number+"?"))void run("stock."+op,{id:item.id},message+" thành công.");
  }
  const ref={kind:quote?"QT":"SO",id:item.id,revision:item.revision};
  async function issue(){
    setChecking(true);setError("");
    try{
      const ack:Record<string,Price>={};
      const changes:string[]=[];
      for(const row of rows){
        const live=await lookup(item.dealer_id,row.product_id,row.quantity);
        if(!live)throw Error("Không tìm thấy giá hợp lệ cho sản phẩm "+row.sku);
        if(live.system_price!==row.system_price||live.price_list_id!==row.price_list_id||live.min_quantity!==row.min_quantity){
          if(!("source_item_id" in row&&row.source_item_id&&approval(data,row)?.status==="approved")){
            throw Error("Giá đã thay đổi đối với sản phẩm "+row.sku+". Chọn “Chỉnh sửa” để xem và xác nhận lại giá.");
          }
          ack[row.id]=live;
          changes.push(row.sku+" · Giá hệ thống mới "+money(live.system_price)+" · Giữ giá đã duyệt "+money(row.unit_price));
        }
      }
      if(changes.length&&!window.confirm(changes.join("\n")+"\nBạn có muốn giữ mức giá đã duyệt trong báo giá không?"))return;
      await run(quote?"send":"confirm",{...ref,ack},quote?"Đã phát hành báo giá.":"Đã xác nhận đơn hàng.");
    }catch(e){setError(e instanceof Error?e.message:"Không thể kiểm tra giá.");}
    finally{setChecking(false);}
  }
  return <section className="panel paper document">
    <div className="letter"><strong>{company.name}</strong><small>{company.address} · {company.phone}</small></div>
    <div className="sales-bar"><h2>{quote?"Báo giá":"Đơn hàng"} {item.number}</h2><Badge value={status}/></div>
    {"order_source" in item&&<div className="internal my-3">
      <p>{item.submitted_at?"Cổng đại lý · "+new Date(item.submitted_at).toLocaleString("vi-VN"):"Nội bộ"} · {data.profiles.find(p=>p.id===item.sales_rep_id)?.full_name}</p>
      {item.rejection_reason&&<p>{status==="cancelled"?"Lý do hủy":"Lý do từ chối"} · {item.rejection_reason}</p>}
      {item.order_source==="portal"&&status==="confirmed"&&(manager||uid===item.sales_rep_id)&&
        <Button variant="outline" onClick={()=>{const reason=prompt("Nhập lý do hủy đơn để gửi cho đại lý.")?.trim();if(reason)void run("online.cancel",{id:item.id,reason},"Đã hủy đơn trực tuyến.")}}>Hủy đơn trực tuyến</Button>}
      {status==="pending_sales"&&(manager||uid===item.sales_rep_id)&&<div className="buttons">
        <Button className="primary" onClick={()=>{if(confirm("Bạn có muốn xác nhận đơn hàng và giữ hàng cho đại lý không?"))void run("online.confirm",{id:item.id},"Đã xác nhận đơn trực tuyến.")}}>Xác nhận đơn trực tuyến</Button>
        <Button variant="outline" onClick={()=>{const reason=prompt("Nhập lý do từ chối đơn để gửi cho đại lý.")?.trim();if(reason)void run("online.reject",{id:item.id,reason},"Đã từ chối đơn hàng.")}}>Từ chối</Button>
      </div>}
    </div>}
    <p>Ngày lập {date(item.document_date)} {quote&&" · Hiệu lực đến "+date(item.expires_on)}
      {source&&" · Từ báo giá "+source.number}{target&&" · Đơn hàng "+target.number}</p>
    <h3>{item.dealer_name}</h3>
    <p>{item.address}<br/>{item.contact}</p>
    <p>Phụ trách: {data.profiles.find(p=>p.id===item.sales_rep_id)?.full_name} · {payments[item.payment_method]} · {item.payment_term_days} ngày</p>
    <div className="overflow-x-auto"><table><thead><tr>{["Sản phẩm","SL","Đơn giá","Trước VAT","VAT","Thành tiền"].map(t=><th key={t}>{t}</th>)}</tr></thead>
      <tbody>{rows.map((i,k)=><tr key={i.id}>
        <td>{i.name}<small>{i.sku} · {i.unit}</small>
          {!quote&&data.reservations.filter(r=>r.sales_order_item_id===i.id).map(r=>
          <small key={r.id}>{r.status==="active"?"Đã giữ "+r.allocated_quantity+" · Chờ "+r.backorder_quantity:r.status==="fulfilled"?"Đã xuất "+r.fulfilled_quantity:"Đã hủy giữ hàng"}</small>)}
          <div className="internal"><small>{i.price_code} · Từ {i.min_quantity} · {money(i.system_price)}</small>
          {requests[k]&&<><Badge value={requests[k].status}/><small>{requests[k].reason} {requests[k].review_notes}</small></>}</div>
        </td><td>{i.quantity}</td><td>{money(i.unit_price)}</td><td>{money(i.subtotal)}</td>
        <td>{i.vat_rate}%<small>{money(i.vat_amount)}</small></td><td>{money(i.line_total)}</td>
      </tr>)}</tbody></table></div>
    <Totals net={item.subtotal} vat={item.vat_amount}/>
    <p className="whitespace-pre-line">{item.notes}</p>
    <small>Bản thử nghiệm. Đơn giá chưa bao gồm VAT. Thuế suất chỉ để minh họa. Đây không phải là hóa đơn.</small>
    {ready&&<p className="internal">Kho trung tâm · <strong>{ready}</strong></p>}
    {error&&<p role="alert">{error}</p>}
    <div className="buttons internal">
      {!quote&&manager&&<>
        {status==="confirmed"&&ready==="Đủ hàng"&&<Button className="primary" onClick={()=>move("process","Tiếp nhận xử lý kho")}>Xử lý kho</Button>}
        {status==="processing"&&<>
          <Button variant="outline" onClick={()=>move("unprocess","Dừng xử lý kho")}>Dừng xử lý</Button>
          <Button className="primary" onClick={()=>move("issue","Xuất toàn bộ và giao hàng")}>Xuất kho và giao hàng</Button>
        </>}
        {status==="shipping"&&<Button className="primary" onClick={()=>move("complete","Xác nhận đã giao")}>Hoàn tất giao hàng</Button>}
      </>}
      {item.created_by===uid&&<>
        {["draft","pending_price_approval"].includes(status)&&<Button variant="outline" onClick={edit}>Chỉnh sửa</Button>}
        {status==="draft"&&<Button disabled={blocked||checking} className="primary" onClick={issue}>{checking?"Đang tra giá…":quote?"Phát hành báo giá":"Xác nhận đơn"}</Button>}
        {status==="sent"&&<>
          <Button onClick={()=>run("accept",ref,"Đã ghi nhận đại lý chấp nhận báo giá.")}>Đại lý chấp nhận</Button>
          <Button variant="outline" onClick={()=>run("reject",ref,"Đã ghi nhận đại lý từ chối báo giá.")}>Đại lý từ chối</Button>
        </>}
        {status==="accepted"&&<Button className="primary" onClick={()=>run("convert",ref,"Đã chuyển sang đơn hàng nháp.")}>Chuyển thành đơn hàng</Button>}
        {status==="expired"&&item.status!=="expired"&&<Button onClick={()=>run("expire",ref,"Đã đóng báo giá hết hạn.")}>Đóng báo giá hết hạn</Button>}
        {(!("order_source" in item)||item.order_source==="internal")&&["draft","sent","accepted","pending_price_approval","confirmed"].includes(status)&&
          <Button variant="outline" onClick={()=>{if(window.confirm("Xác nhận hủy "+item.number+"?"))void run("cancel",ref,"Đã hủy chứng từ.")}}>Hủy chứng từ</Button>}
      </>}
      {!blocked&&<Button variant="outline" onClick={()=>window.print()}>In hoặc lưu PDF</Button>}
    </div>
    {blocked&&<p className="internal">Cần duyệt tất cả mức giá điều chỉnh trước khi phát hành báo giá hoặc xác nhận đơn hàng.</p>}
  </section>;
}

export function Reviews({data,run,uid}:Props){
  const [history,setHistory]=useState(false);
  const rows=data.approvals.filter(a=>(a.status!=="pending")===history);
  return <section>
    <div className="buttons"><Button variant={history?"outline":"default"} onClick={()=>setHistory(false)}>Chờ duyệt</Button>
      <Button variant={history?"default":"outline"} onClick={()=>setHistory(true)}>Lịch sử</Button></div>
    {!rows.length&&<p>Chưa có yêu cầu duyệt giá.</p>}
    {rows.map(a=>{
      const diff=a.proposed_price-a.system_price;
      return <form key={a.id} className="panel paper" onSubmit={e=>{
        e.preventDefault();
        const action=(e.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
        if(action)void run(action,{id:a.id,notes:String(new FormData(e.currentTarget).get("notes"))},"Đã cập nhật yêu cầu.");
      }}>
        <div className="sales-bar"><h2>{a.document_number} · {a.dealer_name}</h2><Badge value={a.status}/></div>
        <h3>{a.product_name} × {a.quantity}</h3>
        <p>{money(a.system_price)} → <strong>{money(a.proposed_price)}</strong> · {money(diff)} ({a.system_price?(100*diff/a.system_price).toFixed(2)+"%":"không áp dụng"})</p>
        <p>{data.profiles.find(p=>p.id===a.requested_by)?.full_name} · {date(a.requested_at)} · {a.reason}</p>
        {history?<p>{data.profiles.find(p=>p.id===a.reviewed_by)?.full_name} {a.reviewed_at&&date(a.reviewed_at)} {a.review_notes}</p>:a.requested_by===uid?<p>Bạn không thể tự duyệt yêu cầu của mình.</p>:<>
          <label>Ý kiến của người duyệt<input name="notes"/></label>
          <div className="buttons"><Button className="primary" value="approve">Duyệt giá</Button><Button variant="outline" value="reject_price">Từ chối</Button></div>
        </>}
      </form>;
    })}
  </section>;
}
