import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { check, type CatalogData, type Save } from "./data";
import { download, read } from "./excel";

export function Importer({data,save}:{data:CatalogData;save:Save}) {
  const [rows,setRows]=useState<Awaited<ReturnType<typeof read>>>([]);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(false);
  const valid=rows.filter(row=>!row.errors.length);
  return <>
    <Button variant="outline" onClick={()=>download(data).catch(()=>setError("Không tải được tệp mẫu."))}><Download/>Tải tệp mẫu .xlsx</Button>
    <p className="my-4 text-sm text-slate-600">Mỗi lần có thể thêm tối đa 500 sản phẩm. Điền mã danh mục và mã thương hiệu. Định dạng các cột SKU và Barcode (mã vạch) dưới dạng văn bản để giữ số 0 ở đầu. Hệ thống chỉ thêm các dòng hợp lệ và giữ nguyên dữ liệu đã có.</p>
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
      <div className="max-h-72 overflow-auto"><table><thead><tr><th>Dòng</th><th>SKU</th><th>Sản phẩm</th><th>Kết quả</th></tr></thead>
        <tbody>{rows.map(({row,product,errors})=><tr key={row}><td>{row}</td><td>{product.sku}</td><td>{product.name}</td>
          <td className={errors.length?"text-red-700":"text-emerald-700"}>{errors.join(" · ")||"Hợp lệ"}</td></tr>)}</tbody>
      </table></div>
      <footer><Button className="primary" disabled={!valid.length} onClick={()=>save(async()=>{
        const {error}=await createClient().from("products").insert(valid.map(r=>r.product));
        if(error?.code==="23505")throw Error("Có SKU vừa được thêm trong lúc bạn xem trước. Chưa có dòng nào được nhập. Vui lòng tải lại trang.");
        check(error);
        return "Đã thêm "+valid.length+" sản phẩm, bỏ qua "+(rows.length-valid.length)+" dòng lỗi.";
      })}>Xác nhận nhập {valid.length} sản phẩm</Button></footer>
    </>}
  </>;
}
