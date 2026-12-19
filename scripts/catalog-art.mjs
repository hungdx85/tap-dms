// Original vector artwork. Render locally using the Sharp installation bundled with Next.
import sharp from "sharp";

const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join("");
const box = (x,y,w,h,fill,r=4) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const dark="#182437", silver="url(#alloy)", ink="url(#ink)", glow="url(#glow)";
const screen = box(48,45,224,139,dark,8)+box(54,51,212,125,glow)+
  '<path d="M54 135 Q110 9 177 98 T266 67 V176 H54Z" fill="#fff" opacity=".28"/>'+
  '<path d="M54 152 Q119 73 179 133 Q207 158 266 106 V176 H54Z" fill="#142f71" opacity=".52"/>';
const keys=repeat(5,y=>repeat(14,x=>box(37+x*17.7,79+y*17,15,14,y===0&&x===0?"#ff8867":"#52647a",2)));
const devices={
  LAP:screen+'<path d="M48 182H272L306 209H14Z" fill="url(#alloy)"/>'+
    '<g transform="translate(51 175) scale(.68 .16)">'+keys+'</g>'+box(14,207,292,6,ink)+box(128,201,64,5,"#94a5b6"),
  MON:box(144,168,32,48,silver)+box(102,210,116,7,ink)+screen,
  PC:'<path d="M91 42L164 19L229 32V203L164 224L91 209Z" fill="url(#ink)"/>'+
    '<path d="M164 52L229 32V203L164 224Z" fill="#111d30"/>'+box(100,62,55,5,dark)+
    box(100,76,5,72,glow)+box(143,80,9,9,"#63edec")+
    repeat(13,i=>box(110,132+i*5,42,2,"#526479")),
  PRN:box(72,43,176,97,ink)+box(88,19,144,104,"white")+
    repeat(4,i=>box(105,36+i*10,i===3?60:110,4,"#c7d4df"))+
    box(33,86,254,111,ink,14)+box(33,86,254,49,silver,10)+box(218,98,42,20,dark)+
    box(226,103,23,10,glow)+box(56,145,208,37,"#0c1523")+
    '<path d="M90 162H230L251 219H69Z" fill="white"/>'+box(96,192,128,5,glow),
  SSD:'<g transform="rotate(-14 160 120)">'+box(25,80,270,80,"#14544d",7)+
    repeat(15,i=>box(281,86+i*4.5,20,3,"#eeb959",0))+
    repeat(4,i=>box(44+i*59,90,54,60,ink))+box(47,99,104,42,glow)+box(57,108,63,6,"white")+
    box(57,120,43,3,"white")+'</g>',
  RAM:'<g transform="rotate(-14 160 120)">'+box(19,79,282,84,"#12786b")+
    repeat(70,i=>box(22+i*3.95,150,3,16,"#ffce63",0))+
    repeat(8,i=>box(26+i*34,92,29,50,ink))+box(19,81,282,6,glow)+'</g>',
  MOU:'<g transform="rotate(22 160 120)">'+box(94,23,132,200,ink,65)+
    box(101,27,118,183,silver,58)+box(158,27,4,86,dark)+box(149,53,22,44,ink,10)+
    box(155,60,10,24,glow)+box(102,110,116,3,dark)+'</g>',
  KEY:'<g transform="rotate(-10 160 120)">'+box(24,65,272,112,dark,9)+keys+
    box(90,147,105,14,"#8c9eaf",2)+'</g>'
};
export function illustration(code,variant) {
  const accent=["#2261fc","#6742df","#078b9e","#144a98","#da5746"][variant%5];
  const groups={IT:["MON","PC"],OFF:["PRN","MON"],COM:["RAM","SSD"],ACC:["KEY","MOU"]};
  const body=groups[code]?.map((k,i)=>`<g transform="translate(${i*114} ${30+i*53}) scale(.65)">${devices[k]}</g>`).join("")??devices[code];
  if(!body)throw Error("Unknown demo category");
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 320 240">
    <defs>${[["ink","#53657e","#0a1320"],["alloy","#f6fafd","#8c9db4"],["glow","#64e8ff",accent]].map(([id,a,b])=>
      `<linearGradient id="${id}" x2=".85" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`).join("")}
    <radialGradient id="shade"><stop stop-color="#233863" stop-opacity=".28"/><stop offset="1" stop-color="#233863" stop-opacity="0"/></radialGradient></defs>
    <ellipse cx="160" cy="215" rx="150" ry="18" fill="url(#shade)"/>${body}</svg>`)).webp({quality:92});
}
