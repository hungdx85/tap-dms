import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { check, type DirectoryData, type Save } from "./data";
import { download, read } from "./excel";

export function Importer({data,save}:{data:DirectoryData;save:Save}) {
  const [rows,setRows]=useState<Awaited<ReturnType<typeof read>>>([]);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(false);
  const valid=rows.filter(row=>!row.errors.length);
  return <>
    <Button variant="outline" onClick={()=>download(data).catch(()=>setError("Không tải được tệp mẫu."))}><Download/>Tải tệp mẫu .xlsx</Button>
    <p className="my-4 text-sm text-slate-600">Mỗi lần có thể thêm tối đa 500 đại lý. Mỗi đại lý cần có mã riêng. Nhập loại đại lý theo mã tương ứng với doanh nghiệp (company), hộ kinh doanh (household_business) hoặc cá nhân (individual). Điền mã nhóm và tên nhân viên phụ trách đang hoạt động ({data.reps.filter(r=>r.is_active).map(r=>r.full_name).join(", ")}). Định dạng mã, mã số thuế và số điện thoại dưới dạng văn bản. Hệ thống chỉ thêm các dòng hợp lệ và giữ nguyên dữ liệu đã có.</p>
    <input aria-label="Chọn tệp Excel" type="file" accept=".xlsx" disabled={loading} onChange={async e=>{
      setError("");setRows([]);
      const file=e.target.files?.[0];
      if(!file)return;
      setLoading(true);
      try {setRows(await read(file,data));}
      catch(e){setError(e instanceof Error?e.message:"Không thể đọc tệp.");}
      finally{setLoading(false);}
    }}/>
    {loading&&<p>Đang kiểm tra…</p>}
    {error&&<p role="alert">{error}</p>}
    {!!rows.length&&<>
      <h3>{valid.length} dòng hợp lệ · {rows.length-valid.length} dòng lỗi</h3>
      <div className="max-h-72 overflow-auto"><table><thead><tr><th>Dòng</th><th>Mã</th><th>Đại lý</th><th>Kết quả</th></tr></thead>
        <tbody>{rows.map(({row,draft,errors,warnings})=><tr key={row}><td>{row}</td><td>{draft.code}</td><td>{draft.name}</td>
          <td className={errors.length?"text-red-700":warnings.length?"text-amber-700":"text-emerald-700"}>{errors.join(" · ")||warnings.join(" · ")||"Hợp lệ"}</td></tr>)}</tbody>
      </table></div>
      <footer><Button className="primary" disabled={!valid.length} onClick={()=>save(async()=>{
        const {error}=await createClient().from("dealers").insert(valid.map(r=>r.draft));
        if(error?.code==="23505")throw Error("Có mã đại lý vừa được thêm trong lúc bạn xem trước. Chưa có dòng nào được nhập. Vui lòng tải lại trang.");
        check(error);
        return "Đã thêm "+valid.length+" đại lý, bỏ qua "+(rows.length-valid.length)+" dòng lỗi.";
      })}>Xác nhận nhập {valid.length} đại lý</Button></footer>
    </>}
  </>;
}
