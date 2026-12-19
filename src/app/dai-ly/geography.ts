// Decision 19/2025/QĐ-TTg and Resolution 30/2026/QH16.
// Keep existing stored names stable. Labels distinguish municipalities from provinces.
const cities = ["Hà Nội", "TP. Hồ Chí Minh", "Hải Phòng", "Huế", "Đà Nẵng", "Cần Thơ", "Đồng Nai"];
export const provinces = [
  ...cities, "An Giang", "Bắc Ninh", "Cà Mau", "Cao Bằng", "Đắk Lắk", "Điện Biên",
  "Đồng Tháp", "Gia Lai", "Hà Tĩnh", "Hưng Yên", "Khánh Hòa", "Lai Châu", "Lâm Đồng",
  "Lạng Sơn", "Lào Cai", "Nghệ An", "Ninh Bình", "Phú Thọ", "Quảng Ngãi", "Quảng Ninh",
  "Quảng Trị", "Sơn La", "Tây Ninh", "Thái Nguyên", "Thanh Hóa", "Tuyên Quang", "Vĩnh Long"
].sort((a,b)=>a.replace(/^TP\. /,"").localeCompare(b.replace(/^TP\. /,""),"vi"));

export function provinceLabel(value:string){
  if(!provinces.includes(value)||value.startsWith("TP."))return value;
  return (cities.includes(value)?"TP. ":"Tỉnh ")+value;
}

function key(value:string){
  return value.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").replaceAll("đ","d")
    .replace(/^(thanh pho |tinh |tp\.?\s*)/,"").replace(/\s+/g,"");
}

export function provinceName(value:string){
  const alias=key(value);
  return provinces.find(p=>key(p)===alias||(alias==="hcm"&&p==="TP. Hồ Chí Minh"));
}
