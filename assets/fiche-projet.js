// Trois étapes par page A4, sans réseau ni dépendance. Seuls les libellés du catalogue
// entrent dans la fiche. Les polices PDF standard sont encodées en WinAnsi.
const special={'€':128,'œ':156,'Œ':140,'‘':145,'’':146,'“':147,'”':148,'…':133,'–':150,'—':151,'•':149,' ':32};
function hex(text){
  return '<'+Array.from(text,ch=>(special[ch]??(ch.charCodeAt(0)<256?ch.charCodeAt(0):63)).toString(16).padStart(2,'0')).join('')+'>';
}
function wrap(text,limit){
  const lines=[];
  let line='',length=0;
  for(const word of text.split(/\s+/)){
    const width=Array.from(word,c=>'il.:,;!I|’'.includes(c)?.27:'mwMW@Œœ'.includes(c)?.9:/[A-Z]/.test(c)?.7:.54).reduce((a,b)=>a+b,0);
    if(line&&length+.29+width>limit){lines.push(line);line='';length=0;}
    length+=width+(line?.29:0);
    line+=(line?' ':'')+word;
  }
  if(line)lines.push(line);
  return lines;
}
function sheet(steps,page,total) {
  const ink='.026 .092 .15',teal='.02 .36 .34',mint='.46 .96 .84',muted='.26 .36 .44',sky='.91 .97 .97';
  const site='https://memo6738.github.io/portfolio/';
  const links=[];
  const cmds=[];
  const rect=(x,y,w,h,c)=>cmds.push(`${c} rg ${x} ${842-y-h} ${w} ${h} re f`);
  const label=(s,x,y,pt,c=ink,font=1)=>cmds.push(`BT /F${font} ${pt} Tf ${c} rg ${x} ${842-y} Td ${hex(s)} Tj ET`);
  function circle(x,y,r,c,width){
    const t=.55228475*r;
    y=842-y;
    cmds.push(`${c} RG ${width} w ${x+r} ${y} m ${x+r} ${y+t} ${x+t} ${y+r} ${x} ${y+r} c ${x-t} ${y+r} ${x-r} ${y+t} ${x-r} ${y} c ${x-r} ${y-t} ${x-t} ${y-r} ${x} ${y-r} c ${x+t} ${y-r} ${x+r} ${y-t} ${x+r} ${y} c S`);
  }
  function link(path,x,y,w){
    links.push(`<< /Type /Annot /Subtype /Link /Rect [${x} ${842-y-6} ${x+w} ${842-y+14}] /Border [0 0 0] /A << /S /URI /URI ${hex(site+path)} >> >>`);
  }
  rect(0,0,595,131,ink);
  if(total>1)label('Page '+(page+1)+' / '+total,361,37,11,mint,2);
  label('MCA',36,37,15,mint,2);
  label('Mehmet Can Aslan',85,37,11,'1 1 1',2);
  label('Mon parcours avec Mica',35,81,28,'1 1 1',2);
  label(steps.map(s=>s.name).join('   /   '),37,108,11,mint);
  for(const r of [12,22,32,42])circle(510,65,r,mint,.55);
  for(let i=0;i<7;i++){
    const a=2*Math.PI*i/7;
    circle(510+32*Math.sin(a),65-32*Math.cos(a),2.2,mint,3);
  }
  circle(510,65,2.4,mint,4);
  const pitch=steps.length===3?193:217;
  steps.forEach((s,i)=>{
    const y=159+i*pitch;
    label('0'+(3*page+i+1),36,y+7,13,teal,2);
    label(s.name,68,y+7,13,teal,2);
    label('Voir la formation',469,y+7,10,teal,2);
    rect(469,y+10,79,.6,teal);link('formations/'+s.tool+'/',465,y+7,90);
    label(s.title,36,y+36,19,ink,2);
    wrap(s.action,43).forEach((line,j)=>label(line,36,y+57+j*14,11,muted));
    rect(36,y+84,522,83,sky);
    rect(36,y+84,2,83,teal);
    label(s.tool==='n8n'?'Scénario à tester':'Consigne à essayer',49,y+103,10,teal,2);
    wrap(s.prompt,44).forEach((line,j)=>label(line,49,y+120+j*13,10.5,ink));
  });
  const bottom=steps.length===3?732:162+pitch*steps.length;
  label('Avant de passer à la pratique',36,bottom+4,13,teal,2);
  label('Travaillez sur des exemples fictifs ou anonymisés. Relisez les résultats et vérifiez les sources.',36,bottom+23,10,muted);
  if(steps.length<3){
    label('Mes notes',36,bottom+72,13,ink,2);
    for(let y=bottom+105;y<777;y+=27)rect(36,y,522,.56,'.69 .78 .81');
  }
  rect(0,786,595,56,ink);
  label('Mehmet Can Aslan   /   Formateur IA et technicien informatique',36,819,10,'1 1 1');
  label('Explorer le labo',469,819,11,mint,2);link('#labo',463,819,96);
  const stream=cmds.join('\n')+'\n';
  return {stream,links};
}

export function planPDF(steps) {
  const countPages=Math.ceil(steps.length/3);
  const pages=[];
  const objects=[
    '<< /Type /Catalog /Pages 2 0 R /Lang (fr-FR) >>','',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'
  ];
  for(let i=0;i<countPages;i++){
    const {stream,links}=sheet(steps.slice(i*3,i*3+3),i,countPages);
    const id=objects.length+1;
    pages.push(id+' 0 R');
    const refs=links.map((_,j)=>(id+2+j)+' 0 R').join(' ');
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${id+1} 0 R /Annots [${refs}] >>`,
      `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,...links);
  }
  objects[1]=`<< /Type /Pages /Count ${countPages} /Kids [${pages.join(' ')}] >>`;
  let pdf='%PDF-1.4\n',table='0000000000 65535 f \n';
  objects.forEach((body,i)=>{
    table+=String(pdf.length).padStart(10,'0')+' 00000 n \n';
    pdf+=`${i+1} 0 obj\n${body}\nendobj\n`;
  });
  const pos=pdf.length,count=objects.length+1;
  pdf+=`xref\n0 ${count}\n${table}trailer\n<< /Root 1 0 R /Size ${count} >>\nstartxref\n${pos}\n%%EOF\n`;
  return new Blob([pdf],{type:'application/pdf'});
}
export function downloadPlan(steps){
  const url=URL.createObjectURL(planPDF(steps));
  const link=document.createElement('a');
  link.href=url;
  link.download='MCA-'+steps.map(s=>s.tool).join('-')+'.pdf';
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
